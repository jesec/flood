import {describe, expect, it, vi} from 'vitest';

import type {UserInDatabase} from '../../../shared/schema/Auth';
import TransmissionClientGatewayService from './clientGatewayService';
import type ClientRequestManager from './clientRequestManager';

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
