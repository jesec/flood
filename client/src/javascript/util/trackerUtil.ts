import {TorrentTrackerType} from '@shared/types/TorrentTracker';

import type {TorrentTracker} from '@shared/types/TorrentTracker';

// Clients that cannot report tracker state leave isEnabled undefined; treat those trackers as enabled.
export const getEnabledTrackerURLs = (trackers: Array<TorrentTracker>): Array<string> =>
  trackers
    .filter((tracker) => tracker.isEnabled !== false && tracker.type !== TorrentTrackerType.DHT)
    .map((tracker) => tracker.url);
