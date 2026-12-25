import type {UserInDatabase} from '@shared/schema/Auth';
import type {FeedItem} from 'feedsub';
import {describe, expect, it, vi} from 'vitest';

import type {ServiceInstances} from '.';
import FeedService from './feedService';

describe('FeedService', () => {
  it.each([true, false, undefined])(
    'Adds matched torrents with the base path option of the rule: %s',
    async (value) => {
      const addTorrentsByURL = vi.fn().mockResolvedValue([]);
      const service = new FeedService({_id: `feed-base-path-${value}`} as UserInDatabase);
      service.services = {
        clientGatewayService: {addTorrentsByURL},
        notificationService: {addNotification: vi.fn()},
        torrentService: {fetchTorrentList: vi.fn()},
      } as unknown as ServiceInstances;

      await service.addRule({
        label: 'Rule',
        feedIDs: ['feed'],
        match: 'ubuntu',
        exclude: '',
        destination: '/downloads',
        tags: [],
        startOnLoad: true,
        isBasePath: value,
      });
      service.handleNewItems({feedID: 'feed', feedLabel: 'Feed'} as Parameters<typeof service.handleNewItems>[0], [
        {title: 'Ubuntu', link: 'http://example.com/a.torrent'} as unknown as FeedItem,
      ]);

      await vi.waitFor(() =>
        expect(addTorrentsByURL).toHaveBeenCalledWith(
          expect.objectContaining({destination: '/downloads', isBasePath: value ?? false}),
        ),
      );
      await service.destroy(true);
    },
  );
});
