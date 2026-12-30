import type {FeedItem} from 'feedsub';
import {describe, expect, it} from 'vitest';

import type {Rule} from '../../shared/types/Feed';
import {getFeedItemsMatchingRules, getTorrentUrlsFromFeedItem} from './feedUtil';

const feedItem = (values: Record<string, unknown>): FeedItem => values as unknown as FeedItem;

const rule = (values: Partial<Rule>): Rule => ({
  type: 'rule',
  _id: 'rule-id',
  label: 'Rule',
  feedIDs: ['feed-id'],
  match: 'match',
  exclude: '',
  destination: '/downloads',
  tags: [],
  startOnLoad: true,
  ...values,
});

describe('getTorrentUrlsFromFeedItem', () => {
  it('Returns URLs from an array of enclosures', () => {
    const item = feedItem({
      enclosures: [{url: 'http://example.com/a.torrent'}, {}, {url: 'http://example.com/b.torrent'}],
    });

    expect(getTorrentUrlsFromFeedItem(item)).toEqual(['http://example.com/a.torrent', 'http://example.com/b.torrent']);
  });

  it('Returns a URL from a single enclosure', () => {
    const item = feedItem({enclosure: {url: 'http://example.com/a.torrent'}});

    expect(getTorrentUrlsFromFeedItem(item)).toEqual(['http://example.com/a.torrent']);
  });

  it('Returns a URL from the link tag', () => {
    const item = feedItem({link: 'http://example.com/a.torrent'});

    expect(getTorrentUrlsFromFeedItem(item)).toEqual(['http://example.com/a.torrent']);
  });

  it('Removes CDATA tags from the link', () => {
    const item = feedItem({link: '<![CDATA[http://example.com/a.torrent]]>'});

    expect(getTorrentUrlsFromFeedItem(item)).toEqual(['http://example.com/a.torrent']);
  });

  it('Returns an empty array when the item has no URL', () => {
    expect(getTorrentUrlsFromFeedItem(feedItem({}))).toEqual([]);
  });
});

describe('getFeedItemsMatchingRules', () => {
  it('Matches items by title', () => {
    const items = [feedItem({title: 'Ubuntu 24.04', enclosure: {url: 'http://example.com/ubuntu.torrent'}})];

    expect(getFeedItemsMatchingRules(items, [rule({match: 'ubuntu'})])).toEqual([
      {
        urls: ['http://example.com/ubuntu.torrent'],
        tags: [],
        matchTitle: 'Ubuntu 24.04',
        ruleID: 'rule-id',
        ruleLabel: 'Rule',
        destination: '/downloads',
        start: true,
        isBasePath: false,
      },
    ]);
  });

  it('Matches items by another field', () => {
    const items = [feedItem({title: 'Release', description: 'Ubuntu 24.04', link: 'http://example.com/a.torrent'})];

    const matched = getFeedItemsMatchingRules(items, [rule({field: 'description', match: 'ubuntu'})]);
    expect(matched).toHaveLength(1);
    expect(matched[0].urls).toEqual(['http://example.com/a.torrent']);
  });

  it('Excludes items matching the exclude pattern', () => {
    const items = [feedItem({title: 'Ubuntu beta', link: 'http://example.com/a.torrent'})];

    expect(getFeedItemsMatchingRules(items, [rule({match: 'ubuntu', exclude: 'beta'})])).toEqual([]);
  });

  it('Does not add the same URL twice', () => {
    const items = [
      feedItem({title: 'Ubuntu 24.04', link: 'http://example.com/a.torrent'}),
      feedItem({title: 'Ubuntu 25.04', link: 'http://example.com/a.torrent'}),
    ];

    expect(getFeedItemsMatchingRules(items, [rule({match: 'ubuntu'})])).toHaveLength(1);
  });

  it('Skips matched items without a URL', () => {
    expect(getFeedItemsMatchingRules([feedItem({title: 'Ubuntu'})], [rule({match: 'ubuntu'})])).toEqual([]);
  });
});
