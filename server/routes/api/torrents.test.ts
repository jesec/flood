import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import stream from 'node:stream';

import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import fastify, {LogController} from 'fastify';
import supertest from 'supertest';
import tar from 'tar-fs';
import {beforeAll, describe, expect, it} from 'vitest';

import config from '../../../config';
import {buildPaths as paths} from '../../../shared/config/buildPaths';
import type {TorrentStatus} from '../../../shared/constants/torrentStatusMap';
import type {AddTorrentByFileOptions, AddTorrentByURLOptions} from '../../../shared/schema/api/torrents';
import type {MoveTorrentsOptions, SetTorrentsTrackersOptions} from '../../../shared/types/api/torrents';
import type {TorrentList} from '../../../shared/types/Torrent';
import type {TorrentContent} from '../../../shared/types/TorrentContent';
import type {TorrentTracker} from '../../../shared/types/TorrentTracker';
import {getTempPath} from '../../models/TemporaryStorage';
import {getAuthToken} from '../../util/authUtil';
import constructRoutes from '..';

const app = fastify({
  bodyLimit: 100 * 1024 * 1024 * 1024,
  logController: new LogController({disableRequestLogging: true}),
  forceCloseConnections: true,
});
let request: supertest.Agent;

const activityStream = new stream.PassThrough();
const authToken = `jwt=${getAuthToken('_config')}`;
const rl = readline.createInterface({input: activityStream});

beforeAll(async () => {
  console.time('before all');
  await constructRoutes(app);
  await app.ready();
  request = supertest(app.server);
  request
    .get('/api/activity-stream')
    .send()
    .set('Cookie', [authToken])
    .accept('text/event-stream')
    .pipe(activityStream);
});

const tempDirectory = getTempPath('download');

const torrentFiles = [
  path.join(paths.appSrc, 'fixtures/single.torrent'),
  path.join(paths.appSrc, 'fixtures/multi.torrent'),
].map((torrentPath) => Buffer.from(fs.readFileSync(torrentPath)).toString('base64')) as [string, ...string[]];

const mock = new MockAdapter(axios, {onNoMatch: 'passthrough'});

mock
  .onGet('https://www.torrents/single.torrent')
  .reply(200, fs.readFileSync(path.join(paths.appSrc, 'fixtures/single.torrent')));

mock
  .onGet('https://www.torrents/multi.torrent')
  .reply(200, fs.readFileSync(path.join(paths.appSrc, 'fixtures/multi.torrent')));

const torrentURLs: [string, ...string[]] = [
  'https://www.torrents/single.torrent',
  'https://www.torrents/multi.torrent',
];

const torrentHashes: string[] = [];

const torrentCookies = {
  'flood.js.org': ['test=test'],
};

const testTrackers = [
  `https://${crypto.randomBytes(8).toString('hex')}.com/announce`,
  `http://${crypto.randomBytes(8).toString('hex')}.com/announce?key=test`,
  `http://${crypto.randomBytes(8).toString('hex')}.com/announce.php?key=test`,
];

let torrentHash = '';
let createdTorrentHash = '';
const createdTorrentHashes: Array<string> = [];

const watchTorrentList = (op: 'add' | 'remove' | 'replace' | 'move' | 'copy' | 'test'): Promise<void> => {
  return new Promise((resolve) => {
    let eventDetected = false;
    rl.on('line', (input) => {
      if (eventDetected && input.includes(`"op":"${op}"`)) {
        resolve();
      }
      if (input.includes('TORRENT_LIST_DIFF_CHANGE')) {
        eventDetected = true;
      }
    });
  });
};

