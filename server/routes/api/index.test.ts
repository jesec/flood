import fs from 'node:fs';
import path from 'node:path';

import fastify, {LogController} from 'fastify';
import supertest from 'supertest';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import type {FloodSettings} from '../../../shared/types/FloodSettings';
import {getTempPath} from '../../models/TemporaryStorage';
import {getAuthToken} from '../../util/authUtil';
import constructRoutes from '..';

vi.useRealTimers();

const app = fastify({logController: new LogController({disableRequestLogging: true}), logger: false});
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

const settings: Partial<FloodSettings> = {
  startTorrentsOnLoad: false,
  torrentDestinations: {
    '': '/home/download/test',
  },
};

describe('PATCH /api/settings', () => {
  it('Adds settings', async () => {
    const res = await request
      .patch('/api/settings')
      .send(settings)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(res.body).toStrictEqual({...settings});
  });
});

describe('GET /api/settings', () => {
  it('Gets all settings', async () => {
    const res = await request
      .get('/api/settings')
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(res.body).toMatchObject(settings);
  });
});

describe('GET /api/settings/{property}', () => {
  Object.keys(settings).forEach((setting) => {
    it(`Gets property ${setting}`, async () => {
      const res = await request
        .get(`/api/settings/${setting}`)
        .send()
        .set('Cookie', [authToken])
        .set('Accept', 'application/json')
        .expect(200)
        .expect('Content-Type', /json/);

      expect(settings).toMatchObject(res.body);
    });
  });
});

describe('GET /api/directory-list', () => {
  const directory = getTempPath('directory-list');

  beforeAll(() => {
    fs.rmSync(directory, {recursive: true, force: true});
    fs.mkdirSync(path.join(directory, 'subdirectory'), {recursive: true});
    fs.writeFileSync(path.join(directory, 'file.txt'), 'test');
    fs.symlinkSync(path.join(directory, 'file.txt'), path.join(directory, 'file-link'));
    fs.symlinkSync(path.join(directory, 'subdirectory'), path.join(directory, 'directory-link'));
    fs.symlinkSync(path.join(directory, 'missing'), path.join(directory, 'broken-link'));
  });

  it('Requires authentication before checking the requested path', async () => {
    await request.get('/api/directory-list').query({path: directory}).expect(401);
    await request.get('/api/directory-list').query({path: '/root'}).expect(401);
  });

  it('Rejects an invalid session', async () => {
    await request.get('/api/directory-list').query({path: directory}).set('Cookie', 'jwt=invalid').expect(401);
  });

  it('Lists directories and files', async () => {
    const res = await request
      .get('/api/directory-list')
      .query({path: directory})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    expect(res.body.path).toBe(directory);
    expect(res.body.directories).toEqual(expect.arrayContaining(['subdirectory', 'directory-link']));
    expect(res.body.files).toEqual(expect.arrayContaining(['file.txt', 'file-link']));
    expect(res.body.files).not.toContain('broken-link');
  });

  it('Rejects paths outside the allowed paths', async () => {
    await request
      .get('/api/directory-list')
      .query({path: '/root'})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(403);
  });

  it('Returns 404 for a missing path', async () => {
    await request
      .get('/api/directory-list')
      .query({path: getTempPath('missing-directory')})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(404);
  });
});

describe('GET /api/history', () => {
  it('Gets transfer history', async () => {
    const res = await request
      .get('/api/history')
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    expect(Array.isArray(res.body.download)).toBe(true);
    expect(Array.isArray(res.body.upload)).toBe(true);
    expect(Array.isArray(res.body.timestamps)).toBe(true);
  });
});

describe('notifications', () => {
  it('Gets notifications', async () => {
    const res = await request
      .get('/api/notifications')
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    expect(Array.isArray(res.body.notifications)).toBe(true);
    expect(res.body.count).toMatchObject({read: 0, total: 0, unread: 0});
  });

  it('Clears notifications', async () => {
    await request.delete('/api/notifications').set('Cookie', [authToken]).expect(200);
  });
});

describe('GET /openapi.json', () => {
  it('Returns OpenAPI spec', async () => {
    const res = await request.get('/openapi.json').send().expect(200).expect('Content-Type', /json/);

    expect(res.body).toMatchObject({
      openapi: '3.0.3',
      info: {title: 'Flood API'},
    });
  });
});

describe('GET /api/openapi.json', () => {
  it('Returns OpenAPI spec', async () => {
    const res = await request.get('/api/openapi.json').send().expect(200).expect('Content-Type', /json/);

    expect(res.body).toMatchObject({
      openapi: '3.0.3',
      info: {title: 'Flood API'},
    });
  });
});
