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

export const isAllowedPath = (resolvedPath: string) => {
  if (config.allowedPaths == null) {
    return true;
  }

  let realPath: string | null = null;
  let parentPath: string = resolvedPath;
  while (realPath == null) {
    try {
      realPath = fs.realpathSync(parentPath);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
        parentPath = path.resolve(parentPath, '..');
      } else {
        return false;
      }
    }
  }

  return config.allowedPaths.some((allowedPath) => {
    if (realPath?.startsWith(allowedPath)) {
      return true;
    }
    return false;
  });
};

export async function isAllowedPathAsync(resolvedPath: string) {
  if (config.allowedPaths == null) {
    return true;
  }

  let realPath: string | null = null;
  let parentPath: string = resolvedPath;
  while (realPath == null) {
    try {
      realPath = await fsp.realpath(parentPath);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
        parentPath = path.resolve(parentPath, '..');
      } else {
        return false;
      }
    }
  }

  return config.allowedPaths.some((allowedPath) => {
    if (realPath?.startsWith(allowedPath)) {
      return true;
    }
    return false;
  });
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
