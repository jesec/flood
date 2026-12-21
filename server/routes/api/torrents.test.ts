import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import stream from 'node:stream';

import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import fastify, {LogController} from 'fastify';
import type {Response as SuperAgentResponse} from 'superagent';
import supertest from 'supertest';
import tar from 'tar-fs';
import {beforeAll, describe, expect, it} from 'vitest';

import {buildPaths as paths} from '../../../shared/config/buildPaths';
import type {TorrentStatus} from '../../../shared/constants/torrentStatusMap';
import type {AddTorrentByFileOptions, AddTorrentByURLOptions} from '../../../shared/schema/api/torrents';
import type {MoveTorrentsOptions, SetTorrentsTrackersOptions} from '../../../shared/types/api/torrents';
import {type TorrentList, TorrentPriority} from '../../../shared/types/Torrent';
import {type TorrentContent, TorrentContentPriority} from '../../../shared/types/TorrentContent';
import type {TorrentTracker} from '../../../shared/types/TorrentTracker';
import {TorrentTrackerStatus, TorrentTrackerType} from '../../../shared/types/TorrentTracker';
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
const activityStreamEvents: Array<{event: string; data: string}> = [];
let currentEvent = '';

rl.on('line', (input) => {
  const eventMatch = /^event:\s*(.+)$/.exec(input);
  if (eventMatch?.[1] != null) {
    currentEvent = eventMatch[1].trim();
    return;
  }

  const dataMatch = /^data:\s*(.*)$/.exec(input);
  if (dataMatch?.[1] != null && currentEvent !== '') {
    activityStreamEvents.push({event: currentEvent, data: dataMatch[1]});
    currentEvent = '';
  }
});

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

const parseBinaryResponse = (response: SuperAgentResponse, callback: (error: Error | null, body: Buffer) => void) => {
  const chunks: Array<Buffer> = [];
  response.on('data', (chunk: Buffer) => chunks.push(chunk));
  response.on('end', () => callback(null, Buffer.concat(chunks)));
};

const extractTarArchive = async (archive: Buffer, directory: string): Promise<Array<string>> => {
  fs.rmSync(directory, {recursive: true, force: true});
  fs.mkdirSync(directory, {recursive: true});

  await new Promise<void>((resolve, reject) => {
    stream.Readable.from(archive).pipe(tar.extract(directory)).on('finish', resolve).on('error', reject);
  });

  const files: Array<string> = [];
  const collectFiles = (currentDirectory: string) => {
    for (const entry of fs.readdirSync(currentDirectory, {withFileTypes: true})) {
      const entryPath = path.join(currentDirectory, entry.name);
      if (entry.isDirectory()) {
        collectFiles(entryPath);
      } else {
        files.push(path.relative(directory, entryPath));
      }
    }
  };
  collectFiles(directory);

  return files;
};

const getTorrentList = async (): Promise<TorrentList> => {
  const res = await request
    .get('/api/torrents')
    .set('Cookie', [authToken])
    .set('Accept', 'application/json')
    .expect(200);
  return res.body.torrents;
};

