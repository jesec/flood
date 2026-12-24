import fs from 'node:fs';
import path from 'node:path';

import bencode from 'bencode';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import type {UserInDatabase} from '../../../shared/schema/Auth';
import {getTempPath} from '../../models/TemporaryStorage';
import DelugeClientGatewayService from './clientGatewayService';
import type ClientRequestManager from './clientRequestManager';

const destination = getTempPath('deluge-completed-test');

const createTorrent = (name: string) =>
  Buffer.from(
    bencode.encode({
      info: {
        name,
        'piece length': 16384,
        pieces: Buffer.alloc(20),
        files: ['a.bin', 'b.bin'].map((file) => ({length: 4, path: [file]})),
      },
    }),
  ).toString('base64');

const addTorrents = async (files: [string, ...string[]], isCompleted: boolean) => {
  const coreAddTorrentFile = vi.fn(async (_filename: string, file: string, _options: {seed_mode?: boolean}) =>
    files.indexOf(file).toString(),
  );
  const coreForceRecheck = vi.fn().mockResolvedValue(undefined);
  const service = new DelugeClientGatewayService(
    {_id: 'test'} as UserInDatabase,
    {coreAddTorrentFile, coreForceRecheck} as unknown as ClientRequestManager,
  );

  await service.addTorrentsByFile({
    files,
    destination,
    tags: [],
    category: '',
    isBasePath: false,
    isCompleted,
    isSequential: false,
    isInitialSeeding: false,
    start: true,
  });

  return {
    seedModes: coreAddTorrentFile.mock.calls.map(([, , options]) => options.seed_mode),
    checked: coreForceRecheck.mock.calls.flatMap(([hashes]) => hashes),
  };
};

beforeAll(() => {
  fs.mkdirSync(path.join(destination, 'complete'), {recursive: true});
  fs.mkdirSync(path.join(destination, 'missing'), {recursive: true});
  fs.mkdirSync(path.join(destination, 'truncated'), {recursive: true});
  fs.writeFileSync(path.join(destination, 'complete', 'a.bin'), 'test');
  fs.writeFileSync(path.join(destination, 'complete', 'b.bin'), 'test');
  fs.writeFileSync(path.join(destination, 'missing', 'a.bin'), 'test');
  fs.writeFileSync(path.join(destination, 'truncated', 'a.bin'), 'test');
  fs.writeFileSync(path.join(destination, 'truncated', 'b.bin'), 't');
});

afterAll(() => {
  fs.rmSync(destination, {recursive: true, force: true});
});

describe('addTorrentsByFile', () => {
  it('uses the seed mode only for completed torrents with all their files, and checks the others', async () => {
    const files: [string, ...string[]] = [
      createTorrent('missing'),
      createTorrent('complete'),
      createTorrent('truncated'),
      Buffer.from('invalid').toString('base64'),
    ];

    await expect(addTorrents(files, true)).resolves.toEqual({
      seedModes: [false, true, false, false],
      checked: ['0', '2', '3'],
    });
  });

  it('does not use the seed mode or force a check when the torrent is not completed', async () => {
    await expect(addTorrents([createTorrent('complete')], false)).resolves.toEqual({seedModes: [false], checked: []});
  });
});

