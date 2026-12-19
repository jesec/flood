import type {UserInDatabase} from '@shared/schema/Auth';
import {afterEach, describe, expect, it, vi} from 'vitest';

import QBittorrentClientGatewayService from './clientGatewayService';
import type ClientRequestManager from './clientRequestManager';
import type {QBittorrentTorrentInfo, QBittorrentTorrentState} from './types/QBittorrentTorrentsMethods';

const createGateway = () => {
  const requestManager = {
    getTorrentCategories: vi.fn(),
    getTorrentInfos: vi.fn(),
    getTorrentProperties: vi.fn(),
    getTorrentTrackers: vi.fn(),
    torrentsCreateCategory: vi.fn(),
    torrentsSetCategory: vi.fn(),
  };
  const gateway = new QBittorrentClientGatewayService(
    {} as UserInDatabase,
    requestManager as unknown as ClientRequestManager,
  );
  return {gateway, requestManager};
};

const createTorrentInfo = (overrides: Partial<QBittorrentTorrentInfo> = {}): QBittorrentTorrentInfo =>
  ({
    added_on: 1_700_000_000,
    category: '',
    completed: 1_000,
    completion_on: 1_700_000_100,
    dlspeed: 0,
    downloaded: 1_000,
    eta: 3_600,
    hash: 'abc123',
    last_activity: 1_700_000_200,
    name: 'Test Torrent',
    num_complete: 10,
    num_incomplete: 2,
    num_leechs: 1,
    num_seeds: 3,
    progress: 1,
    ratio: 1.5,
    save_path: '/downloads',
    seq_dl: false,
    size: 1_000,
    state: 'uploading' as QBittorrentTorrentState,
    super_seeding: false,
    tags: '',
    total_size: 1_000,
    uploaded: 1_500,
    upspeed: 500_000,
    ...overrides,
  }) as QBittorrentTorrentInfo;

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

describe('qBittorrent fetchTorrentList ETA handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const fetchSingle = async (overrides: Partial<QBittorrentTorrentInfo>) => {
    const {gateway, requestManager} = createGateway();
    requestManager.getTorrentInfos.mockResolvedValue([createTorrentInfo(overrides)]);
    requestManager.getTorrentProperties.mockResolvedValue({comment: '', creation_date: 0});
    requestManager.getTorrentTrackers.mockResolvedValue([]);

    try {
      const summary = await gateway.fetchTorrentList();
      return summary.torrents.ABC123;
    } finally {
      gateway.destroyTimer();
    }
  };

  it('preserves seeding ETA for actively seeding (uploading) torrents with zero download speed', async () => {
    const torrent = await fetchSingle({state: 'uploading', dlspeed: 0, upspeed: 500_000, eta: 3_600});
    expect(torrent.eta).toBe(3_600);
  });

  it.each<QBittorrentTorrentState>(['stalledUP', 'forcedUP', 'queuedUP'])(
    'preserves valid seeding ETA for %s state',
    async (state) => {
      const torrent = await fetchSingle({state, dlspeed: 0, upspeed: 0, eta: 7_200});
      expect(torrent.eta).toBe(7_200);
    },
  );

  it('maps qBittorrent infinite ETA sentinel (8640000) to -1 while uploading', async () => {
    const torrent = await fetchSingle({state: 'uploading', dlspeed: 0, upspeed: 500_000, eta: 8_640_000});
    expect(torrent.eta).toBe(-1);
  });

  it.each<QBittorrentTorrentState>(['stalledDL', 'pausedUP', 'stoppedUP'])(
    'hides stale ETA when dlspeed is 0 in non-seeding %s state',
    async (state) => {
      const torrent = await fetchSingle({state, dlspeed: 0, upspeed: 0, eta: 120});
      expect(torrent.eta).toBe(-1);
    },
  );

  it('preserves download ETA when actively downloading', async () => {
    const torrent = await fetchSingle({state: 'downloading', dlspeed: 1_024, upspeed: 0, eta: 600});
    expect(torrent.eta).toBe(600);
  });
});
