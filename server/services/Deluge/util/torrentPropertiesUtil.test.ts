import {describe, expect, it} from 'vitest';

import {TorrentTrackerType} from '../../../../shared/types/TorrentTracker';
import {getTorrentStatusFromStatuses, processTorrentTracker} from './torrentPropertiesUtil';

const baseProperties = {
  progress: 50,
  download_payload_rate: 0,
  upload_payload_rate: 0,
};

describe('getTorrentStatusFromStatuses', () => {
  it('reports transfer states with an activity label', () => {
    expect(getTorrentStatusFromStatuses({...baseProperties, state: 'Seeding', upload_payload_rate: 1024})).toEqual([
      'seeding',
      'active',
    ]);
    expect(getTorrentStatusFromStatuses({...baseProperties, state: 'Downloading'})).toEqual([
      'downloading',
      'inactive',
    ]);
  });

  it('reports queued torrents with the downloading phase', () => {
    expect(getTorrentStatusFromStatuses({...baseProperties, state: 'Queued'})).toEqual(['downloading', 'inactive']);
  });

  it('reports checking torrents without an activity label', () => {
    expect(getTorrentStatusFromStatuses({...baseProperties, state: 'Checking'})).toEqual(['checking']);
    expect(getTorrentStatusFromStatuses({...baseProperties, state: 'Checking', progress: 100})).toEqual([
      'checking',
      'complete',
    ]);
  });
});

describe('processTorrentTracker', () => {
  it('maps tier and message and nothing else', () => {
    expect(
      processTorrentTracker({
        url: 'udp://tracker.example.com:6969/announce',
        tier: 2,
        message: 'Announce failed',
      }),
    ).toEqual({
      url: 'udp://tracker.example.com:6969/announce',
      type: TorrentTrackerType.UDP,
      tier: 2,
      message: 'Announce failed',
    });
  });

  it('omits tier and message when Deluge reports no usable values', () => {
    expect(
      processTorrentTracker({
        url: 'http://tracker.example.com/announce',
        tier: -1,
        message: '',
      }),
    ).toEqual({
      url: 'http://tracker.example.com/announce',
      type: TorrentTrackerType.HTTP,
    });
  });
});