describe('POST /api/torrents/add-urls', () => {
  const addTorrentByURLOptions: AddTorrentByURLOptions = {
    urls: torrentURLs,
    cookies: torrentCookies,
    destination: tempDirectory,
    tags: ['testURLs'],
    category: 'testURLsCategory',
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

    expect(res.body).toMatchObject({code: 'EACCES', message: expect.stringContaining('--allowedpath')});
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
        expect(torrent.category).toBe(addTorrentByURLOptions.category);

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
    category: 'testAddFilesCategory',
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

    expect(res.body).toMatchObject({code: 'EACCES', message: expect.stringContaining('--allowedpath')});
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
        expect(torrent.category).toBe(addTorrentByFileOptions.category);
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
    const getAddedTorrents = async () => {
      const res = await request
        .get('/api/torrents')
        .send()
        .set('Cookie', [authToken])
        .set('Accept', 'application/json')
        .expect(200)
        .expect('Content-Type', /json/);

      expect(res.body.torrents == null).toBe(false);
      const torrentList: TorrentList = res.body.torrents;

      return Object.values(torrentList).filter((torrent) =>
        createdTorrentTags.every((tag) => torrent.tags.includes(tag)),
      );
    };

    let addedTorrents = await getAddedTorrents();

    if (config.configUser?.client === 'Transmission') {
      // Transmission can't skip verification, so wait for the hash check to complete
      for (let attempt = 0; attempt < 20; attempt += 1) {
        if (addedTorrents.every((torrent) => torrent.percentComplete === 100)) {
          break;
        }
        await new Promise((r) => setTimeout(r, 500));
        addedTorrents = await getAddedTorrents();
      }
    }

    expect(addedTorrents).toHaveLength(2);

    await Promise.all(
      addedTorrents.map(async (torrent) => {
        createdTorrentHash = torrent.hash;
        createdTorrentHashes.push(torrent.hash);
        expect(torrent.isPrivate).toBe(false);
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

    const tracker = trackers.find((candidate) => candidate.url === testTrackers[0]);
    expect(tracker).toMatchObject({
      type: TorrentTrackerType.HTTP,
      tier: 0,
      status: TorrentTrackerStatus.WORKING,
      seeds: 100,
      leechers: 10,
      downloads: 1000,
      message: 'Tracker 0 is working',
    });
  });
});

describe('PATCH /api/torrents/{hash}/trackers', () => {
  const getTrackers = async (): Promise<Array<TorrentTracker>> => {
    const res = await request
      .get(`/api/torrents/${torrentHash}/trackers`)
      .send()
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200)
      .expect('Content-Type', /json/);

    return res.body;
  };

  const setTrackerEnabled = (indices: number[], isEnabled: boolean) =>
    request
      .patch(`/api/torrents/${torrentHash}/trackers`)
      .send({indices, isEnabled})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json');

  it('Disables and enables a tracker', async () => {
    const index = (await getTrackers()).findIndex((tracker) => tracker.url === testTrackers[0]);
    expect(index).toBeGreaterThanOrEqual(0);

    await setTrackerEnabled([index], false).expect(200).expect('Content-Type', /json/);
    expect((await getTrackers())[index]).toMatchObject({url: testTrackers[0], isEnabled: false});

    await setTrackerEnabled([index], true).expect(200).expect('Content-Type', /json/);
    expect((await getTrackers())[index]).toMatchObject({url: testTrackers[0], isEnabled: true});
  });

  it('Rejects invalid indices', async () => {
    await setTrackerEnabled([], true).expect(400);
    await setTrackerEnabled([-1], true).expect(400);
  });
});

describe('GET /api/torrents/{hash}/contents', () => {
  let createdTorrentList: TorrentList;
  const createdContents: Record<string, Array<TorrentContent>> = {};

  beforeAll(async () => {
    createdTorrentList = await getTorrentList();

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
      createdContents[hash] = contents;

      for (const content of contents) {
        const filePath = path.join(createdTorrentList[hash].directory, content.path);
        fs.mkdirSync(path.dirname(filePath), {recursive: true});
        fs.writeFileSync(filePath, 'test');
      }
    }
  });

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
    const res = await request
      .get(`/api/torrents/${createdTorrentHashes.join(',')}/contents/all/data`)
      .set('Cookie', [authToken])
      .buffer(true)
      .parse(parseBinaryResponse)
      .expect(200);

    expect(res.headers['content-disposition']).toMatch(/\.tar/);
    expect(Buffer.isBuffer(res.body)).toBe(true);

    const extractedFiles = await extractTarArchive(res.body as Buffer, path.join(tempDirectory, 'extracted-contents'));

    expect(extractedFiles.sort()).toEqual(
      expect.arrayContaining([expect.stringMatching(/(^|\/)dummy$/), expect.stringMatching(/(^|\/)dummy2$/)]),
    );
    expect(extractedFiles).toHaveLength(3);
  });

  it('Downloads the contents of a single multi-file torrent as an archive', async () => {
    const multiFileHash = createdTorrentHashes.find((hash) => createdContents[hash].length > 1) as string;
    const res = await request
      .get(`/api/torrents/${multiFileHash}/contents/all/data`)
      .set('Cookie', [authToken])
      .buffer(true)
      .parse(parseBinaryResponse)
      .expect(200);

    expect(res.headers['content-disposition']).toMatch(/\.tar/);

    const extractedFiles = await extractTarArchive(res.body as Buffer, path.join(tempDirectory, 'extracted-single'));
    expect(extractedFiles).toHaveLength(createdContents[multiFileHash].length);
  });

  it('Gets a content token and downloads contents with it', async () => {
    const hash = createdTorrentHashes[0];
    const tokenResponse = await request
      .get(`/api/torrents/${hash}/contents/all/token`)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    expect(tokenResponse.text).toBeTruthy();

    const res = await request
      .get(`/api/torrents/${hash}/contents/all/data?token=${encodeURIComponent(tokenResponse.text)}`)
      .buffer(true)
      .parse(parseBinaryResponse)
      .expect(200);

    expect(Buffer.isBuffer(res.body)).toBe(true);
  });

  it('Sets contents priority', async () => {
    const hash = createdTorrentHashes[0];
    const index = createdContents[hash][0].index;

    await request
      .patch(`/api/torrents/${hash}/contents`)
      .send({indices: [index], priority: TorrentContentPriority.HIGH})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    const res = await request
      .get(`/api/torrents/${hash}/contents`)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    const contents: Array<TorrentContent> = res.body;
    expect(contents.find((content) => content.index === index)?.priority).toBe(TorrentContentPriority.HIGH);
  });
});

