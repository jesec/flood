import type {UserInDatabase} from '@shared/schema/Auth';
import {afterEach, describe, expect, it, vi} from 'vitest';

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

describe('qBittorrent speed limits', () => {
  const createSpeedGateway = () => {
    const requestManager = {
      getAppPreferences: vi.fn().mockResolvedValue({save_path: '/downloads', dl_limit: 1024000, up_limit: 512000}),
      getTransferInfo: vi.fn().mockResolvedValue({dl_rate_limit: 102400, up_rate_limit: 51200}),
      setAppPreferences: vi.fn().mockResolvedValue(undefined),
      setDownloadLimit: vi.fn().mockResolvedValue(undefined),
      setUploadLimit: vi.fn().mockResolvedValue(undefined),
    };
    const gateway = new QBittorrentClientGatewayService(
      {} as UserInDatabase,
      requestManager as unknown as ClientRequestManager,
    );
    return {gateway, requestManager};
  };

  it('returns the limits in effect, not the normal limits', async () => {
    const {gateway} = createSpeedGateway();

    await expect(gateway.getClientSettings()).resolves.toMatchObject({
      throttleGlobalDownSpeed: 102400,
      throttleGlobalUpSpeed: 51200,
    });
  });

  it('changes only the given limit, including to unlimited', async () => {
    const {gateway, requestManager} = createSpeedGateway();

    await gateway.setClientSettings({throttleGlobalDownSpeed: 0});

    expect(requestManager.setDownloadLimit).toHaveBeenCalledWith(0);
    expect(requestManager.setUploadLimit).not.toHaveBeenCalled();
    expect(requestManager.setAppPreferences.mock.calls[0][0]).not.toHaveProperty('dl_limit');
  });

  it('does not change the limits when saving other settings', async () => {
    const {gateway, requestManager} = createSpeedGateway();

    await gateway.setClientSettings({dht: true});

    expect(requestManager.setAppPreferences).toHaveBeenCalledWith(expect.objectContaining({dht: true}));
    expect(requestManager.setDownloadLimit).not.toHaveBeenCalled();
    expect(requestManager.setUploadLimit).not.toHaveBeenCalled();
  });
});
