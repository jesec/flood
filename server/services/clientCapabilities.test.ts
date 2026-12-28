import type {UserInDatabase} from '@shared/schema/Auth';
import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';
import {describe, expect, it, vi} from 'vitest';

import {TorrentPriority} from '../../shared/types/Torrent';
import {delugeCapabilities} from './Deluge/capabilities';
import DelugeClientGatewayService from './Deluge/clientGatewayService';
import type DelugeClientRequestManager from './Deluge/clientRequestManager';
import {neptuneCapabilities} from './Neptune/capabilities';
import NeptuneClientGatewayService from './Neptune/clientGatewayService';
import {qBittorrentCapabilities} from './qBittorrent/capabilities';
import {resolveRTorrentCapabilities, rTorrentCapabilities} from './rTorrent/capabilities';
import {resolveTransmissionCapabilities, transmissionCapabilities} from './Transmission/capabilities';
import TransmissionClientGatewayService from './Transmission/clientGatewayService';
import type TransmissionClientRequestManager from './Transmission/clientRequestManager';

const createDelugeWithoutPlugins = () =>
  new DelugeClientGatewayService(
    {} as UserInDatabase,
    {
      coreGetEnabledPlugins: async (): Promise<string[]> => [],
    } as DelugeClientRequestManager,
  );

describe('client capabilities', () => {
  it('declares Deluge capabilities', () => {
    expect(delugeCapabilities).toMatchObject({
      client: 'Deluge',
      tags: false,
      initialSeeding: true,
      sequential: true,
      torrentPriority: 'none',
      filePriority: true,
      add: {url: true, magnet: true, basePath: false},
      move: {files: false, checkHash: false, basePath: false},
      trackers: {toggle: false, remove: true},
    });
  });

  it('declares Neptune capabilities', () => {
    expect(neptuneCapabilities).toMatchObject({
      client: 'Neptune',
      tags: true,
      initialSeeding: false,
      sequential: false,
      torrentPriority: 'none',
      filePriority: false,
      add: {url: false, magnet: false, basePath: true},
      move: {files: false, checkHash: false, basePath: false},
      trackers: {toggle: false, remove: true},
    });
  });

  it('declares qBittorrent capabilities', () => {
    expect(qBittorrentCapabilities).toMatchObject({
      client: 'qBittorrent',
      tags: true,
      categories: true,
      forceStart: true,
      initialSeeding: true,
      sequential: true,
      torrentPriority: 'queue',
      filePriority: true,
      add: {url: true, magnet: true, basePath: true},
      move: {files: false, checkHash: false, basePath: false},
      trackers: {toggle: false, remove: true},
    });
  });

  it('declares rTorrent capabilities', () => {
    expect(rTorrentCapabilities).toMatchObject({
      client: 'rTorrent',
      tags: true,
      initialSeeding: true,
      sequential: true,
      torrentPriority: 'levels',
      filePriority: true,
      add: {url: true, magnet: false, basePath: true},
      move: {files: true, checkHash: true, basePath: true},
      trackers: {toggle: true, remove: false},
    });
  });

  it('detects rTorrent sequential download support from the method list', () => {
    expect(resolveRTorrentCapabilities({methodList: [], clientSetting: {}}).sequential).toBe(false);

    expect(
      resolveRTorrentCapabilities({
        methodList: ['d.down.sequential.set'],
        clientSetting: {},
      }).sequential,
    ).toBe(true);
  });

  it('declares Transmission capabilities', () => {
    expect(transmissionCapabilities).toMatchObject({
      client: 'Transmission',
      forceStart: true,
      initialSeeding: false,
      sequential: false,
      torrentPriority: 'bandwidth',
      filePriority: true,
      add: {url: true, magnet: true, basePath: false},
      move: {files: true, checkHash: false, basePath: false},
      trackers: {toggle: false, remove: true},
    });
  });

  it('detects Transmission label support from the RPC version', () => {
    expect(resolveTransmissionCapabilities(undefined).tags).toBe(false);
    expect(resolveTransmissionCapabilities(15).tags).toBe(false);
    expect(resolveTransmissionCapabilities(16).tags).toBe(true);
    expect(resolveTransmissionCapabilities(17).tags).toBe(true);
  });

  it('declares category support only for qBittorrent', () => {
    expect(qBittorrentCapabilities.categories).toBe(true);
    expect(delugeCapabilities.categories).toBeUndefined();
    expect(neptuneCapabilities.categories).toBeUndefined();
    expect(rTorrentCapabilities.categories).toBeUndefined();
    expect(transmissionCapabilities.categories).toBeUndefined();
  });

  it('rejects unsupported operations instead of silently succeeding', async () => {
    const deluge = createDelugeWithoutPlugins();

    await expect(deluge.setTorrentsTags({hashes: ['HASH'], tags: []})).rejects.toThrow('Deluge does not support tags.');
    await expect(deluge.setTorrentsCategory({hashes: ['HASH'], category: 'movies'})).rejects.toThrow(
      'Deluge does not support categories.',
    );
    await expect(deluge.getCategories()).resolves.toEqual([]);
    await expect(deluge.setTorrentsPriority({hashes: ['HASH'], priority: TorrentPriority.NORMAL})).rejects.toThrow(
      'Deluge does not support torrent priority.',
    );
    await expect(deluge.setTorrentTrackersEnabled()).rejects.toThrow(
      'Deluge does not support enabling or disabling trackers.',
    );

    const neptune = new NeptuneClientGatewayService({
      client: {client: 'Neptune', type: 'rpc', version: 1, url: 'http://127.0.0.1:1', token: 'token'},
    } as UserInDatabase);

    await expect(neptune.setTorrentsPriority({hashes: ['HASH'], priority: TorrentPriority.NORMAL})).rejects.toThrow(
      'Neptune does not support torrent priority.',
    );
    await expect(neptune.setTorrentsCategory({hashes: ['HASH'], category: 'movies'})).rejects.toThrow(
      'Neptune does not support categories.',
    );
    await expect(neptune.getCategories()).resolves.toEqual([]);
    await expect(neptune.setTorrentTrackersEnabled()).rejects.toThrow(
      'Neptune does not support enabling or disabling trackers.',
    );

    const transmission = new TransmissionClientGatewayService(
      {} as UserInDatabase,
      {} as TransmissionClientRequestManager,
    );
    await expect(transmission.setTorrentsCategory({hashes: ['HASH'], category: 'movies'})).rejects.toThrow(
      'Transmission does not support categories.',
    );
    await expect(transmission.getCategories()).resolves.toEqual([]);
  });

  it('caches capabilities per connection and recomputes after a reconnect', async () => {
    const deluge = createDelugeWithoutPlugins();
    const resolve = vi.spyOn(
      deluge as unknown as {resolveCapabilities: () => Promise<ClientCapabilities>},
      'resolveCapabilities',
    );

    await deluge.getCapabilities();
    await deluge.getCapabilities();
    expect(resolve).toHaveBeenCalledTimes(1);

    deluge.errorCount = 1;
    deluge.processClientRequestSuccess(undefined);
    await deluge.getCapabilities();
    expect(resolve).toHaveBeenCalledTimes(2);
  });
});
