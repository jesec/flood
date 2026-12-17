import fs from 'node:fs';
import {homedir} from 'node:os';
import path from 'node:path';

import {afterAll, beforeAll, describe, expect, it} from 'vitest';

import {getTempPath} from '../models/TemporaryStorage';
import {
  accessDeniedError,
  cleanupEmptyDirectories,
  existAsync,
  fileNotFoundError,
  isAllowedPath,
  isAllowedPathAsync,
  notAllowedPathError,
  removeDirectoryIfEmpty,
  sanitizePath,
} from './fileUtil';

const testDirectory = getTempPath('file-util-test');

beforeAll(() => {
  fs.rmSync(testDirectory, {recursive: true, force: true});
  fs.mkdirSync(testDirectory, {recursive: true});
});

afterAll(() => {
  fs.rmSync(testDirectory, {recursive: true, force: true});
});

describe('errors', () => {
  it('Creates errors with the expected codes', () => {
    expect(accessDeniedError()).toMatchObject({code: 'EACCES', message: 'Permission denied'});
    expect(fileNotFoundError()).toMatchObject({code: 'ENOENT', message: 'No such file or directory'});
    expect(notAllowedPathError()).toMatchObject({
      code: 'EACCES',
      message: 'Path is outside the allowed paths (--allowedpath)',
    });
  });
});

describe('isAllowedPath', () => {
  it('Allows paths under an allowed path', () => {
    expect(isAllowedPath(testDirectory)).toBe(true);
  });

  it('Allows paths whose parent exists under an allowed path', () => {
    expect(isAllowedPath(path.join(testDirectory, 'does', 'not', 'exist'))).toBe(true);
  });

  it('Rejects paths outside the allowed paths', () => {
    expect(isAllowedPath('/root')).toBe(false);
  });

  it('Rejects symlinks that resolve outside the allowed paths', () => {
    const link = path.join(testDirectory, 'outside-link');
    fs.rmSync(link, {force: true});
    fs.symlinkSync('/root', link);

    expect(isAllowedPath(link)).toBe(false);
  });
});

describe('isAllowedPathAsync', () => {
  it('Allows paths under an allowed path', async () => {
    await expect(isAllowedPathAsync(testDirectory)).resolves.toBe(true);
  });

  it('Allows paths whose parent exists under an allowed path', async () => {
    await expect(isAllowedPathAsync(path.join(testDirectory, 'does', 'not', 'exist'))).resolves.toBe(true);
  });

  it('Rejects paths outside the allowed paths', async () => {
    await expect(isAllowedPathAsync('/root')).resolves.toBe(false);
  });
});

describe('existAsync', () => {
  it('Returns true for an existing path', async () => {
    await expect(existAsync(testDirectory)).resolves.toBe(true);
  });

  it('Returns false for a missing path', async () => {
    await expect(existAsync(path.join(testDirectory, 'missing'))).resolves.toBe(false);
  });
});

describe('removeDirectoryIfEmpty', () => {
  it('Removes an empty directory', async () => {
    const directory = path.join(testDirectory, 'empty');
    fs.mkdirSync(directory);

    await expect(removeDirectoryIfEmpty(directory)).resolves.toBe(true);
    expect(fs.existsSync(directory)).toBe(false);
  });

  it('Keeps a non-empty directory', async () => {
    const directory = path.join(testDirectory, 'non-empty');
    fs.mkdirSync(directory, {recursive: true});
    fs.writeFileSync(path.join(directory, 'file'), 'test');

    await expect(removeDirectoryIfEmpty(directory)).resolves.toBe(false);
    expect(fs.existsSync(directory)).toBe(true);
  });

  it('Refuses to remove a directory outside the allowed paths', async () => {
    await expect(removeDirectoryIfEmpty('/root')).resolves.toBe(false);
  });
});

describe('cleanupEmptyDirectories', () => {
  it('Removes nested empty directories', async () => {
    const directory = path.join(testDirectory, 'cleanup-empty');
    fs.mkdirSync(path.join(directory, 'child', 'grandchild'), {recursive: true});

    await expect(cleanupEmptyDirectories(directory)).resolves.toBe(true);
    expect(fs.existsSync(directory)).toBe(false);
  });

  it('Keeps directories that contain files', async () => {
    const directory = path.join(testDirectory, 'cleanup-non-empty');
    fs.mkdirSync(directory, {recursive: true});
    fs.writeFileSync(path.join(directory, 'file'), 'test');

    await expect(cleanupEmptyDirectories(directory)).resolves.toBe(false);
    expect(fs.existsSync(directory)).toBe(true);
  });

  it('Refuses directories outside the allowed paths', async () => {
    await expect(cleanupEmptyDirectories('/root')).resolves.toBe(false);
  });
});

describe('sanitizePath', () => {
  it('Resolves relative paths', () => {
    expect(sanitizePath('some/path')).toBe(path.resolve('some/path'));
  });

  it('Expands the home directory', () => {
    expect(sanitizePath('~')).toBe(homedir());
  });

  it('Removes control characters', () => {
    expect(sanitizePath('some\u0000path')).toBe(path.resolve('somepath'));
  });

  it('Throws when no path is provided', () => {
    expect(() => sanitizePath()).toThrow(accessDeniedError());
  });
});
