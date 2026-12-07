import {describe, expect, it} from 'vitest';

import {TorrentTrackerType} from '../../../../shared/types/TorrentTracker';
import {processTorrentTracker} from './torrentPropertiesUtil';

describe('processTorrentTracker', () => {
  it('maps tier and message and nothing else', () => {
    expect(
      processTorrentTracker({
        url: 'udp://tracker.example.com:6969/announce',
        tier: 1,
        message: 'Working',
      }),
    ).toEqual({
      url: 'udp://tracker.example.com:6969/announce',
      type: TorrentTrackerType.UDP,
      tier: 1,
      message: 'Working',
    });
  });

  it('omits an empty message', () => {
    expect(
      processTorrentTracker({
        url: 'https://tracker.example.com/announce',
        tier: 0,
        message: '',
      }),
    ).toEqual({
      url: 'https://tracker.example.com/announce',
      type: TorrentTrackerType.HTTP,
      tier: 0,
    });
  });
});
