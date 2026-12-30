import fs from 'node:fs';
import path from 'node:path';

import bencode from 'bencode';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import config from '../../config';
import {LibTorrentFilePriority} from '../../shared/types/TorrentFile';
import {getTempPath} from '../models/TemporaryStorage';
import {getComment, getContentSize, setCompleted, setTrackers} from './torrentFileUtil';

const testDirectory = getTempPath('torrent-file-util-test');

const encode = (value: unknown): Buffer => Buffer.from(bencode.encode(value as Parameters<typeof bencode.encode>[0]));
const decode = (value: Buffer): Record<string, any> => bencode.decode(value) as unknown as Record<string, any>;

const toString = (value: unknown): string => Buffer.from(value as Uint8Array).toString();

beforeAll(() => {
  fs.rmSync(testDirectory, {recursive: true, force: true});
  fs.mkdirSync(testDirectory, {recursive: true});
});

afterAll(() => {
  fs.rmSync(testDirectory, {recursive: true, force: true});
});

describe('getComment', () => {
  it('Returns the torrent comment', async () => {
    const torrent = encode({comment: Buffer.from('test comment')});
    await expect(getComment(torrent)).resolves.toBe('test comment');
  });

  it('Returns undefined when the torrent has no comment', async () => {
    await expect(getComment(encode({}))).resolves.toBeUndefined();
  });
});

describe('getContentSize', () => {
  it('Returns the length of a single-file torrent', async () => {
    await expect(getContentSize({length: 42} as never)).resolves.toBe(42);
  });

  it('Sums the lengths of a multi-file torrent', async () => {
    await expect(getContentSize({files: [{length: 10}, {length: 32}]} as never)).resolves.toBe(42);
  });

  it('Returns zero when the info has no files', async () => {
    await expect(getContentSize({} as never)).resolves.toBe(0);
  });
});