describe('POST /api/torrents/add-urls', () => {
  const addTorrentByURLOptions: AddTorrentByURLOptions = {
    urls: torrentURLs,
    cookies: torrentCookies,
    destination: tempDirectory,
    tags: ['testURLs'],
    isBasePath: false,
    start: false,
  };

  it('Adds torrents via URLs with incorrect options', async () => {
    await request
      .post('/api/torrents/add-urls')
      .send({...addTorrentByURLOptions, nonExistingOption: 1})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(400)
      .expect('Content-Type', /json/);
  });

  it('Adds torrents to disallowed path via URLs', async () => {
    const res = await request
      .post('/api/torrents/add-urls')
      .send({
        ...addTorrentByURLOptions,
        destination: path.join(os.tmpdir(), 'notAllowed'),
      })
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(403)
      .expect('Content-Type', /json/);

    expect(res.body).toMatchObject({code: 'EACCES'});
  });

  it('Adds torrents via URLs', async () => {
    const torrentAdded = watchTorrentList('add');
    const res = await request
      .post('/api/torrents/add-urls')
      .send(addTorrentByURLOptions)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect('Content-Type', /json/);

    if (res.status !== 200 && res.status !== 202) {
      throw new Error('Failed to add torrents');
    }

    // Continue after 15 seconds even if torrentAdded is not resolved to let the next step
    // determine if the torrents have been successfully added.
    await Promise.race([torrentAdded, new Promise((r) => setTimeout(r, 1000 * 15))]);
    await new Promise((r) => setTimeout(r, 1000 * 3));
  });

  it('GET /api/torrents to verify torrents are added via URLs', async () => {
    const res = await request
      .get('/api/torrents')
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(res.body.torrents).not.toBeNull();
    const torrentList: TorrentList = res.body.torrents;

    const addedTorrents = Object.values(torrentList).filter((torrent) =>
      addTorrentByURLOptions.tags?.every((tag) => torrent.tags.includes(tag)),
    );

    expect(addedTorrents).toHaveLength(addTorrentByURLOptions.urls.length);

    await Promise.all(
      addedTorrents.map(async (torrent) => {
        expect(torrent.directory.startsWith(addTorrentByURLOptions.destination as string)).toBe(true);

        const expectedStatuses: Array<TorrentStatus> = addTorrentByURLOptions.start
          ? ['downloading']
          : ['stopped', 'inactive'];
        expect(torrent.status).toEqual(expect.arrayContaining(expectedStatuses));

        torrentHashes.push(torrent.hash);
        torrentHash = torrent.hash;
      }),
    );
  });
});

describe('POST /api/torrents/delete', () => {
  const torrentDeleted = watchTorrentList('remove');
  it('Deletes added torrents', async () => {
    await request
      .post('/api/torrents/delete')
      .send({hashes: torrentHashes, deleteData: true})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    await Promise.race([torrentDeleted, new Promise((r) => setTimeout(r, 1000 * 15))]);
    await new Promise((r) => setTimeout(r, 1000 * 3));
  });
});

describe('POST /api/torrents/add-files', () => {
  const addTorrentByFileOptions: AddTorrentByFileOptions = {
    files: torrentFiles,
    destination: tempDirectory,
    tags: ['testAddFiles'],
    isBasePath: false,
    start: false,
  };

  it('Adds torrents via files with incorrect options', async () => {
    await request
      .post('/api/torrents/add-files')
      .send({...addTorrentByFileOptions, destination: []})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(400)
      .expect('Content-Type', /json/);
  });

  it('Adds torrents to disallowed path via files', async () => {
    const res = await request
      .post('/api/torrents/add-files')
      .send({
        ...addTorrentByFileOptions,
        destination: path.join(os.tmpdir(), 'notAllowed'),
      })
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(403)
      .expect('Content-Type', /json/);

    expect(res.body).toMatchObject({code: 'EACCES'});
  });

  it('Adds torrents via files', async () => {
    const torrentAdded = watchTorrentList('add');
    const res = await request
      .post('/api/torrents/add-files')
      .send(addTorrentByFileOptions)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect('Content-Type', /json/);

    if (res.status !== 200 && res.status !== 202) {
      throw new Error(`Failed to add torrents ${JSON.stringify(res.body)}`);
    }

    await torrentAdded;
  });

  it('GET /api/torrents to verify torrents are added via files', async () => {
    const res = await request
      .get('/api/torrents')
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(res.body.torrents == null).toBe(false);
    const torrentList: TorrentList = res.body.torrents;

    const addedTorrents = Object.values(torrentList).filter((torrent) =>
      addTorrentByFileOptions.tags?.every((tag) => torrent.tags.includes(tag)),
    );

    expect(addedTorrents).toHaveLength(addTorrentByFileOptions.files.length);

    await Promise.all(
      addedTorrents.map(async (torrent) => {
        expect(torrent.directory.startsWith(addTorrentByFileOptions.destination as string)).toBe(true);
      }),
    );
  });
});

