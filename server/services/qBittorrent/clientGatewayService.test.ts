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