describe('setCompleted', () => {
  it('Accepts an individually allowed source file without allowing its parent or siblings', async () => {
    const directory = path.join(testDirectory, 'individual');
    const source = path.join(directory, 'movie.mp4');
    fs.mkdirSync(directory);
    fs.writeFileSync(source, 'data');
    fs.writeFileSync(path.join(directory, 'movie.mp4.bak'), 'data');
    fs.symlinkSync(source, path.join(directory, 'alias.mp4'));
    const single = (name: string) => encode({info: {name, length: 4, 'piece length': 4}});

    const previous = config.allowedPaths;
    try {
      config.allowedPaths = [source];
      vi.resetModules();
      const checks = await import('./torrentFileUtil');
      const result = await checks.setCompleted(single('movie.mp4'), directory);
      expect(result).not.toBeNull();
      expect(decode(result as Buffer).libtorrent_resume.files[0].completed).toBe(1);
      expect(await checks.hasCompleteFiles(single('movie.mp4'), directory)).toBe(true);
      for (const name of ['movie.mp4.bak', 'alias.mp4', 'missing.mp4']) {
        expect(await checks.setCompleted(single(name), directory)).toBeNull();
      }
      const multi = encode({info: {name: 'folder', 'piece length': 4, files: [{path: ['movie.mp4'], length: 4}]}});
      expect(await checks.setCompleted(multi, directory)).toBeNull();
    } finally {
      config.allowedPaths = previous;
      vi.resetModules();
    }
  });

  it.each(['', '.', '..', '../file', '/file', 'sub/file', 'sub\\file', 'C:foo', 'bad\0name'])(
    'Rejects %j as a torrent name or path component',
    async (part) => {
      const single = {name: part, length: 4, 'piece length': 4};
      const multi = {name: part, files: [{length: 4, path: ['file']}], 'piece length': 4};
      const nested = {...multi, name: 'safe', files: [{length: 4, path: [part, 'file']}]};
      for (const info of [single, multi, nested]) {
        await expect(setCompleted(encode({info}), testDirectory)).resolves.toBeNull();
      }
    },
  );

  it('Rejects symlinked parents outside the destination without --allowedpath', async () => {
    const destination = path.join(testDirectory, 'root');
    const sibling = path.join(testDirectory, 'root-private');
    fs.mkdirSync(destination);
    fs.mkdirSync(sibling);
    fs.writeFileSync(path.join(sibling, 'file'), 'test');
    fs.symlinkSync(sibling, path.join(destination, 'link'), 'dir');

    const previous = config.allowedPaths;
    try {
      config.allowedPaths = undefined;
      for (const isBasePath of [true, false]) {
        const parts = isBasePath ? ['link', 'file'] : ['file'];
        const info = {name: 'link', files: [{length: 4, path: parts}], 'piece length': 4};
        await expect(setCompleted(encode({info}), destination, isBasePath)).resolves.toBeNull();
      }
    } finally {
      config.allowedPaths = previous;
    }
  });

  it('Does not follow a leaf symlink or mark a missing parent as complete', async () => {
    const destination = path.join(testDirectory, 'leaf');
    fs.mkdirSync(destination);
    fs.writeFileSync(path.join(destination, 'target'), 'test');
    fs.symlinkSync(path.join(destination, 'target'), path.join(destination, 'link'));
    const info = {
      name: 'leaf',
      'piece length': 4,
      files: [
        {length: 4, path: ['link']},
        {length: 4, path: ['missing', 'file']},
      ],
    };
    const result = await setCompleted(encode({info}), destination);
    expect(decode(result as Buffer).libtorrent_resume.files).toEqual([
      {completed: 0, mtime: 0, priority: LibTorrentFilePriority.OFF},
      {completed: 0, mtime: 0, priority: LibTorrentFilePriority.NORMAL},
    ]);
  });

  it('Marks a completed single-file torrent', async () => {
    const destination = path.join(testDirectory, 'single');
    fs.mkdirSync(destination, {recursive: true});
    fs.writeFileSync(path.join(destination, 'single.txt'), Buffer.alloc(12));

    const torrent = encode({
      info: {name: Buffer.from('single.txt'), length: 12, 'piece length': 4},
    });
    const result = await setCompleted(torrent, destination);
    expect(result).not.toBeNull();

    const resume = decode(result as Buffer).libtorrent_resume;
    expect(resume.bitfield).toBe(3);
    expect(resume.files).toHaveLength(1);
    expect(resume.files[0]).toMatchObject({
      completed: 3,
      priority: LibTorrentFilePriority.OFF,
    });
    expect(resume.files[0].mtime).toBeGreaterThan(0);
  });

  it('Marks incomplete files when the size does not match', async () => {
    const destination = path.join(testDirectory, 'incomplete');
    fs.mkdirSync(destination, {recursive: true});
    fs.writeFileSync(path.join(destination, 'incomplete.txt'), Buffer.alloc(4));

    const torrent = encode({
      info: {name: Buffer.from('incomplete.txt'), length: 12, 'piece length': 4},
    });
    const result = await setCompleted(torrent, destination);
    const resume = decode(result as Buffer).libtorrent_resume;

    expect(resume.files[0]).toMatchObject({
      completed: 0,
      mtime: 0,
      priority: LibTorrentFilePriority.OFF,
    });
  });

  it('Marks missing files as normal priority', async () => {
    const destination = path.join(testDirectory, 'missing');
    fs.mkdirSync(destination, {recursive: true});

    const torrent = encode({
      info: {name: Buffer.from('missing.txt'), length: 12, 'piece length': 4},
    });
    const result = await setCompleted(torrent, destination);
    const resume = decode(result as Buffer).libtorrent_resume;

    expect(resume.files[0]).toMatchObject({
      completed: 0,
      mtime: 0,
      priority: LibTorrentFilePriority.NORMAL,
    });
  });

  it('Marks a completed multi-file torrent', async () => {
    const destination = path.join(testDirectory, 'multi');
    fs.mkdirSync(path.join(destination, 'nested'), {recursive: true});
    fs.writeFileSync(path.join(destination, 'a.txt'), Buffer.alloc(4));
    fs.writeFileSync(path.join(destination, 'nested', 'b.txt'), Buffer.alloc(8));

    const torrent = encode({
      info: {
        name: Buffer.from('multi'),
        'piece length': 4,
        files: [
          {length: 4, path: [Buffer.from('a.txt')]},
          {length: 8, path: [Buffer.from('nested'), Buffer.from('b.txt')]},
        ],
      },
    });
    const result = await setCompleted(torrent, destination);
    const resume = decode(result as Buffer).libtorrent_resume;

    expect(resume.bitfield).toBe(3);
    expect(resume.files).toHaveLength(2);
    expect(resume.files[0].completed).toBe(1);
    expect(resume.files[1].completed).toBe(2);
  });

  it('Returns null for invalid torrents', async () => {
    await expect(setCompleted(encode({}), testDirectory)).resolves.toBeNull();
    await expect(
      setCompleted(encode({info: {name: Buffer.from('empty'), 'piece length': 0}}), testDirectory),
    ).resolves.toBeNull();
  });
});

describe('setTrackers', () => {
  it('Updates the trackers in a torrent file', async () => {
    const torrentPath = path.join(testDirectory, 'trackers.torrent');
    fs.writeFileSync(
      torrentPath,
      encode({
        announce: Buffer.from('http://old-tracker'),
        info: {name: Buffer.from('file'), length: 1, 'piece length': 1},
      }),
    );

    await expect(setTrackers(torrentPath, ['http://tracker-a', 'http://tracker-b'])).resolves.toBe(true);

    const torrent = decode(fs.readFileSync(torrentPath));
    expect(toString(torrent.announce)).toBe('http://tracker-a');
    expect(torrent['announce-list']).toHaveLength(1);
    expect(torrent['announce-list'][0]).toHaveLength(2);
    expect(toString(torrent['announce-list'][0][0])).toBe('http://tracker-a');
    expect(toString(torrent['announce-list'][0][1])).toBe('http://tracker-b');
  });

  it('Returns false for a missing torrent file', async () => {
    await expect(setTrackers(path.join(testDirectory, 'missing.torrent'), ['http://tracker'])).resolves.toBe(false);
  });
});
