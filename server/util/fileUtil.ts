import fs from 'node:fs';
import {promises as fsp} from 'node:fs';
import {homedir} from 'node:os';
import path from 'node:path';

import config from '../../config';

export const accessDeniedError = () => {
  const error = new Error('Permission denied') as NodeJS.ErrnoException;
  error.code = 'EACCES';
  return error;
};

// Same code as accessDeniedError so clients keep handling it, but say which setting refused the path
export const notAllowedPathError = () => {
  const error = accessDeniedError();
  error.message = 'Path is outside the allowed paths (--allowedpath)';
  return error;
};

export const fileNotFoundError = () => {
  const error = new Error('No such file or directory') as NodeJS.ErrnoException;
  error.code = 'ENOENT';
  return error;
};

// A dangling symlink exists, so stop there and let realpath fail closed.
const resolveExistingAncestor = (input: string) => {
  let candidate = input;
  try {
    while (!fs.lstatSync(candidate, {throwIfNoEntry: false})) {
      const parent = path.dirname(candidate);
      if (parent === candidate) return;
      candidate = parent;
    }

    // Match the filesystem casing returned by fs.promises.realpath.
    return {candidate, realPath: fs.realpathSync.native(candidate)};
  } catch {
    return;
  }
};

// Pin existing ancestors once, even when a configured root will be created later.
const allowedRoots = (config.allowedPaths ?? []).filter(Boolean).flatMap((root) => {
  const absolute = path.resolve(root);
  const ancestor = resolveExistingAncestor(absolute);
  return ancestor ? [path.join(ancestor.realPath, path.relative(ancestor.candidate, absolute))] : [];
});

// Both arguments must be canonical absolute paths. The root itself is not a descendant.
export const isPathInside = (root: string, candidate: string) =>
  candidate !== root && candidate.startsWith(path.join(root, path.sep));

// Only use on the absolute, canonical result of realpath.
export const isAllowedRealPath = (realPath: string) =>
  config.allowedPaths == null || allowedRoots.some((root) => realPath === root || isPathInside(root, realPath));

export const isAllowedPath = (resolvedPath: string) => {
  if (config.allowedPaths == null) {
    return true;
  }

  const ancestor = resolveExistingAncestor(resolvedPath);
  return ancestor != null && isAllowedRealPath(ancestor.realPath);
};

export async function isAllowedPathAsync(resolvedPath: string) {
  if (config.allowedPaths == null) {
    return true;
  }

  let candidate = resolvedPath;
  while (true) {
    try {
      await fsp.lstat(candidate);
      break;
    } catch (e) {
      const parent = path.dirname(candidate);
      if (e.code !== 'ENOENT' || parent === candidate) return false;
      candidate = parent;
    }
  }

  try {
    return isAllowedRealPath(await fsp.realpath(candidate));
  } catch {
    return false;
  }
}

export async function existAsync(path: string): Promise<boolean> {
  try {
    await fsp.stat(path);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return false;
    }
    throw err;
  }

  return true;
}

export async function removeDirectoryIfEmpty(directory: string): Promise<boolean> {
  if (!isAllowedPath(directory)) {
    return false;
  }

  try {
    if ((await fsp.readdir(directory)).length > 0) {
      return false;
    }

    await fsp.rmdir(directory);
    return true;
  } catch {
    return false;
  }
}

export async function cleanupEmptyDirectories(directory: string): Promise<boolean> {
  if (!isAllowedPath(directory)) {
    return false;
  }

  let entries: fs.Dirent[];

  try {
    entries = await fsp.readdir(directory, {withFileTypes: true});
  } catch {
    return false;
  }

  let isEmpty = true;

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const childPath = path.join(directory, entry.name);
      const wasRemoved = await cleanupEmptyDirectories(childPath);

      if (!wasRemoved) {
        isEmpty = false;
      }
    } else {
      isEmpty = false;
    }
  }

  if (!isEmpty) {
    return false;
  }

  try {
    await fsp.rmdir(directory);
    return true;
  } catch {
    return false;
  }
}

export const sanitizePath = (input?: string): string => {
  if (typeof input !== 'string') {
    throw accessDeniedError();
  }

  // eslint-disable-next-line no-control-regex
  const controlRe = /[\x00-\x1f\x80-\x9f]/g;

  return path.resolve(input.replace(/^~/, homedir()).replace(controlRe, ''));
};
