import type {TorrentProperties} from '@shared/types/Torrent';
import type {TorrentTracker} from '@shared/types/TorrentTracker';
import {TorrentTrackerType} from '@shared/types/TorrentTracker';

import type {DelugeCoreTorrentStatuses, DelugeCoreTorrentTrackerStatuses} from '../types/DelugeCoreMethods';

export const getTorrentStatusFromStatuses = ({
  progress,
  state,
  download_payload_rate,
  upload_payload_rate,
}: Pick<
  DelugeCoreTorrentStatuses,
  'progress' | 'state' | 'download_payload_rate' | 'upload_payload_rate'
>): TorrentProperties['status'] => {
  const result: TorrentProperties['status'] = [];

  switch (state) {
    case 'Checking':
      result.push('checking');
      break;
    case 'Downloading':
    case 'Queued':
      result.push('downloading');
      break;
    case 'Seeding':
      result.push('seeding');
      break;
    case 'Paused':
      result.push('stopped');
      break;
    default:
      result.push('error');
      break;
  }

  if (progress === 100) {
    result.push('complete');
  }

  if (state !== 'Checking') {
    if (download_payload_rate > 0 || upload_payload_rate > 0) {
      result.push('active');
    } else {
      result.push('inactive');
    }
  }

  return result;
};

export const processTorrentTracker = ({
  url,
  tier,
  message,
}: Pick<DelugeCoreTorrentTrackerStatuses, 'url' | 'tier' | 'message'>): TorrentTracker => {
  const torrentTracker: TorrentTracker = {
    url,
    type: url.startsWith('http') ? TorrentTrackerType.HTTP : TorrentTrackerType.UDP,
  };

  if (tier >= 0) {
    torrentTracker.tier = tier;
  }
  if (message) {
    torrentTracker.message = message;
  }

  return torrentTracker;
};
