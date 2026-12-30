import fs from 'node:fs';
import path from 'node:path';

import bencode from 'bencode';

import type {LibTorrentResume, RTorrentFile, TorrentFile} from '../../shared/types/TorrentFile';
import {LibTorrentFilePriority} from '../../shared/types/TorrentFile';
import {isAllowedPathAsync, isPathInside} from './fileUtil';
import {isTorrentPathComponent} from './torrentContent';

/**
 * Recursively converts Uint8Array values to Buffer.
 * bencode v4 returns Uint8Array instead of Buffer for byte strings,
 * but the rest of the codebase expects Buffer values.
 */
const convertToBuffer = (data: unknown): unknown => {
  if (data instanceof Uint8Array && !Buffer.isBuffer(data)) {
    return Buffer.from(data);
  }
  if (Array.isArray(data)) {
    return data.map(convertToBuffer);
  }
  if (data != null && typeof data === 'object') {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(data)) {
      result[key] = convertToBuffer((data as Record<string, unknown>)[key]);
    }
    return result;
  }
  return data;
};

const openAndDecodeTorrent = async (torrentPath: string): Promise<TorrentFile | null> => {
  let torrentData: TorrentFile | null = null;

  try {
    torrentData = convertToBuffer(bencode.decode(await fs.promises.readFile(torrentPath))) as TorrentFile;
  } catch {
    return null;
  }

  if (torrentData == null) {
    return null;
  }

  return torrentData;
};

export const getComment = async (torrent: Buffer): Promise<string | undefined> => {
  const torrentData: TorrentFile | null = convertToBuffer(bencode.decode(torrent)) as TorrentFile;

  if (torrentData == null) {
    return;
  }

  return torrentData.comment?.toString();
};

export const getContentSize = async (info: TorrentFile['info']): Promise<number> => {
  if (info.length != null) {
    // Single file torrent
    return info.length;
  }

  if (info.files != null) {
    // Multi file torrent
    let totalLength = 0;
    info.files.forEach(({length}) => {
      totalLength += length;
    });
    return totalLength;
  }

  // Things are not right
  return 0;
};

export const setTrackers = async (torrent: string, trackers: Array<string>): Promise<boolean> => {
  const torrentData = await openAndDecodeTorrent(torrent);

  if (torrentData == null) {
    return false;
  }

  if (trackers.length > 1 || torrentData['announce-list'] != null) {
    torrentData['announce-list'] = [];
    torrentData['announce-list'].push(
      trackers.map((tracker) => {
        return Buffer.from(tracker);
      }),
    );
  }

  if (trackers.length == 1 || torrentData['announce'] != null) {
    torrentData['announce'] = Buffer.from(trackers[0]);
  }

  try {
    await fs.promises.writeFile(torrent, Buffer.from(bencode.encode(torrentData)));
  } catch {
    return false;
  }

  return true;
};

const isValidComponent = (value: Buffer) => Buffer.isBuffer(value) && isTorrentPathComponent(value.toString());

export const setCompleted = async (torrent: Buffer, destination: string, isBasePath = true): Promise<Buffer | null> => {
  const torrentData: TorrentFile | null = convertToBuffer(bencode.decode(torrent)) as TorrentFile;

  if (torrentData == null) {
    return null;
  }

  const {info} = torrentData;
  if (info == null || !isValidComponent(info.name) || !path.isAbsolute(destination)) {
    return null;
  }

  const contentPathsWithLengths: Array<[string[], number]> = [];
  const name = info.name.toString();
  if (info.length != null && info.files == null) {
    contentPathsWithLengths.push([[name], info.length]);
  } else if (info.length == null && Array.isArray(info.files)) {
    for (const content of info.files) {
      if (!Array.isArray(content.path) || content.path.length === 0 || !content.path.every(isValidComponent)) {
        return null;
      }
      const components = content.path.map((part) => part.toString());
      if (!isBasePath) components.unshift(name);
      contentPathsWithLengths.push([components, content.length]);
    }
  } else {
    return null;
  }

  const contentSize = await getContentSize(info);
  const pieceSize = Number(info['piece length']);
  if (contentSize === 0 || !pieceSize) {
    return null;
  }

  let root: string | undefined;
  try {
    root = await fs.promises.realpath(destination);
  } catch (error) {
    if (error.code !== 'ENOENT') return null;
  }
  if (!(await isAllowedPathAsync(root ?? destination))) {
    // Creating a torrent from an individually allowed file passes its parent
    // as the destination. Only the named regular file may be used in that case.
    if (root == null || info.length == null) return null;
    const source = path.join(root, name);
    const stat = await fs.promises.lstat(source).catch(() => undefined);
    if (!stat?.isFile() || !(await isAllowedPathAsync(source))) return null;
  }

  const completedFileResumeTree = await Promise.all(
    contentPathsWithLengths.map(async ([components, contentLength]) => {
      const missing = {completed: 0, mtime: 0, priority: LibTorrentFilePriority.NORMAL};
      if (root == null) return missing;

      try {
        // Resolve each parent before looking up the next component, but never
        // follow a link at the leaf to obtain its target's size or timestamp.
        let parent = root;
        for (const part of components.slice(0, -1)) {
          parent = await fs.promises.realpath(path.join(parent, part));
          if (!isPathInside(root, parent)) return null;
        }
        const contentPath = path.join(parent, components[components.length - 1]);
        if (!isPathInside(root, contentPath)) return null;
        const fileStat = await fs.promises.lstat(contentPath);

        if (!fileStat.isFile() || fileStat.size !== contentLength) {
          return {
            completed: 0,
            mtime: 0,
            priority: LibTorrentFilePriority.OFF,
          };
        }

        return {
          completed: Math.ceil(contentLength / pieceSize),
          mtime: Math.trunc(fileStat.mtimeMs / 1000),
          priority: LibTorrentFilePriority.OFF,
        };
      } catch (error) {
        return error.code === 'ENOENT' ? missing : null;
      }
    }),
  );

  if (!completedFileResumeTree.every((file) => file != null)) return null;

  const completedResume: LibTorrentResume = {
    bitfield: Math.ceil(contentSize / pieceSize),
    files: completedFileResumeTree,
  };

  const torrentDataWithResume: RTorrentFile = Object.assign(torrentData, {
    libtorrent_resume: completedResume,
  });

  try {
    return Buffer.from(bencode.encode(torrentDataWithResume));
  } catch {
    return null;
  }
};

/** Whether all files of a torrent are in the destination with the expected size. Their content is not checked. */
export const hasCompleteFiles = async (torrent: Buffer, destination: string): Promise<boolean> => {
  try {
    const completed = await setCompleted(torrent, destination, false);
    const {libtorrent_resume: resume} = bencode.decode(completed as Buffer) as unknown as RTorrentFile;
    // setCompleted records a modification time only for files with the expected size
    return resume?.files.every(({mtime}) => mtime > 0) ?? false;
  } catch {
    return false;
  }
};
