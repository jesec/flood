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
