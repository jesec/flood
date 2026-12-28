import type {UserInDatabase} from '@shared/schema/Auth';
import type {QBittorrentConnectionSettings} from '@shared/schema/ClientConnectionSettings';
import axios from 'axios';
import {afterAll, afterEach, beforeAll, describe, expect, it, vi} from 'vitest';

import config from '../../../config';
import QBittorrentClientGatewayService from './clientGatewayService';
import type ClientRequestManager from './clientRequestManager';

const createGateway = () => {
  const requestManager = {
    getTorrentCategories: vi.fn(),
    torrentsCreateCategory: vi.fn(),
    torrentsSetCategory: vi.fn(),
  };
  const gateway = new QBittorrentClientGatewayService(
    {} as UserInDatabase,
    requestManager as unknown as ClientRequestManager,
  );
  return {gateway, requestManager};
};

const category = (name: string) => ({name, savePath: ''});

describe('qBittorrent categories', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sets an existing category without recreating it', async () => {
    const {gateway, requestManager} = createGateway();
    requestManager.getTorrentCategories.mockResolvedValue({movies: category('movies')});
    requestManager.torrentsSetCategory.mockResolvedValue(undefined);

    await gateway.setTorrentsCategory({hashes: ['ABC'], category: 'movies'});

    expect(requestManager.getTorrentCategories).toHaveBeenCalledTimes(1);
    expect(requestManager.torrentsCreateCategory).not.toHaveBeenCalled();
    expect(requestManager.torrentsSetCategory).toHaveBeenCalledWith(['ABC'], 'movies');
  });

  it('creates a missing category before assigning it', async () => {
    const {gateway, requestManager} = createGateway();
    const calls: string[] = [];
    requestManager.getTorrentCategories.mockResolvedValue({});
    requestManager.torrentsCreateCategory.mockImplementation(async () => {
      calls.push('create');
    });
    requestManager.torrentsSetCategory.mockImplementation(async () => {
      calls.push('set');
    });

    await gateway.setTorrentsCategory({hashes: ['ABC'], category: 'tv'});

    expect(requestManager.torrentsCreateCategory).toHaveBeenCalledWith('tv');
    expect(requestManager.torrentsSetCategory).toHaveBeenCalledWith(['ABC'], 'tv');
    expect(calls).toEqual(['create', 'set']);
  });

  it('clears a category without listing or creating categories', async () => {
    const {gateway, requestManager} = createGateway();
    requestManager.torrentsSetCategory.mockResolvedValue(undefined);

    await gateway.setTorrentsCategory({hashes: ['ABC'], category: ''});

    expect(requestManager.getTorrentCategories).not.toHaveBeenCalled();
    expect(requestManager.torrentsCreateCategory).not.toHaveBeenCalled();
    expect(requestManager.torrentsSetCategory).toHaveBeenCalledWith(['ABC'], '');
  });

  it('propagates category creation errors', async () => {
    const {gateway, requestManager} = createGateway();
    requestManager.getTorrentCategories.mockResolvedValue({});
    requestManager.torrentsCreateCategory.mockRejectedValue(new Error('Incorrect category name'));

    await expect(gateway.setTorrentsCategory({hashes: ['ABC'], category: 'bad//name'})).rejects.toThrow(
      'Incorrect category name',
    );
    expect(requestManager.torrentsSetCategory).not.toHaveBeenCalled();
    gateway.destroyTimer();
  });

  it('returns every category name including empty categories', async () => {
    const {gateway, requestManager} = createGateway();
    requestManager.getTorrentCategories.mockResolvedValue({
      movies: category('movies'),
      tv: category('tv'),
    });

    await expect(gateway.getCategories()).resolves.toEqual(['movies', 'tv']);
  });
});