describe('torrent actions', () => {
  it('Stops and starts torrents', async () => {
    await request
      .post('/api/torrents/stop')
      .send({hashes: createdTorrentHashes})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    let torrentList = await getTorrentList();
    for (const hash of createdTorrentHashes) {
      expect(torrentList[hash].status).toContain('stopped');
    }

    await request
      .post('/api/torrents/start')
      .send({hashes: createdTorrentHashes})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    torrentList = await getTorrentList();
    for (const hash of createdTorrentHashes) {
      expect(torrentList[hash].status).not.toContain('stopped');
    }
  });

  it('Checks and reannounces torrents', async () => {
    await request
      .post('/api/torrents/check-hash')
      .send({hashes: createdTorrentHashes})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    await request
      .post('/api/torrents/reannounce')
      .send({hashes: createdTorrentHashes})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);
  });

  it('Sets initial seeding mode', async () => {
    await request
      .patch('/api/torrents/initial-seeding')
      .send({hashes: createdTorrentHashes, isInitialSeeding: true})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    const torrentList = await getTorrentList();
    for (const hash of createdTorrentHashes) {
      expect(torrentList[hash].isInitialSeeding).toBe(true);
    }
  });

  it('Sets torrent priority', async () => {
    await request
      .patch('/api/torrents/priority')
      .send({hashes: createdTorrentHashes, priority: TorrentPriority.HIGH})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    const torrentList = await getTorrentList();
    for (const hash of createdTorrentHashes) {
      expect(torrentList[hash].priority).toBe(TorrentPriority.HIGH);
    }
  });

  it('Sets sequential mode', async () => {
    await request
      .patch('/api/torrents/sequential')
      .send({hashes: createdTorrentHashes, isSequential: true})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    const torrentList = await getTorrentList();
    for (const hash of createdTorrentHashes) {
      expect(torrentList[hash].isSequential).toBe(true);
    }
  });

  it('Sets tags', async () => {
    await request
      .patch('/api/torrents/tags')
      .send({hashes: createdTorrentHashes, tags: ['tag1', 'tag2']})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    const torrentList = await getTorrentList();
    for (const hash of createdTorrentHashes) {
      expect(torrentList[hash].tags).toEqual(['tag1', 'tag2']);
    }
  });

  it('Sets category', async () => {
    await request
      .patch('/api/torrents/category')
      .send({hashes: createdTorrentHashes, category: 'movies/anime'})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    const torrentList = await getTorrentList();
    for (const hash of createdTorrentHashes) {
      expect(torrentList[hash].category).toBe('movies/anime');
    }
  });

  it('Clears category', async () => {
    await request
      .patch('/api/torrents/category')
      .send({hashes: createdTorrentHashes, category: ''})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    const torrentList = await getTorrentList();
    for (const hash of createdTorrentHashes) {
      expect(torrentList[hash].category).toBe('');
    }
  });

  it('Rejects category updates without a category field', async () => {
    await request
      .patch('/api/torrents/category')
      .send({hashes: createdTorrentHashes})
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(400);
  });
});