describe('Deluge labels as categories', () => {
  const createGateway = () => {
    const manager = {
      coreGetEnabledPlugins: vi.fn().mockResolvedValue(['Label']),
      daemonGetMethodList: vi.fn().mockResolvedValue(['label.get_labels', 'label.set_torrent']),
      labelGetLabels: vi.fn().mockResolvedValue(['movies', 'unused']),
      labelSetTorrent: vi.fn().mockResolvedValue(undefined),
      coreGetTorrentsStatus: vi.fn().mockResolvedValue({abc: {label: 'movies'}, def: {}}),
      coreAddTorrentFile: vi.fn().mockResolvedValue('abc'),
      coreAddTorrentMagnet: vi.fn().mockResolvedValue('def'),
    };
    const gateway = new DelugeClientGatewayService({} as UserInDatabase, manager as unknown as ClientRequestManager);
    return {gateway, manager};
  };

  const options = {
    destination,
    tags: [],
    category: 'movies',
    isBasePath: false,
    isCompleted: false,
    isInitialSeeding: false,
    isSequential: false,
    start: false,
  };

  it('exposes all configured labels and maps torrent labels to categories only', async () => {
    const {gateway, manager} = createGateway();
    const [capabilities, categories] = await Promise.all([gateway.getCapabilities(), gateway.getCategories()]);
    expect(capabilities).toMatchObject({categories: true, tags: false});
    expect(categories).toEqual(['movies', 'unused']);
    expect(manager.coreGetEnabledPlugins).toHaveBeenCalledTimes(1);
    const {torrents} = await gateway.fetchTorrentList();
    expect(manager.coreGetTorrentsStatus).toHaveBeenCalledWith(expect.arrayContaining(['label']));
    expect(torrents.ABC).toMatchObject({category: 'movies', tags: []});
    expect(torrents.DEF).toMatchObject({category: '', tags: []});
  });

  it('ignores stale RPC methods when the Label plugin is disabled', async () => {
    const {gateway, manager} = createGateway();
    expect((await gateway.getCapabilities()).categories).toBe(true);
    manager.coreGetEnabledPlugins.mockResolvedValue([]);
    expect((await gateway.getCapabilities()).categories).toBe(false);
    await expect(gateway.getCategories()).resolves.toEqual([]);
    expect(manager.labelGetLabels).not.toHaveBeenCalled();
    await expect(gateway.setTorrentsCategory({hashes: ['ABC'], category: ''})).rejects.toThrow();
    expect(manager.labelSetTorrent).not.toHaveBeenCalled();
  });

  it.each(['coreGetEnabledPlugins', 'daemonGetMethodList'] as const)(
    'keeps the standard Deluge capabilities when %s fails on the initial activity stream',
    async (method) => {
      const {gateway, manager} = createGateway();
      const error = new Error('Connection lost');
      manager[method].mockRejectedValueOnce(error);

      const [capabilities] = await Promise.all([
        gateway.getCapabilities(),
        expect(gateway.getCategories()).rejects.toBe(error),
      ]);
      expect(capabilities).toMatchObject({add: {url: true, magnet: true}, sequential: true});
      expect(capabilities).not.toHaveProperty('categories');
      expect(manager[method]).toHaveBeenCalledTimes(1);
      expect(gateway.errorCount).toBe(1);

      expect((await gateway.getCapabilities()).categories).toBe(true);
      expect(gateway.errorCount).toBe(0);
    },
  );

  it.each(['coreGetEnabledPlugins', 'daemonGetMethodList', 'labelGetLabels', 'labelSetTorrent'] as const)(
    'reports a connection failure from %s and recovers on the next request',
    async (method) => {
      const {gateway, manager} = createGateway();
      const onConnectionChange = vi.fn();
      gateway.on('CLIENT_CONNECTION_STATE_CHANGE', onConnectionChange);
      const error = new Error('Connection lost');
      manager[method].mockRejectedValueOnce(error);

      const setLabel = () => gateway.setTorrentsCategory({hashes: ['ABC'], category: 'movies'});
      await expect(setLabel()).rejects.toBe(error);
      expect(gateway.errorCount).toBe(1);
      expect(gateway.retryTimer).toBeTruthy();
      expect(onConnectionChange).toHaveBeenCalledWith(false);

      await setLabel();
      expect(gateway.errorCount).toBe(0);
      expect(gateway.retryTimer).toBeNull();
      expect(onConnectionChange.mock.calls).toEqual([[false], [true]]);
    },
  );

  it('sets or clears a single label for every selected torrent', async () => {
    const {gateway, manager} = createGateway();
    await gateway.setTorrentsCategory({hashes: ['ABC', 'DEF'], category: 'unused'});
    await gateway.setTorrentsCategory({hashes: ['ABC'], category: ''});
    expect(manager.labelGetLabels).toHaveBeenCalledTimes(1);
    expect(manager.labelSetTorrent.mock.calls).toEqual([
      ['ABC', 'unused'],
      ['DEF', 'unused'],
      ['ABC', ''],
    ]);
  });

  it('rejects a removed label before changing or adding any torrent', async () => {
    const {gateway, manager} = createGateway();
    await gateway.getCategories();
    manager.labelGetLabels.mockResolvedValue(['unused']);
    await expect(gateway.setTorrentsCategory({hashes: ['ABC'], category: 'movies'})).rejects.toMatchObject({
      statusCode: 400,
    });
    await expect(gateway.addTorrentsByFile({...options, files: ['file']})).rejects.toThrow('does not exist');
    await expect(
      gateway.addTorrentsByURL({...options, urls: ['magnet:?xt=urn:btih:abc'], cookies: {}}),
    ).rejects.toThrow('does not exist');
    expect(manager.coreAddTorrentFile).not.toHaveBeenCalled();
    expect(manager.coreAddTorrentMagnet).not.toHaveBeenCalled();
    expect(manager.labelSetTorrent).not.toHaveBeenCalled();
  });

  it('labels both magnets and torrent files added together', async () => {
    const {gateway, manager} = createGateway();
    const file = path.join(destination, 'test.torrent');
    fs.writeFileSync(file, createTorrent('test'), 'base64');
    await gateway.addTorrentsByURL({...options, urls: ['magnet:?xt=urn:btih:def', file], cookies: {}});
    expect(manager.labelGetLabels).toHaveBeenCalledTimes(1);
    expect(manager.labelSetTorrent.mock.calls).toEqual([
      ['def', 'movies'],
      ['abc', 'movies'],
    ]);
  });
});
