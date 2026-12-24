import fastify, {LogController} from 'fastify';
import supertest from 'supertest';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';

import type {ClientSettings} from '../../../shared/types/ClientSettings';
import {getAuthToken} from '../../util/authUtil';
import constructRoutes from '..';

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