describe('POST /api/torrents/create', () => {
  const createdTorrentTags = ['testCreate'];

  it('Creates a multi-file torrent', async () => {
    const torrentAdded = watchTorrentList('add');
    const multiDirectoryPath = path.join(tempDirectory, '/multi');

    fs.mkdirSync(multiDirectoryPath, {recursive: true});
    fs.writeFileSync(path.join(multiDirectoryPath, 'dummy'), 'test');
    fs.writeFileSync(path.join(multiDirectoryPath, 'dummy2'), 'test');

    await request
      .post('/api/torrents/create')
      .send({
        sourcePath: multiDirectoryPath,
        tags: createdTorrentTags,
        trackers: testTrackers,
        start: true,
        isPrivate: false,
      })
      .set('Cookie', [authToken])
      .set('Accept', 'application/x-bittorrent')
      .expect(200)
      .expect('Content-Type', /x-bittorrent/);

    await torrentAdded;
  });

  it('Creates a single-file torrent', async () => {
    const torrentAdded = watchTorrentList('add');
    const singleDirectoryPath = path.join(tempDirectory, '/single');
    const singleFilePath = path.join(singleDirectoryPath, 'dummy');

    fs.mkdirSync(singleDirectoryPath, {recursive: true});
    fs.writeFileSync(singleFilePath, 'test');

    await request
      .post('/api/torrents/create')
      .send({
        sourcePath: singleFilePath,
        tags: createdTorrentTags,
        trackers: testTrackers,
        start: true,
        isPrivate: false,
      })
      .set('Cookie', [authToken])
      .set('Accept', 'application/x-bittorrent')
      .expect(200)
      .expect('Content-Type', /x-bittorrent/);

    await torrentAdded;
  });

  it('GET /api/torrents to verify torrents are added via creation', async () => {
    const res = await request
      .get('/api/torrents')
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(res.body.torrents == null).toBe(false);
    const torrentList: TorrentList = res.body.torrents;

    const addedTorrents = Object.values(torrentList).filter((torrent) =>
      createdTorrentTags.every((tag) => torrent.tags.includes(tag)),
    );

    expect(addedTorrents).toHaveLength(2);

    await Promise.all(
      addedTorrents.map(async (torrent) => {
        createdTorrentHash = torrent.hash;
        createdTorrentHashes.push(torrent.hash);
        expect(torrent.isPrivate).toBe(false);

        if (config.configUser?.client === 'Transmission') {
          // TODO: Test skipped as Transmission does not support isCompleted and isBasePath
          return;
        }

        expect(torrent.percentComplete).toBe(100);
      }),
    );
  });
});

describe('PATCH /api/torrents/trackers', () => {
  it('Sets single tracker', async () => {
    const setTrackersOptions: SetTorrentsTrackersOptions = {
      hashes: [torrentHash],
      trackers: [testTrackers[0]],
    };

    await request
      .patch('/api/torrents/trackers')
      .send(setTrackersOptions)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);
  });

  it('Sets multiple trackers', async () => {
    const setTrackersOptions: SetTorrentsTrackersOptions = {
      hashes: [torrentHash],
      trackers: testTrackers,
    };

    await request
      .patch('/api/torrents/trackers')
      .send(setTrackersOptions)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);
  });

  it('GET /api/torrents/{hash}/trackers', async () => {
    const res = await request
      .get(`/api/torrents/${torrentHash}/trackers`)
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    const trackers: Array<TorrentTracker> = res.body;
    expect(trackers.filter((tracker) => testTrackers.includes(tracker.url)).length).toBeGreaterThanOrEqual(
      testTrackers.length,
    );
  });
});

