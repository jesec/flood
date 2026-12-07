import {describe, expect, it} from 'vitest';

import {TorrentTrackerStatus, TorrentTrackerType} from '../../../../shared/types/TorrentTracker';
import type {QBittorrentTorrentTracker} from '../types/QBittorrentTorrentsMethods';
import {QBittorrentTorrentTrackerStatus} from '../types/QBittorrentTorrentsMethods';
import {getTorrentStatusFromState, processTorrentTracker} from './torrentPropertiesUtil';

describe('getTorrentStatusFromState', () => {
  describe('forced states', () => {
    it('reports a transferring force-seeding torrent as active', () => {
      expect(getTorrentStatusFromState('forcedUP', '', true)).toEqual(['complete', 'active', 'seeding']);
    });

    it('reports an idle force-seeding torrent as inactive', () => {
      expect(getTorrentStatusFromState('forcedUP', '', false)).toEqual(['complete', 'inactive', 'seeding']);
    });

    it('reports a transferring force-downloading torrent as active', () => {
      expect(getTorrentStatusFromState('forcedDL', '', true)).toEqual(['active', 'downloading']);
    });

    it('reports an idle force-downloading torrent as inactive', () => {
      expect(getTorrentStatusFromState('forcedDL', '', false)).toEqual(['inactive', 'downloading']);
    });

    it('keeps force-seeding torrents in the seeding taxonomy either way', () => {
      expect(getTorrentStatusFromState('forcedUP', '', true)).toContain('seeding');
      expect(getTorrentStatusFromState('forcedUP', '', false)).toContain('seeding');
    });
  });

  describe('states that already encode their own activity', () => {
    it('ignores the rate for uploading, which qBittorrent only reports when the rate is positive', () => {
      expect(getTorrentStatusFromState('uploading', '', false)).toEqual(['complete', 'active', 'seeding']);
    });

    it('ignores the rate for stalledUP, which qBittorrent only reports when the rate is zero', () => {
      expect(getTorrentStatusFromState('stalledUP', '', true)).toEqual(['complete', 'inactive', 'seeding']);
    });

    it('ignores the rate for downloading', () => {
      expect(getTorrentStatusFromState('downloading', '', false)).toEqual(['active', 'downloading']);
    });

    it('ignores the rate for stalledDL', () => {
      expect(getTorrentStatusFromState('stalledDL', '', true)).toEqual(['inactive', 'downloading']);
    });

    it('keeps queued torrents inactive and adds the queued label', () => {
      expect(getTorrentStatusFromState('queuedUP', '', true)).toEqual(['complete', 'inactive', 'seeding', 'queued']);
      expect(getTorrentStatusFromState('queuedDL', '', true)).toEqual(['inactive', 'downloading', 'queued']);
    });

    it('reports checking torrents without an activity label', () => {
      expect(getTorrentStatusFromState('checkingUP', '', false)).toEqual(['complete', 'checking']);
      expect(getTorrentStatusFromState('checkingDL', '', false)).toEqual(['checking']);
    });

    it('keeps stopped torrents inactive regardless of rate', () => {
      expect(getTorrentStatusFromState('stoppedUP', '', true)).toEqual(['complete', 'inactive', 'stopped']);
      expect(getTorrentStatusFromState('stoppedDL', '', true)).toEqual(['inactive', 'stopped']);
    });
  });

  describe('tracker messages', () => {
    it('appends warning without disturbing the activity flag', () => {
      expect(getTorrentStatusFromState('forcedUP', 'tracker is down', true)).toEqual([
        'complete',
        'active',
        'seeding',
        'warning',
      ]);
    });
  });

  describe('defaults', () => {
    it('treats an omitted rate as not transferring', () => {
      expect(getTorrentStatusFromState('forcedUP')).toEqual(['complete', 'inactive', 'seeding']);
    });
  });
});

describe('processTorrentTracker', () => {
  const baseTracker: QBittorrentTorrentTracker = {
    url: 'https://tracker.example.com/announce',
    status: QBittorrentTorrentTrackerStatus.CONTACTED,
    tier: 0,
    num_peers: 124,
    num_seeds: 120,
    num_leeches: 4,
    num_downloaded: 900,
    msg: 'Tracker is working',
  };

  it('maps a working tracker with its tier, counts, and message', () => {
    expect(processTorrentTracker(baseTracker)).toEqual({
      url: 'https://tracker.example.com/announce',
      type: TorrentTrackerType.HTTP,
      status: TorrentTrackerStatus.WORKING,
      tier: 0,
      seeds: 120,
      leechers: 4,
      downloads: 900,
      message: 'Tracker is working',
    });
  });

  it('maps the remaining tracker statuses', () => {
    expect(processTorrentTracker({...baseTracker, status: QBittorrentTorrentTrackerStatus.NOT_CONTACTED}).status).toBe(
      TorrentTrackerStatus.NOT_CONTACTED,
    );
    expect(processTorrentTracker({...baseTracker, status: QBittorrentTorrentTrackerStatus.UPDATING}).status).toBe(
      TorrentTrackerStatus.UPDATING,
    );
    expect(processTorrentTracker({...baseTracker, status: QBittorrentTorrentTrackerStatus.ERROR}).status).toBe(
      TorrentTrackerStatus.ERROR,
    );
  });

  it('omits counts and message when qBittorrent reports them as unknown', () => {
    expect(
      processTorrentTracker({
        ...baseTracker,
        tier: -1,
        num_seeds: -1,
        num_leeches: -1,
        num_downloaded: -1,
        msg: '',
      }),
    ).toEqual({
      url: 'https://tracker.example.com/announce',
      type: TorrentTrackerType.HTTP,
      status: TorrentTrackerStatus.WORKING,
    });
  });

  it('maps udp tracker urls to the udp type', () => {
    expect(processTorrentTracker({...baseTracker, url: 'udp://tracker.example.com:6969/announce'}).type).toBe(
      TorrentTrackerType.UDP,
    );
  });
});