// Uses the qBittorrent daemon started by qbittorrent.setup.js
describe('qBittorrent daemon', () => {
  const NORMAL = {throttleGlobalDownSpeed: 1024000, throttleGlobalUpSpeed: 512000};
  const ALTERNATIVE = {throttleGlobalDownSpeed: 102400, throttleGlobalUpSpeed: 51200};

  const {url} = config.configUser as QBittorrentConnectionSettings;
  const gateway = QBittorrentClientGatewayService.create({client: config.configUser} as UserInDatabase);
  const toggleAlternativeLimits = () => axios.post(`${url}/api/v2/transfer/toggleSpeedLimitsMode`);

  beforeAll(async () => {
    await vi.waitFor(() => axios.get(`${url}/api/v2/app/version`), {timeout: 20000, interval: 250});
    await gateway.setClientSettings(NORMAL);
  }, 30000);

  afterAll(() => {
    gateway.destroyTimer();
  });

  it('lists unused tags and reflects changes in the client', async () => {
    const tags = new URLSearchParams({tags: 'unused'});
    await axios.post(`${url}/api/v2/torrents/createTags`, tags);
    await expect(gateway.getTags()).resolves.toContain('unused');
    await axios.post(`${url}/api/v2/torrents/deleteTags`, tags);
    await expect(gateway.getTags()).resolves.not.toContain('unused');
  });

  it('shows and changes the limits in effect', async () => {
    await expect(gateway.getClientSettings()).resolves.toMatchObject(NORMAL);

    await toggleAlternativeLimits();
    await gateway.setClientSettings(ALTERNATIVE);
    await expect(gateway.getClientSettings()).resolves.toMatchObject(ALTERNATIVE);

    // Other settings do not change the limits, and one limit can change alone
    await gateway.setClientSettings({dht: true});
    await gateway.setClientSettings({throttleGlobalUpSpeed: 0});
    await expect(gateway.getClientSettings()).resolves.toMatchObject({...ALTERNATIVE, throttleGlobalUpSpeed: 0});

    await toggleAlternativeLimits();
    await expect(gateway.getClientSettings()).resolves.toMatchObject(NORMAL);
  });
});

// Two torrents that cannot download anything, for a client that only allows one active download
const queueTestTorrents = ['a', 'b'].map((name) =>
  Buffer.from(`d4:infod6:lengthi16384e4:name1:${name}12:piece lengthi16384e6:pieces20:${name.repeat(20)}ee`).toString(
    'base64',
  ),
);

// Uses the qBittorrent daemon started by qbittorrent.setup.js
describe('qBittorrent queue', () => {
  const {url} = config.configUser as QBittorrentConnectionSettings;
  const gateway = QBittorrentClientGatewayService.create({client: config.configUser} as UserInDatabase);
  const getStates = async (): Promise<Array<string>> =>
    (await axios.get<Array<{state: string}>>(`${url}/api/v2/torrents/info`)).data.map(({state}) => state).sort();

  beforeAll(async () => {
    await vi.waitFor(() => axios.get(`${url}/api/v2/app/version`), {timeout: 20000, interval: 250});
    // The name of the start request depends on the version of qBittorrent
    await gateway.testGateway();
    const preferences = {queueing_enabled: true, max_active_downloads: 1, dont_count_slow_torrents: false};
    await axios.post(`${url}/api/v2/app/setPreferences`, `json=${JSON.stringify(preferences)}`);
  }, 30000);

  afterAll(() => {
    gateway.destroyTimer();
  });

  it('respects the queue, unless the start is forced', async () => {
    const hashes = await gateway.addTorrentsByFile({
      files: queueTestTorrents,
      destination: config.tempPath,
      tags: [],
      category: '',
      isBasePath: false,
      isCompleted: false,
      isSequential: false,
      isInitialSeeding: false,
      start: false,
    });
    await vi.waitFor(async () => expect(await getStates()).toHaveLength(2), {timeout: 10000, interval: 250});

    await gateway.startTorrents({hashes});
    await vi.waitFor(async () => expect(await getStates()).toEqual(['queuedDL', 'stalledDL']), {
      timeout: 10000,
      interval: 250,
    });

    await gateway.startTorrents({hashes, isForced: true});
    await vi.waitFor(async () => expect(await getStates()).toEqual(['forcedDL', 'forcedDL']), {
      timeout: 10000,
      interval: 250,
    });
  }, 40000);
});