describe('GET /api/torrents/{hash}/contents', () => {
  it('Gets contents of torrents', async () => {
    const res = await request
      .get(`/api/torrents/${torrentHash}/contents`)
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    const contents: Array<TorrentContent> = res.body;

    expect(Array.isArray(contents)).toBe(true);
  });

  it('Downloads contents of multiple torrents as a single archive', async () => {
    const torrentListResponse = await request
      .get('/api/torrents')
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);
    const torrentList: TorrentList = torrentListResponse.body.torrents;

    // Clients differ in how they interpret isBasePath, so create the files at
    // the locations the client actually reports rather than assuming where
    // the create endpoint put them.
    for (const hash of createdTorrentHashes) {
      const contentsResponse = await request
        .get(`/api/torrents/${hash}/contents`)
        .set('Cookie', [authToken])
        .set('Accept', 'application/json')
        .expect(200);
      const contents: Array<TorrentContent> = contentsResponse.body;

      for (const content of contents) {
        const filePath = path.join(torrentList[hash].directory, content.path);
        fs.mkdirSync(path.dirname(filePath), {recursive: true});
        fs.writeFileSync(filePath, 'test');
      }
    }

    const res = await request
      .get(`/api/torrents/${createdTorrentHashes.join(',')}/contents/all/data`)
      .set('Cookie', [authToken])
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Array<Buffer> = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);

    expect(res.headers['content-disposition']).toMatch(/\.tar/);
    expect(Buffer.isBuffer(res.body)).toBe(true);

    const extractDirectory = path.join(tempDirectory, 'extracted-contents');
    fs.rmSync(extractDirectory, {recursive: true, force: true});
    fs.mkdirSync(extractDirectory, {recursive: true});

    await new Promise<void>((resolve, reject) => {
      stream.Readable.from(res.body as Buffer)
        .pipe(tar.extract(extractDirectory))
        .on('finish', resolve)
        .on('error', reject);
    });

    const extractedFiles: Array<string> = [];
    const collectFiles = (directory: string) => {
      for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
          collectFiles(entryPath);
        } else {
          extractedFiles.push(path.relative(extractDirectory, entryPath));
        }
      }
    };
    collectFiles(extractDirectory);

    expect(extractedFiles.sort()).toEqual(
      expect.arrayContaining([expect.stringMatching(/(^|\/)dummy$/), expect.stringMatching(/(^|\/)dummy2$/)]),
    );
    expect(extractedFiles).toHaveLength(3);
  });
});

describe('POST /api/torrents/move', () => {
  const destDirectory = path.join(tempDirectory, 'moved');

  it('Moves torrent', async () => {
    // moving a single-file torrent must not touch unrelated directories inside its base directory
    const unrelatedDirectory = path.join(tempDirectory, 'single', 'unrelated-empty');
    fs.mkdirSync(unrelatedDirectory, {recursive: true});

    const moveTorrentsOptions: MoveTorrentsOptions = {
      hashes: [createdTorrentHash],
      destination: destDirectory,
      moveFiles: true,
      isBasePath: true,
      isCheckHash: true,
    };

    await request
      .post('/api/torrents/move')
      .send(moveTorrentsOptions)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    // Wait a while
    await new Promise((r) => setTimeout(r, 1000 * 2));

    expect(fs.existsSync(path.join(destDirectory, 'dummy'))).toBe(true);
    expect(fs.existsSync(unrelatedDirectory)).toBe(true);
  });

  it('GET /api/torrents to verify torrent is moved', async () => {
    const res = await request
      .get('/api/torrents')
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    expect(res.body.torrents == null).toBe(false);
    const torrentList: TorrentList = res.body.torrents;
    const torrent = torrentList[createdTorrentHash];

    expect(torrent).not.toBe(null);
    expect(torrent.directory.startsWith(destDirectory)).toBe(true);
    expect(torrent.percentComplete).toBe(100);
  });
});
