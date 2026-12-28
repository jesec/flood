import fs from 'node:fs';
import {homedir} from 'node:os';
import path from 'node:path';

import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import config from '../../config';
import {getTempPath} from '../models/TemporaryStorage';
import {
  accessDeniedError,
  cleanupEmptyDirectories,
  existAsync,
  fileNotFoundError,
  isAllowedPath,
  isAllowedPathAsync,
  isPathInside,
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

describe('isPathInside', () => {
  it('Requires a strict descendant even for filesystem roots', () => {
    const root = path.parse(testDirectory).root;
    expect(isPathInside(root, root)).toBe(false);
    expect(isPathInside(root, testDirectory)).toBe(true);
    expect(isPathInside(testDirectory, testDirectory)).toBe(false);
    expect(isPathInside(testDirectory, `${testDirectory}-sibling`)).toBe(false);
  });
});

describe('configured roots', () => {
  // The module pins the configured roots at startup.
  const loadWithRoot = async (root: string) => {
    const previous = config.allowedPaths;
    try {
      config.allowedPaths = [root];
      vi.resetModules();
      return await import('./fileUtil');
    } finally {
      config.allowedPaths = previous;
      vi.resetModules();
    }
  };

  it('Uses filesystem casing consistently in sync and async checks', async () => {
    const actual = path.join(testDirectory, 'Downloads');
    const configured = path.join(testDirectory, 'downloads');
    fs.mkdirSync(actual);
    const sameDirectory = fs.existsSync(configured);
    const checks = await loadWithRoot(configured);
    for (const check of [checks.isAllowedPath, checks.isAllowedPathAsync]) {
      expect(await check(actual)).toBe(sameDirectory);
      expect(await check(configured)).toBe(sameDirectory);
    }
  });

  it('Pins an existing symlinked ancestor while keeping all missing root components', async () => {
    const original = path.join(testDirectory, 'original');
    const alias = path.join(testDirectory, 'alias');
    const configured = path.join(alias, 'future', 'root');
    fs.mkdirSync(original);
    fs.symlinkSync(original, alias, 'dir');
    const checks = await loadWithRoot(configured);
    fs.mkdirSync(configured, {recursive: true});
    for (const check of [checks.isAllowedPath, checks.isAllowedPathAsync]) {
      expect(await check(configured)).toBe(true);
      expect(await check(path.dirname(configured))).toBe(false);
    }

    fs.unlinkSync(alias);
    fs.mkdirSync(configured, {recursive: true});
    for (const check of [checks.isAllowedPath, checks.isAllowedPathAsync]) {
      expect(await check(configured)).toBe(false);
      expect(await check(path.join(original, 'future', 'root'))).toBe(true);
    }
  });

  it('Does not pin a dangling symlink as a missing directory', async () => {
    const configured = path.join(testDirectory, 'dangling-root');
    fs.symlinkSync(path.join(testDirectory, 'missing-target'), configured, 'dir');
    const checks = await loadWithRoot(configured);
    fs.unlinkSync(configured);
    fs.mkdirSync(configured);
    expect(checks.isAllowedPath(configured)).toBe(false);
    expect(await checks.isAllowedPathAsync(configured)).toBe(false);
  });
});

describe.each([
  {name: 'isAllowedPath', checkPath: isAllowedPath},
  {name: 'isAllowedPathAsync', checkPath: isAllowedPathAsync},
])('$name', ({name, checkPath}) => {
  const [root] = config.allowedPaths!;

  it('Allows the configured root itself', async () => {
    expect(await checkPath(root)).toBe(true);
  });

  it('Allows paths under an allowed path', async () => {
    expect(await checkPath(testDirectory)).toBe(true);
  });

  it('Allows paths whose parent exists under an allowed path', async () => {
    expect(await checkPath(path.join(testDirectory, 'does', 'not', 'exist'))).toBe(true);
  });

  it('Rejects paths outside the allowed paths', async () => {
    expect(await checkPath(path.dirname(root))).toBe(false);
  });

  it('Rejects a sibling with the same prefix, including through symlinks', async () => {
    const sibling = fs.mkdtempSync(`${root}-private-`);
    const link = path.join(testDirectory, `outside-${name}`);
    fs.symlinkSync(sibling, link, 'dir');

    expect(await checkPath(sibling)).toBe(false);
    expect(await checkPath(path.join(sibling, 'new', 'file'))).toBe(false);
    expect(await checkPath(link)).toBe(false);
  });

  it('Rejects a dangling symlink even when its parent is allowed', async () => {
    const link = path.join(testDirectory, `dangling-${name}`);
    fs.symlinkSync(`${root}-missing`, link);

    expect(await checkPath(link)).toBe(false);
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
