import childProcess from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';

import type {TorrentProperties} from '@shared/types/Torrent';
import {TorrentContentPriority} from '@shared/types/TorrentContent';
import fastify from 'fastify';
import tar from 'tar-fs';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import config from '../../../config';
import {getTempPath} from '../../models/TemporaryStorage';
import Users from '../../models/Users';
import {getAllServices} from '../../services';
import {getAuthToken, getContentToken} from '../../util/authUtil';
import constructRoutes from '..';

const app = fastify();
const directory = getTempPath('contents');
const sibling = getTempPath('contents-private');
const cookie = `jwt=${getAuthToken('_config')}`;
const get = (url: string, headers: Record<string, string> = {}) => app.inject({url, headers: {cookie, ...headers}});
const data = '/api/torrents/one/contents/0/data';

let files: string[] = [];

beforeAll(async () => {
  fs.mkdirSync(path.join(directory, 'folder'), {recursive: true});
  fs.mkdirSync(sibling);
  fs.writeFileSync(path.join(directory, 'folder', 'file.mp4'), 'data');
  fs.writeFileSync(path.join(directory, 'folder', 'source.bin'), 'movie');
  fs.symlinkSync(path.join('folder', 'source.bin'), path.join(directory, 'movie.mp4'));
  fs.symlinkSync(path.join('folder', 'source.bin'), path.join(directory, 'copy.mp4'));
  fs.writeFileSync(path.join(sibling, 'outside.mp4'), 'outside');
  fs.symlinkSync(sibling, path.join(directory, 'link'), 'dir');
  fs.symlinkSync(path.join(sibling, 'outside.mp4'), path.join(directory, 'link.mp4'));

  await constructRoutes(app);
  await app.ready();
  const services = getAllServices(Users.getConfigUser());
  vi.spyOn(services.torrentService, 'getTorrent').mockImplementation(
    (hash) => ({directory, name: hash, hash}) as TorrentProperties,
  );
  vi.spyOn(services.clientGatewayService, 'getTorrentContents').mockImplementation(async (hash) =>
    (hash === 'one' ? files : ['folder/file.mp4']).map((file, index) => ({
      index,
      path: file,
      filename: path.basename(file),
      sizeBytes: 4,
      percentComplete: 100,
      priority: TorrentContentPriority.NORMAL,
    })),
  );
});

afterAll(async () => {
  vi.restoreAllMocks();
  await app.close();
});

