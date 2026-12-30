import fs from 'node:fs';
import path from 'node:path';

import type {UserInDatabase} from '@shared/schema/Auth';
import type {TransferSummary} from '@shared/types/TransferData';
import {afterEach, describe, expect, it, vi} from 'vitest';

import config from '../../config';
import migrateHistoryEra from '../bin/migrations/02-HistoryEra';
import Users from '../models/Users';
import type {ServiceInstances} from '.';
import HistoryService, {accumulateTotals} from './historyService';
import SettingService from './settingService';

const rtorrent = {client: 'rTorrent', type: 'socket', version: 1, socket: '/tmp/a.sock'} as const;
const user = {_id: 'historyServiceTest', client: rtorrent} as UserInDatabase;

// Drives the service as if the torrent client had answered a poll
const poll = async (service: HistoryService, downTotal: number, upTotal: number) => {
  const handle = (
    service as unknown as {
      handleFetchTransferSummarySuccess: (summary: TransferSummary) => Promise<void>;
      loadTotals: () => Promise<void>;
    }
  ).handleFetchTransferSummarySuccess;
  await handle({downRate: 0, upRate: 0, downTotal, upTotal});
  const {downTotal: down, upTotal: up} = service.getTransferSummary().transferSummary;
  return [down, up];
};

const start = async (client: UserInDatabase['client'] = rtorrent) => {
  const service = new HistoryService({...user, client});
  await (service as unknown as {loadTotals: () => Promise<void>}).loadTotals();
  return service;
};

describe('accumulateTotals', () => {
  it('carries the previous session over when the client total drops', () => {
    const session1 = accumulateTotals({downBase: 0, upBase: 0, downLast: 0, upLast: 0}, 100, 50);
    expect(session1).toEqual({carried: false, totals: {downBase: 0, upBase: 0, downLast: 100, upLast: 50}});

    // client restarted, counters start from zero again
    const session2 = accumulateTotals(session1.totals, 10, 0);
    expect(session2).toEqual({carried: true, totals: {downBase: 100, upBase: 50, downLast: 10, upLast: 0}});
  });
});

describe('HistoryService transfer totals', () => {
  // A failed assertion must not leave totals behind for the next run (watch mode reuses dbPath)
  afterEach(async () => {
    vi.restoreAllMocks();
    await fs.promises.rm(path.join(config.dbPath, user._id), {recursive: true, force: true});
  });

  it('survive client and Flood restarts, and can be reset', async () => {
    let service = await start();
    expect(await poll(service, 100, 50)).toEqual([100, 50]);
    // torrent client restarted
    expect(await poll(service, 10, 0)).toEqual([110, 50]);
    await service.destroy(false);

    // Flood restarted, client kept running. Startup migrations run first.
    vi.spyOn(Users, 'listUsers').mockResolvedValue([user]);
    await migrateHistoryEra();
    service = await start();
    expect(await poll(service, 20, 5)).toEqual([120, 55]);

    await service.resetTransferTotals();
    expect(service.getTransferSummary().transferSummary).toMatchObject({downTotal: 20, upTotal: 5});
    expect(await poll(service, 25, 6)).toEqual([25, 6]);
    await service.destroy(false);

    // reset is persisted too
    service = await start();
    expect(await poll(service, 30, 6)).toEqual([30, 6]);
    expect(await poll(service, 0, 0)).toEqual([30, 6]);

    // client restarting right after a reset starts from the new session
    expect(await poll(service, 4, 2)).toEqual([34, 8]);
    await service.resetTransferTotals();
    expect(await poll(service, 2, 1)).toEqual([2, 1]);
    await service.destroy(false);

    // another instance of the same client type starts over
    service = await start({...rtorrent, socket: '/tmp/b.sock'});
    expect(await poll(service, 1, 2)).toEqual([1, 2]);
    await service.destroy(false);

    // switching to another torrent client starts over
    service = await start({
      client: 'qBittorrent',
      type: 'web',
      version: 1,
      url: 'http://q:8080',
      username: '',
      password: '',
    });
    expect(await poll(service, 3, 4)).toEqual([3, 4]);
    await service.destroy(true);
  });

  it('only show the current session when the user turns them off, without losing the others', async () => {
    const service = await start();
    const settingService = new SettingService(user);
    service.services = {settingService} as ServiceInstances;

    // kept by default
    await poll(service, 100, 50);
    expect(await poll(service, 10, 5)).toEqual([110, 55]);

    await settingService.set({keepTransferTotals: false});
    expect(await poll(service, 20, 10)).toEqual([20, 10]);
    // torrent client restarted while the setting is off
    expect(await poll(service, 1, 2)).toEqual([1, 2]);

    await settingService.set({keepTransferTotals: true});
    expect(await poll(service, 3, 4)).toEqual([123, 64]);

    // an unreadable setting does not stop the updates
    vi.spyOn(settingService, 'get').mockRejectedValue(new Error('unreadable'));
    expect(await poll(service, 4, 5)).toEqual([124, 65]);

    await settingService.destroy(true);
    await service.destroy(true);
  });

  it('keeps the totals and reports the error when a reset cannot be persisted', async () => {
    const service = await start();
    await poll(service, 100, 50);
    await poll(service, 10, 0);

    const {totalsDB} = service as unknown as {totalsDB: {updateAsync: () => Promise<unknown>}};
    vi.spyOn(totalsDB, 'updateAsync').mockRejectedValue(new Error('disk full'));
    await expect(service.resetTransferTotals()).rejects.toThrow('disk full');
    vi.restoreAllMocks();

    expect(await poll(service, 20, 5)).toEqual([120, 55]);
    await service.destroy(true);
  });
});
