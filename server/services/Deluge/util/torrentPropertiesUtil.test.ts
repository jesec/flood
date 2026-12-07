import {describe, expect, it} from 'vitest';

import {getTorrentStatusFromStatuses} from './torrentPropertiesUtil';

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
