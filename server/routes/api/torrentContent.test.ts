import fs from 'node:fs';
import path from 'node:path';

import type {TorrentProperties} from '@shared/types/Torrent';
import {TorrentContentPriority} from '@shared/types/TorrentContent';
import fastify from 'fastify';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import {getTempPath} from '../../models/TemporaryStorage';
import Users from '../../models/Users';
import {getAllServices} from '../../services';
import {getAuthToken, getContentToken} from '../../util/authUtil';
import constructRoutes from '..';

const app = fastify();
const directory = getTempPath('contents');
const cookie = `jwt=${getAuthToken('_config')}`;
const get = (url: string, headers: Record<string, string> = {}) => app.inject({url, headers: {cookie, ...headers}});
const data = '/api/torrents/one/contents/0/data';

let files: string[] = [];

beforeAll(async () => {
  fs.mkdirSync(path.join(directory, 'folder'), {recursive: true});
  fs.writeFileSync(path.join(directory, 'folder', 'file.mp4'), 'data');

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
