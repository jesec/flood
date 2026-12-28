import fs from 'node:fs';
import path from 'node:path';

import type {TorrentProperties} from '@shared/types/Torrent';
import {TorrentContentPriority} from '@shared/types/TorrentContent';
import fastify from 'fastify';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import {getTempPath} from '../../models/TemporaryStorage';
import Users from '../../models/Users';
import {getAllServices} from '../../services';
import {getContentToken} from '../../util/authUtil';
import constructRoutes from '..';

const app = fastify();
const directory = getTempPath('contents');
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
