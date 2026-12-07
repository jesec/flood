import fs from 'node:fs';
import path from 'node:path';

import type {UserInDatabase} from '@shared/schema/Auth';
import {AccessLevel} from '@shared/schema/constants/Auth';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import config from '../../config';
import NotificationService from './notificationService';

const user = {
  _id: 'notification-service-test',
  username: 'notification-test',
  password: '',
  client: {},
  level: AccessLevel.USER,
  timestamp: Date.now(),
} as unknown as UserInDatabase;

let service: NotificationService;

beforeAll(async () => {
  fs.mkdirSync(path.join(config.dbPath, user._id), {recursive: true});
  service = new NotificationService(user);
  await service.clearNotifications();
});

afterAll(async () => {
  await service.destroy(true);
});

describe('NotificationService', () => {
  it('Starts with an empty count', () => {
    expect(service.getNotificationCount()).toEqual({read: 0, total: 0, unread: 0});
  });

  it('Adds notifications and updates the count', async () => {
    const onCountChange = vi.fn();
    service.on('NOTIFICATION_COUNT_CHANGE', onCountChange);

    await service.addNotification([
      {id: 'notification.torrent.finished', data: {name: 'first'}},
      {id: 'notification.torrent.errored', data: {name: 'second'}},
    ]);

    expect(service.getNotificationCount()).toEqual({read: 0, total: 2, unread: 2});
    expect(onCountChange).toHaveBeenCalledOnce();

    service.off('NOTIFICATION_COUNT_CHANGE', onCountChange);
  });

  it('Gets all notifications', async () => {
    const state = await service.getNotifications({allNotifications: true, limit: 0, start: 0});

    expect(state.notifications).toHaveLength(2);
    expect(state.count).toEqual({read: 0, total: 2, unread: 2});
  });

  it('Paginates notifications', async () => {
    const state = await service.getNotifications({limit: 1, start: 1});

    expect(state.notifications).toHaveLength(1);
    expect(state.count.total).toBe(2);
  });

  it('Limits the default query', async () => {
    const state = await service.getNotifications({limit: 0, start: 0});

    expect(state.notifications).toHaveLength(2);
  });

  it('Clears notifications', async () => {
    await service.clearNotifications();

    expect(service.getNotificationCount()).toEqual({read: 0, total: 0, unread: 0});
    const state = await service.getNotifications({allNotifications: true, limit: 0, start: 0});
    expect(state.notifications).toHaveLength(0);
  });
});