describe('Torrent content paths', () => {
  it('Confines files to their torrent even without --allowedpath', async () => {
    const previous = config.allowedPaths;
    try {
      config.allowedPaths = undefined;
      files = ['link.mp4'];
      expect((await get(data)).statusCode).toBe(403);
      files = ['folder/file.mp4'];
      expect((await get(data)).statusCode).toBe(200);
    } finally {
      config.allowedPaths = previous;
    }
  });

  it.each(['single.torrent', 'missing.torrent'])(
    'Honors --allowedpath for %s inside its torrent directory',
    async (file) => {
      const {torrentService} = getAllServices(Users.getConfigUser());
      vi.mocked(torrentService.getTorrent).mockReturnValueOnce({
        directory: path.resolve('fixtures'),
      } as TorrentProperties);
      files = [file];
      const res = await get(data);
      expect(res.statusCode).toBe(403);
      expect(res.json()).toMatchObject({code: 'EACCES', message: expect.stringContaining('--allowedpath')});
    },
  );

  it.each([
    '../contents-private/outside.mp4',
    'folder/../folder/file.mp4',
    '..\\contents-private\\outside.mp4',
    '/folder/file.mp4',
    'C:\\folder\\file.mp4',
    'link/outside.mp4',
    'link.mp4',
    'folder',
    '.',
    '',
  ])('Rejects %j for downloads and mediainfo', async (file) => {
    files = [file, 'folder/file.mp4'];
    expect((await get(data)).statusCode).toBe(403);
    expect((await get('/api/torrents/one/contents/all/data')).statusCode).toBe(403);
    expect((await get('/api/torrents/two,one/contents/all/data')).statusCode).toBe(403);
    expect((await get('/api/torrents/one/mediainfo')).statusCode).toBe(403);
  });

  it('Returns 404 for missing files', async () => {
    files = ['missing.mp4'];
    expect((await get(data)).statusCode).toBe(404);
    expect((await get('/api/torrents/one/mediainfo')).statusCode).toBe(404);
  });

  it('Serves an in-root alias with its torrent filename and media type', async () => {
    files = ['movie.mp4'];
    const res = await get(data);
    expect(res.statusCode).toBe(200);
    expect(res.body).toBe('movie');
    expect(res.headers['content-type']).toBe('video/mp4');
    expect(res.headers['content-disposition']).toBe('inline; filename=movie.mp4');
  });

  it.each(['one', 'one,two'])('Preserves both aliases as regular files in the %s archive', async (hashes) => {
    files = ['copy.mp4', 'movie.mp4'];
    const res = await get(`/api/torrents/${hashes}/contents/all/data`);
    expect(res.statusCode).toBe(200);
    const target = getTempPath(`archive-${hashes}`);
    fs.mkdirSync(target);
    await pipeline(Readable.from([res.rawPayload]), tar.extract(target));

    const folder = hashes === 'one' ? target : path.join(target, 'one');
    expect(fs.readdirSync(folder).sort()).toEqual(files);
    for (const name of files) {
      expect(fs.lstatSync(path.join(folder, name)).isFile()).toBe(true);
      expect(fs.readFileSync(path.join(folder, name), 'utf8')).toBe('movie');
    }
  });

  it('Selects media by torrent filename but passes the checked target to mediainfo', async () => {
    files = ['missing.mp4', 'movie.mp4'];
    const exec = vi.spyOn(childProcess, 'execFile').mockImplementationOnce((_command, _args, _options, callback) => {
      callback?.(null, 'metadata', '');
      return new childProcess.ChildProcess();
    });
    const res = await get('/api/torrents/one/mediainfo');
    expect(res.json()).toEqual({output: 'metadata'});
    expect(exec).toHaveBeenCalledWith(
      'mediainfo',
      [`.${path.sep}${path.join('folder', 'source.bin')}`],
      expect.objectContaining({cwd: fs.realpathSync(directory)}),
      expect.any(Function),
    );
  });

  it('Restricts content tokens to the requested torrent and indices', async () => {
    files = ['folder/file.mp4'];
    const token = getContentToken({username: '_config', hash: 'one', indices: '0'});
    const download = (url: string) => app.inject({url, query: {token}});
    expect((await download(data)).statusCode).toBe(200);
    expect((await download('/api/torrents/two/contents/0/data')).statusCode).toBe(401);
    expect((await download('/api/torrents/one/contents/all/data')).statusCode).toBe(401);
  });
});

describe('Torrent content response headers', () => {
  it.each(['html', 'svg', 'xml', 'js', 'pdf', 'unknown'])('Forces a .%s download even for a range', async (ext) => {
    files = [`file.${ext}`];
    fs.writeFileSync(path.join(directory, files[0]), 'data');

    const full = await get(data);
    const partial = await get(data, {range: 'bytes=0-1'});
    expect(full.statusCode).toBe(200);
    expect(partial.statusCode).toBe(206);
    for (const res of [full, partial]) {
      expect(res.headers['content-type']).toBe('application/octet-stream');
      expect(res.headers['content-disposition']).toMatch(/^attachment;/);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['content-security-policy']).toBe("sandbox; default-src 'none'");
    }
  });

  it('Retains byte ranges and passive inline media playback', async () => {
    files = ['folder/file.mp4'];
    const res = await get(data, {range: 'bytes=0-1'});
    expect(res.statusCode).toBe(206);
    expect(res.body).toBe('da');
    expect(res.headers['content-type']).toBe('video/mp4');
    expect(res.headers['content-disposition']).toMatch(/^inline;/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBe(
      "sandbox allow-same-origin; default-src 'none'; media-src 'self'; img-src 'self'",
    );
  });
});
