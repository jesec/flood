import type {UserInDatabase} from '@shared/schema/Auth';
import {describe, expect, it} from 'vitest';

import {TorrentPriority} from '../../shared/types/Torrent';
import {delugeCapabilities} from './Deluge/capabilities';
import DelugeClientGatewayService from './Deluge/clientGatewayService';
import type DelugeClientRequestManager from './Deluge/clientRequestManager';
import {neptuneCapabilities} from './Neptune/capabilities';
import NeptuneClientGatewayService from './Neptune/clientGatewayService';
import {qBittorrentCapabilities} from './qBittorrent/capabilities';
import {resolveRTorrentCapabilities, rTorrentCapabilities} from './rTorrent/capabilities';
import {resolveTransmissionCapabilities, transmissionCapabilities} from './Transmission/capabilities';

describe('client capabilities', () => {
  it('declares Deluge capabilities', () => {
    expect(delugeCapabilities).toMatchObject({
      client: 'Deluge',
      tags: false,
      initialSeeding: true,
      sequential: true,
      torrentPriority: 'none',
      add: {url: true, magnet: true, basePath: false},
      move: {files: false, checkHash: false, basePath: false},
      trackers: {disable: false, remove: true},
    });
  });

  it('declares Neptune capabilities', () => {
    expect(neptuneCapabilities).toMatchObject({
      client: 'Neptune',
      tags: true,
      initialSeeding: false,
      sequential: false,
      torrentPriority: 'none',
      add: {url: false, magnet: false, basePath: true},
      move: {files: false, checkHash: false, basePath: false},
      trackers: {disable: false, remove: true},
    });
  });

  it('declares qBittorrent capabilities', () => {
    expect(qBittorrentCapabilities).toMatchObject({
      client: 'qBittorrent',
      tags: true,
      initialSeeding: true,
      sequential: true,
      torrentPriority: 'queue',
      add: {url: true, magnet: true, basePath: true},
      move: {files: false, checkHash: false, basePath: false},
      trackers: {disable: false, remove: true},
    });
  });

  it('declares rTorrent capabilities', () => {
    expect(rTorrentCapabilities).toMatchObject({
      client: 'rTorrent',
      tags: true,
      initialSeeding: true,
      sequential: true,
      torrentPriority: 'levels',
      add: {url: true, magnet: false, basePath: true},
      move: {files: true, checkHash: true, basePath: true},
      trackers: {disable: true, remove: false},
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
      initialSeeding: false,
      sequential: false,
      torrentPriority: 'bandwidth',
      add: {url: true, magnet: true, basePath: false},
      move: {files: true, checkHash: false, basePath: false},
      trackers: {disable: false, remove: true},
    });
  });

  it('detects Transmission label support from the RPC version', () => {
    expect(resolveTransmissionCapabilities(undefined).tags).toBe(false);
    expect(resolveTransmissionCapabilities(15).tags).toBe(false);
    expect(resolveTransmissionCapabilities(16).tags).toBe(true);
    expect(resolveTransmissionCapabilities(17).tags).toBe(true);
  });

  it('rejects unsupported operations instead of silently succeeding', async () => {
    const deluge = new DelugeClientGatewayService({} as UserInDatabase, {} as DelugeClientRequestManager);

    await expect(deluge.setTorrentsTags({hashes: ['HASH'], tags: []})).rejects.toThrow('Deluge does not support tags.');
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
    await expect(neptune.setTorrentTrackersEnabled()).rejects.toThrow(
      'Neptune does not support enabling or disabling trackers.',
    );
  });
});
