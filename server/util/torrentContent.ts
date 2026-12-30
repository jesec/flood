import {lstat, realpath} from 'node:fs/promises';
import path from 'node:path';

import type {TorrentContent} from '@shared/types/TorrentContent';

import {
  accessDeniedError,
  fileNotFoundError,
  isAllowedPathAsync,
  isAllowedRealPath,
  isPathInside,
  notAllowedPathError,
} from './fileUtil';

// Tar entries may be unpacked on a different OS. Reject both kinds of separators
// at the start of a path, drive prefixes, and traversal before any normalization.
export const isTorrentPathComponent = (part: string) =>
  typeof part === 'string' && part !== '' && part !== '.' && part !== '..' && !/^[a-z]:|[\\/\p{Cc}]/iu.test(part);

export const isRelativeFile = (name: string) =>
  typeof name === 'string' && name.split(/[\\/]/).every(isTorrentPathComponent);

const forbidden = (error = accessDeniedError()) => ({status: 403, error}) as const;
const missing = () => ({status: 404, error: fileNotFoundError()}) as const;

export async function resolveTorrentFiles(directory: string, contents: TorrentContent[], {skipMissing = false} = {}) {
  if (!directory || !path.isAbsolute(directory) || contents.some((content) => !isRelativeFile(content.path))) {
    return forbidden();
  }

  try {
    const root = await realpath(directory);
    const files: Array<{file: string; name: string}> = [];
    for (const content of contents) {
      const candidate = path.join(root, content.path);
      const file = await realpath(candidate).catch((error) => {
        if (error.code === 'ENOENT') return undefined;
        throw error;
      });
      if (file == null) {
        if (!(await isAllowedPathAsync(candidate))) return forbidden(notAllowedPathError());
        if (skipMissing) continue;
        return missing();
      }

      if (!isAllowedRealPath(file)) return forbidden(notAllowedPathError());
      if (!isPathInside(root, file) || !isRelativeFile(path.relative(root, file)) || !(await lstat(file)).isFile()) {
        return forbidden();
      }

      // Only open the canonical file. Keep its validated torrent name for display and archive headers.
      files.push({file, name: content.path.split(path.sep).join('/')});
    }

    return files.length ? {root, files} : missing();
  } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') return forbidden();
    return (await isAllowedPathAsync(directory)) ? missing() : forbidden(notAllowedPathError());
  }
}