describe('GET /api/torrents/{hashes}/metainfo', () => {
  it('Downloads a single torrent file', async () => {
    const res = await request
      .get(`/api/torrents/${createdTorrentHashes[0]}/metainfo`)
      .set('Cookie', [authToken])
      .buffer(true)
      .parse(parseBinaryResponse)
      .expect(200);

    expect(res.headers['content-disposition']).toMatch(/\.torrent/);
    expect((res.body as Buffer).length).toBeGreaterThan(0);
  });

  it('Downloads multiple torrent files as an archive', async () => {
    const res = await request
      .get(`/api/torrents/${createdTorrentHashes.join(',')}/metainfo`)
      .set('Cookie', [authToken])
      .buffer(true)
      .parse(parseBinaryResponse)
      .expect(200);

    expect(res.headers['content-disposition']).toMatch(/\.tar/);
    const files = await extractTarArchive(res.body as Buffer, path.join(tempDirectory, 'extracted-metainfo'));
    expect(files).toHaveLength(createdTorrentHashes.length);
    expect(files.every((fileName) => fileName.endsWith('.torrent'))).toBe(true);
  });
});

describe('GET /api/torrents/{hash}/details', () => {
  it('Gets torrent details, peers, and trackers', async () => {
    const detailsRes = await request
      .get(`/api/torrents/${createdTorrentHash}/details`)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);

    expect(Array.isArray(detailsRes.body.contents)).toBe(true);
    expect(Array.isArray(detailsRes.body.peers)).toBe(true);
    expect(Array.isArray(detailsRes.body.trackers)).toBe(true);

    const peersRes = await request
      .get(`/api/torrents/${createdTorrentHash}/peers`)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);
    expect(Array.isArray(peersRes.body)).toBe(true);

    const trackersRes = await request
      .get(`/api/torrents/${createdTorrentHash}/trackers`)
      .set('Cookie', [authToken])
      .set('Accept', 'application/json')
      .expect(200);
    expect(Array.isArray(trackersRes.body)).toBe(true);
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

describe('activity stream initial snapshot', () => {
  it('includes the category list in the capabilities event before the torrent list', () => {
    const capabilitiesIndex = activityStreamEvents.findIndex((event) => event.event === 'CLIENT_CAPABILITIES_UPDATE');
    const torrentListIndex = activityStreamEvents.findIndex((event) => event.event === 'TORRENT_LIST_FULL_UPDATE');
    const capabilitiesEvent = activityStreamEvents[capabilitiesIndex];

    expect(capabilitiesIndex).toBeGreaterThanOrEqual(0);
    expect(torrentListIndex).toBeGreaterThan(capabilitiesIndex);
    expect(JSON.parse(capabilitiesEvent.data)).toMatchObject({categories: expect.any(Array)});
    expect(activityStreamEvents.some((event) => event.event === 'CLIENT_CATEGORIES_UPDATE')).toBe(false);
  });
});
