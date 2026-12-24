import fs from 'node:fs';

import type {DelugeConnectionSettings} from '@shared/schema/ClientConnectionSettings';
import fastify, {LogController} from 'fastify';
import supertest from 'supertest';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';

import type {ClientSettings} from '../../../shared/types/ClientSettings';
import {getTempPath} from '../../models/TemporaryStorage';
import Users from '../../models/Users';
import * as services from '../../services';
import DelugeClientGatewayService from '../../services/Deluge/clientGatewayService';
import DelugeClientRequestManager from '../../services/Deluge/clientRequestManager';
import {getAuthToken} from '../../util/authUtil';
import constructRoutes from '..';

vi.mock('../../services/Deluge/clientRequestManager');

const app = fastify({logController: new LogController({disableRequestLogging: true}), logger: true});
let request: supertest.Agent;

beforeAll(async () => {
  await constructRoutes(app);
  await app.ready();
  request = supertest(app.server);
});

afterAll(async () => {
  await app.close();
});

const authToken = `jwt=${getAuthToken('_config')}`;

describe('GET /api/client/connection-test', () => {
  it('Checks connection status', async () => {
    const res = await request
      .get('/api/client/connection-test')
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(res.body).toMatchObject({isConnected: true});
  });
});

const settings: Partial<ClientSettings> = {
  throttleGlobalDownSpeed: 2048 * 1024,
  throttleGlobalUpSpeed: 2048 * 1024,
};

describe('PATCH /api/client/settings', () => {
  it('Sets client settings', async () => {
    await request
      .patch('/api/client/settings')
      .send(settings)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);
  });
});

describe('GET /api/client/settings', () => {
  it('Gets all client settings', async () => {
    const res = await request
      .get('/api/client/settings')
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(res.body).toMatchObject(settings);
  });
});

describe('GET /api/client/capabilities', () => {
  it('Gets the capabilities of the connected client', async () => {
    const res = await request
      .get('/api/client/capabilities')
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(res.body).toMatchObject({
      client: 'rTorrent',
      tags: true,
      initialSeeding: true,
      sequential: true,
      torrentPriority: 'levels',
      filePriority: true,
      add: {url: true, magnet: true, basePath: true},
      move: {files: true, checkHash: true, basePath: true},
      trackers: {toggle: true, remove: true},
    });
    expect(res.body.clientSettings).toContain('dht');
  });

  it('Rejects unauthenticated requests', async () => {
    await request.get('/api/client/capabilities').send().set('Accept', 'application/json').expect(401);
  });
});

