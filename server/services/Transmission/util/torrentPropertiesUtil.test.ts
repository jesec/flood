import {describe, expect, it} from 'vitest';

import {TorrentTrackerStatus, TorrentTrackerType} from '../../../../shared/types/TorrentTracker';
import type {TransmissionTorrentTrackerStats} from '../types/TransmissionTorrentsMethods';
import {TransmissionTorrentError, TransmissionTorrentStatus} from '../types/TransmissionTorrentsMethods';
import torrentPropertiesUtil from './torrentPropertiesUtil';

const downloading = {
  error: TransmissionTorrentError.TR_STAT_OK,
  status: TransmissionTorrentStatus.TR_STATUS_DOWNLOAD,
  rateDownload: 0,
  rateUpload: 0,
};

describe('getTorrentStatus', () => {
  it('does not report a magnet link without metadata as complete', () => {
    expect(torrentPropertiesUtil.getTorrentStatus({...downloading, haveValid: 0, totalSize: 0})).toEqual([
      'downloading',
      'inactive',
    ]);
  });

  it('does not report a partially downloaded torrent as complete', () => {
    expect(torrentPropertiesUtil.getTorrentStatus({...downloading, haveValid: 512, totalSize: 1024})).toEqual([
      'downloading',
      'inactive',
    ]);
  });

  it('reports a fully downloaded torrent as complete', () => {
    expect(
      torrentPropertiesUtil.getTorrentStatus({
        ...downloading,
        status: TransmissionTorrentStatus.TR_STATUS_SEED,
        haveValid: 1024,
        totalSize: 1024,
      }),
    ).toEqual(['seeding', 'inactive', 'complete']);
  });

  it('reports a torrent queued for download as queued in addition to downloading', () => {
    expect(
      torrentPropertiesUtil.getTorrentStatus({
        ...downloading,
        status: TransmissionTorrentStatus.TR_STATUS_DOWNLOAD_WAIT,
        haveValid: 512,
        totalSize: 1024,
      }),
    ).toEqual(['downloading', 'queued', 'inactive']);
  });

  it('reports a torrent queued for seeding as queued in addition to seeding', () => {
    expect(
      torrentPropertiesUtil.getTorrentStatus({
        ...downloading,
        status: TransmissionTorrentStatus.TR_STATUS_SEED_WAIT,
        haveValid: 1024,
        totalSize: 1024,
      }),
    ).toEqual(['seeding', 'queued', 'inactive', 'complete']);
  });

  it('reports a checking torrent without an activity label', () => {
    expect(
      torrentPropertiesUtil.getTorrentStatus({
        ...downloading,
        status: TransmissionTorrentStatus.TR_STATUS_CHECK,
        haveValid: 512,
        totalSize: 1024,
      }),
    ).toEqual(['checking']);
  });

  it('reports a torrent queued for checking as queued without an activity label', () => {
    expect(
      torrentPropertiesUtil.getTorrentStatus({
        ...downloading,
        status: TransmissionTorrentStatus.TR_STATUS_CHECK_WAIT,
        haveValid: 512,
        totalSize: 1024,
      }),
    ).toEqual(['checking', 'queued']);
  });

  it('reports a downloading torrent as active when it is only uploading', () => {
    expect(
      torrentPropertiesUtil.getTorrentStatus({
        ...downloading,
        rateUpload: 10,
        haveValid: 512,
        totalSize: 1024,
      }),
    ).toEqual(['downloading', 'active']);
  });

  it('reports a seeding torrent as active when it is only downloading', () => {
    expect(
      torrentPropertiesUtil.getTorrentStatus({
        ...downloading,
        status: TransmissionTorrentStatus.TR_STATUS_SEED,
        rateDownload: 10,
        haveValid: 1024,
        totalSize: 1024,
      }),
    ).toEqual(['seeding', 'active', 'complete']);
  });
});

describe('processTorrentTracker', () => {
  const baseTracker: TransmissionTorrentTrackerStats = {
    announce: 'https://tracker.example.com/announce',
    announceState: 1,
    downloadCount: 200,
    hasAnnounced: true,
    hasScraped: true,
    host: 'tracker.example.com',
    id: 1,
    isBackup: false,
    lastAnnouncePeerCount: 53,
    lastAnnounceResult: 'Success',
    lastAnnounceStartTime: 1700000000,
    lastAnnounceSucceeded: true,
    lastAnnounceTime: 1700000001,
    lastAnnounceTimedOut: false,
    lastScrapeResult: 'Success',
    lastScrapeStartTime: 1700000000,
    lastScrapeSucceeded: true,
    lastScrapeTime: 1700000001,
    lastScrapeTimedOut: false,
    leecherCount: 3,
    nextAnnounceTime: 1700001800,
    nextScrapeTime: 1700018000,
    scrape: 'https://tracker.example.com/scrape',
    scrapeState: 1,
    seederCount: 50,
    tier: 0,
  };

  it('maps a successful announce with tier, counts, next announce time, and message', () => {
    expect(torrentPropertiesUtil.processTorrentTracker(baseTracker)).toEqual({
      url: 'https://tracker.example.com/announce',
      type: TorrentTrackerType.HTTP,
      tier: 0,
      seeds: 50,
      leechers: 3,
      downloads: 200,
      nextAnnounce: 1700001800,
      message: 'Success',
      status: TorrentTrackerStatus.WORKING,
    });
  });

  it('reports a tracker that is announcing as updating', () => {
    expect(torrentPropertiesUtil.processTorrentTracker({...baseTracker, announceState: 3}).status).toBe(
      TorrentTrackerStatus.UPDATING,
    );
  });

  it('reports a failed announce as error with the announce result as message', () => {
    expect(
      torrentPropertiesUtil.processTorrentTracker({
        ...baseTracker,
        lastAnnounceSucceeded: false,
        lastAnnounceResult: 'Tracker is down',
      }),
    ).toMatchObject({
      status: TorrentTrackerStatus.ERROR,
      message: 'Tracker is down',
    });
  });

  it('reports a tracker that has not announced as not-contacted', () => {
    expect(
      torrentPropertiesUtil.processTorrentTracker({
        ...baseTracker,
        hasAnnounced: false,
        lastAnnounceSucceeded: false,
        lastAnnounceResult: '',
      }),
    ).toMatchObject({status: TorrentTrackerStatus.NOT_CONTACTED});
  });

  it('omits counts, announce time, and message when Transmission reports them as unknown', () => {
    expect(
      torrentPropertiesUtil.processTorrentTracker({
        ...baseTracker,
        seederCount: -1,
        leecherCount: -1,
        downloadCount: -1,
        nextAnnounceTime: 0,
        lastAnnounceResult: '',
      }),
    ).toEqual({
      url: 'https://tracker.example.com/announce',
      type: TorrentTrackerType.HTTP,
      tier: 0,
      status: TorrentTrackerStatus.WORKING,
    });
  });
});
