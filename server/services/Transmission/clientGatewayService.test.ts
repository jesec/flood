import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import config from '../../../config';
import type {UserInDatabase} from '../../../shared/schema/Auth';
import type {TransmissionConnectionSettings} from '../../../shared/schema/ClientConnectionSettings';
import TransmissionClientGatewayService from './clientGatewayService';
import ClientRequestManager from './clientRequestManager';
import {TransmissionTorrentStatus} from './types/TransmissionTorrentsMethods';

describe('addTorrentsByFile', () => {
  it('does not force a check of completed torrents', async () => {
    const addTorrent = vi.fn().mockResolvedValue({hashString: 'hash'});
    const verifyTorrents = vi.fn().mockResolvedValue(undefined);
    const service = new TransmissionClientGatewayService(
      {_id: 'test'} as UserInDatabase,
      {addTorrent, verifyTorrents} as unknown as ClientRequestManager,
    );

    await expect(
      service.addTorrentsByFile({
        files: ['torrent'],
        destination: '/downloads',
        tags: [],
        category: '',
        isBasePath: false,
        isCompleted: true,
        isSequential: false,
        isInitialSeeding: false,
        start: true,
      }),
    ).resolves.toEqual(['hash']);

    expect(addTorrent).toHaveBeenCalledWith({metainfo: 'torrent', 'download-dir': '/downloads', paused: false});
    expect(verifyTorrents).not.toHaveBeenCalled();
  });
});

// Two torrents that cannot download anything, for a client that only allows one active download
const queueTestTorrents = ['a', 'b'].map((name) =>
  Buffer.from(`d4:infod6:lengthi16384e4:name1:${name}12:piece lengthi16384e6:pieces20:${name.repeat(20)}ee`).toString(
    'base64',
  ),
);

// Uses the Transmission daemon started by transmission.setup.js
describe('startTorrents', () => {
  const requestManager = new ClientRequestManager(config.configUser as TransmissionConnectionSettings);
  const service = new TransmissionClientGatewayService({_id: 'test'} as UserInDatabase, requestManager);
  const getStatuses = async () =>
    (await requestManager.getTorrents(null, ['status'])).map(({status}) => status).sort((a, b) => a - b);

  beforeAll(async () => {
    await vi.waitFor(() => requestManager.updateSessionID(), {timeout: 20000, interval: 250});
    await requestManager.setSessionProperties({'download-queue-enabled': true, 'download-queue-size': 1});
  }, 30000);

  afterAll(() => {
    service.destroyTimer();
  });

  it('respects the queue, unless the start is forced', async () => {
    const {TR_STATUS_DOWNLOAD, TR_STATUS_DOWNLOAD_WAIT} = TransmissionTorrentStatus;
    const hashes = await service.addTorrentsByFile({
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

    await service.startTorrents({hashes});
    await vi.waitFor(async () => expect(await getStatuses()).toEqual([TR_STATUS_DOWNLOAD_WAIT, TR_STATUS_DOWNLOAD]), {
      timeout: 10000,
      interval: 250,
    });

    await service.startTorrents({hashes, isForced: true});
    await vi.waitFor(async () => expect(await getStatuses()).toEqual([TR_STATUS_DOWNLOAD, TR_STATUS_DOWNLOAD]), {
      timeout: 10000,
      interval: 250,
    });
  }, 40000);
});