describe('native Deluge labels over the API', () => {
  const connection: DelugeConnectionSettings = {
    client: 'Deluge',
    type: 'rpc',
    version: 1,
    host: 'localhost',
    port: 58846,
    username: 'test',
    password: '',
  };
  let rpc: ReturnType<typeof vi.mocked<DelugeClientRequestManager>>;
  const destination = getTempPath('deluge');

  beforeEach(() => {
    const user = Users.getConfigUser();
    const existingServices = services.getAllServices(user);
    rpc = vi.mocked(new DelugeClientRequestManager(connection));
    rpc.daemonGetMethodList.mockResolvedValue(['label.get_labels', 'label.add', 'label.set_torrent']);
    rpc.coreGetEnabledPlugins.mockResolvedValue(['Label']);
    rpc.labelGetLabels.mockResolvedValue(['unused']);
    rpc.coreAddTorrentFile.mockResolvedValue('added');
    rpc.coreForceRecheck.mockResolvedValue(undefined);
    rpc.coreAddTorrentMagnet.mockResolvedValue('magnet');
    const clientGatewayService = new DelugeClientGatewayService({...user, client: connection}, rpc);
    vi.spyOn(services, 'getAllServices').mockReturnValue({...existingServices, clientGatewayService});
  });

  afterEach(() => vi.restoreAllMocks());

  it('sends current plugin capabilities and unused labels together on each activity stream connection', async () => {
    const origin = await app.listen({host: '127.0.0.1', port: 0});
    const readSnapshot = async () => {
      const response = await fetch(origin + '/api/activity-stream', {
        headers: {Cookie: authToken, Accept: 'text/event-stream'},
        signal: AbortSignal.timeout(5000),
      });
      if (!response.body) {
        throw new Error('Missing activity stream');
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      try {
        let events = '';
        while (true) {
          const {done, value} = await reader.read();
          if (done) {
            throw new Error('Missing client capabilities event');
          }
          events += value;
          const match = /event: *CLIENT_CAPABILITIES_UPDATE\r?\ndata: *(.+)\r?\n/.exec(events);
          if (match) {
            return JSON.parse(match[1]);
          }
        }
      } finally {
        await reader.cancel();
      }
    };

    rpc.coreGetEnabledPlugins.mockResolvedValueOnce([]);
    await expect(readSnapshot()).resolves.toMatchObject({capabilities: {tags: false}, tags: null});
    expect(rpc.labelGetLabels).not.toHaveBeenCalled();
    await expect(readSnapshot()).resolves.toMatchObject({
      capabilities: {client: 'Deluge', tags: true, tagLimit: 1},
      tags: ['unused'],
    });
    expect(rpc.coreGetEnabledPlugins).toHaveBeenCalledTimes(2);
    expect(rpc.labelGetLabels).toHaveBeenCalledOnce();
  });

  it('refreshes Deluge capabilities without loading the label inventory', async () => {
    await request
      .get('/api/client/capabilities')
      .set('Cookie', [authToken])
      .expect(200)
      .expect(({body}) => {
        expect(body).toMatchObject({client: 'Deluge', tags: true, tagLimit: 1});
        expect(body).not.toHaveProperty('labels');
      });

    rpc.coreGetEnabledPlugins.mockResolvedValue([]);
    await request
      .get('/api/client/capabilities')
      .set('Cookie', [authToken])
      .expect(200)
      .expect(({body}) => {
        expect(body).toMatchObject({client: 'Deluge', tags: false});
      });
    expect(rpc.labelGetLabels).not.toHaveBeenCalled();
  });

  it('rejects unsupported explicit tag updates while accepting torrent adds', async () => {
    rpc.daemonGetMethodList.mockResolvedValue([]);
    await request
      .patch('/api/torrents/tags')
      .set('Cookie', [authToken])
      .send({hashes: ['A'], tags: []})
      .expect(500)
      .expect(({body}) => {
        expect(body).toMatchObject({message: 'Deluge does not support tags.'});
      });
    await request
      .post('/api/torrents/add-files')
      .set('Cookie', [authToken])
      .send({destination, files: ['base64']})
      .expect(200, ['ADDED']);
    expect(rpc.labelSetTorrent).not.toHaveBeenCalled();
  });

  it('requires explicit confirmation to create a label during an add', async () => {
    const options = {destination, files: ['base64'], tags: ['Movies']};
    await request.post('/api/torrents/add-files').set('Cookie', [authToken]).send(options).expect(500);
    expect(rpc.coreAddTorrentFile).not.toHaveBeenCalled();
    expect(rpc.labelAdd).not.toHaveBeenCalled();

    await request
      .post('/api/torrents/add-files')
      .set('Cookie', [authToken])
      .set('x-flood-create-deluge-label', 'true')
      .send(options)
      .expect(200, ['ADDED']);
    expect(rpc.labelAdd).toHaveBeenCalledExactlyOnceWith('movies');
    expect(rpc.labelSetTorrent).toHaveBeenCalledExactlyOnceWith('added', 'movies');
  });

  it('returns the successful magnet addition with a separate label warning', async () => {
    rpc.labelSetTorrent.mockRejectedValue(new Error('Label plugin stopped'));
    await request
      .post('/api/torrents/add-urls')
      .set('Cookie', [authToken])
      .send({destination, urls: ['magnet:?xt=urn:btih:0123456789012345678901234567890123456789'], tags: ['unused']})
      .expect('x-flood-torrent-tag-warning', 'true')
      .expect(200, ['magnet']);
    expect(rpc.coreAddTorrentMagnet).toHaveBeenCalledOnce();
  });

  it('applies a native label while returning the created torrent file', async () => {
    const sourcePath = getTempPath('deluge-source.txt');
    fs.writeFileSync(sourcePath, 'test content');
    await request
      .post('/api/torrents/create')
      .set('Cookie', [authToken])
      .send({sourcePath, trackers: [], isPrivate: false, tags: ['unused']})
      .expect('Content-Type', /application\/x-bittorrent/)
      .expect(200);
    expect(rpc.labelSetTorrent).toHaveBeenCalledExactlyOnceWith('added', 'unused');
    expect(rpc.coreAddTorrentFile).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      expect.objectContaining({seed_mode: true}),
    );
    expect(rpc.coreForceRecheck).not.toHaveBeenCalled();
  });

  it('keeps the generated torrent available if Deluge cannot add it', async () => {
    const sourcePath = getTempPath('deluge-add-failure.txt');
    fs.writeFileSync(sourcePath, 'test content');
    rpc.coreAddTorrentFile.mockRejectedValueOnce(new Error('Daemon unavailable'));
    await request
      .post('/api/torrents/create')
      .set('Cookie', [authToken])
      .send({sourcePath, trackers: [], isPrivate: false, tags: ['unused']})
      .expect('Content-Type', /application\/x-bittorrent/)
      .expect('x-flood-torrent-tag-warning', 'true')
      .expect(200);
    expect(rpc.labelSetTorrent).not.toHaveBeenCalled();
  });

  it('reports missing label consent when creating a torrent', async () => {
    const sourcePath = getTempPath('unconfirmed-label-source.txt');
    fs.writeFileSync(sourcePath, 'test content');
    await request
      .post('/api/torrents/create')
      .set('Cookie', [authToken])
      .send({sourcePath, trackers: [], isPrivate: false, tags: ['new']})
      .expect(500)
      .expect(({body}) => expect(body.message).toContain('Confirm creation'));
    expect(rpc.coreAddTorrentFile).not.toHaveBeenCalled();
  });

  it('passes label creation consent through for explicit tag updates', async () => {
    await request
      .patch('/api/torrents/tags')
      .set('Cookie', [authToken])
      .set('x-flood-create-deluge-label', 'true')
      .send({hashes: ['A', 'B'], tags: ['New']})
      .expect(200);
    expect(rpc.labelAdd).toHaveBeenCalledExactlyOnceWith('new');
    expect(rpc.labelSetTorrent.mock.calls).toEqual([
      ['A', 'new'],
      ['B', 'new'],
    ]);
  });
});
