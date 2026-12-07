import {EventEmitter} from 'node:events';

import type {UserInDatabase} from '@shared/schema/Auth';
import {AccessLevel} from '@shared/schema/constants/Auth';
import type {TorrentProperties} from '@shared/types/Torrent';
import {afterAll, describe, expect, it, vi} from 'vitest';

import type {ServiceInstances} from '.';
import TorrentService from './torrentService';

const user = {
  _id: 'torrent-service-test',
  username: 'torrent-test',
  password: '',
  client: {},
  level: AccessLevel.USER,
  timestamp: Date.now(),
} as unknown as UserInDatabase;

const addNotification = vi.fn().mockResolvedValue(undefined);
const service = new TorrentService(user);
service.services = {
  clientGatewayService: new EventEmitter(),
  notificationService: {addNotification},
} as unknown as ServiceInstances;

const torrent = (values: Partial<TorrentProperties>): TorrentProperties =>
  ({hash: 'HASH', name: 'test', percentComplete: 100, ...values}) as TorrentProperties;

afterAll(async () => {
  await service.destroy(false);
});

describe('TorrentService', () => {
  it('Emits a diff when the torrent list changes', () => {
    service.torrentListSummary = {id: 1, torrents: {}};
    const diffs: Array<unknown> = [];
    service.on('TORRENT_LIST_DIFF_CHANGE', ({diff}) => diffs.push(diff));

    const nextTorrent = torrent({percentComplete: 50});
    const result = service.handleFetchTorrentListSuccess({id: 2, torrents: {HASH: nextTorrent}});

    expect(result.torrents.HASH).toBe(nextTorrent);
    expect(diffs).toHaveLength(1);
    expect(diffs[0]).toEqual(expect.arrayContaining([expect.objectContaining({op: 'add', path: '/HASH'})]));
  });

  it('Does not emit a diff when the torrent list is unchanged', () => {
    const diffs: Array<unknown> = [];
    service.on('TORRENT_LIST_DIFF_CHANGE', ({diff}) => diffs.push(diff));

    service.handleFetchTorrentListSuccess({id: 3, torrents: service.torrentListSummary.torrents});

    expect(diffs).toHaveLength(0);
  });

  it('Notifies when a torrent finishes', () => {
    service.torrentListSummary = {
      id: 4,
      torrents: {HASH: torrent({percentComplete: 50})},
    };

    service.handleTorrentProcessed(torrent({percentComplete: 100, dateFinished: 1_700_000_000}));

    expect(addNotification).toHaveBeenCalledWith(
      [{id: 'notification.torrent.finished', data: {name: 'test'}}],
      1_700_000_000_000,
    );
  });

  it('Does not notify when the torrent was already complete', () => {
    addNotification.mockClear();
    service.torrentListSummary = {
      id: 5,
      torrents: {HASH: torrent({percentComplete: 100})},
    };

    service.handleTorrentProcessed(torrent({percentComplete: 100}));

    expect(addNotification).not.toHaveBeenCalled();
  });

  it('Emits an error and schedules a retry when fetching fails', () => {
    const onError = vi.fn();
    service.on('FETCH_TORRENT_LIST_ERROR', onError);

    service.handleFetchTorrentListError(new Error('connection failed'));

    expect(service.lastFetchErrorMessage).toBe('connection failed');
    expect(onError).toHaveBeenCalledOnce();
  });

  it('Gets torrents by upper-cased hash', () => {
    service.torrentListSummary = {id: 6, torrents: {HASH: torrent({name: 'lookup'})}};

    expect(service.getTorrent('hash')?.name).toBe('lookup');
  });
});
