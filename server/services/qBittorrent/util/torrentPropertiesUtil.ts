import type {TorrentProperties} from '../../../../shared/types/Torrent';
import {TorrentPeer} from '../../../../shared/types/TorrentPeer';
import type {TorrentTracker} from '../../../../shared/types/TorrentTracker';
import {TorrentTrackerStatus, TorrentTrackerType} from '../../../../shared/types/TorrentTracker';
import type {QBittorrentTorrentState, QBittorrentTorrentTracker} from '../types/QBittorrentTorrentsMethods';
import {QBittorrentTorrentTrackerStatus} from '../types/QBittorrentTorrentsMethods';

export const getTorrentPeerPropertiesFromFlags = (flags: string): Pick<TorrentPeer, 'isEncrypted' | 'isIncoming'> => {
  const flagsArray = flags.split(' ');

  return {
    isEncrypted: flagsArray.includes('E'),
    isIncoming: flagsArray.includes('I'),
  };
};

export const getTorrentTrackerTypeFromURL = (url: string): TorrentTracker['type'] => {
  if (url.startsWith('http')) {
    return TorrentTrackerType.HTTP;
  }

  if (url.startsWith('udp')) {
    return TorrentTrackerType.UDP;
  }

  return TorrentTrackerType.DHT;
};

export const processTorrentTracker = (tracker: QBittorrentTorrentTracker): TorrentTracker => {
  const {url, status, tier, num_seeds, num_leeches, num_downloaded, msg} = tracker;
  const torrentTracker: TorrentTracker = {
    url,
    type: getTorrentTrackerTypeFromURL(url),
  };

  switch (status) {
    case QBittorrentTorrentTrackerStatus.NOT_CONTACTED:
      torrentTracker.status = TorrentTrackerStatus.NOT_CONTACTED;
      break;
    case QBittorrentTorrentTrackerStatus.CONTACTED:
      torrentTracker.status = TorrentTrackerStatus.WORKING;
      break;
    case QBittorrentTorrentTrackerStatus.UPDATING:
      torrentTracker.status = TorrentTrackerStatus.UPDATING;
      break;
    case QBittorrentTorrentTrackerStatus.ERROR:
      torrentTracker.status = TorrentTrackerStatus.ERROR;
      break;
    default:
      break;
  }

  // qBittorrent reports unknown counts as -1.
  if (tier >= 0) {
    torrentTracker.tier = tier;
  }
  if (num_seeds >= 0) {
    torrentTracker.seeds = num_seeds;
  }
  if (num_leeches >= 0) {
    torrentTracker.leechers = num_leeches;
  }
  if (num_downloaded >= 0) {
    torrentTracker.downloads = num_downloaded;
  }
  if (msg) {
    torrentTracker.message = msg;
  }

  return torrentTracker;
};

/**
 * qBittorrent resolves `isForced()` before it tests the payload rate
 * (`TorrentImpl::updateState`), so a force-started torrent is reported as
 * `forcedUP`/`forcedDL` whether or not it is transferring - the rate-bearing
 * `uploading`/`stalledUP` and `downloading`/`stalledDL` states are unreachable
 * for it. Those two states therefore cannot imply activity on their own, and
 * `isTransferring` is used instead, matching how the rTorrent backend derives
 * `active`/`inactive` from the observed rates.
 */
export const getTorrentStatusFromState = (
  state: QBittorrentTorrentState,
  trackerMessage = '',
  isTransferring = false,
): TorrentProperties['status'] => {
  const statuses: TorrentProperties['status'] = [];

  switch (state) {
    case 'error':
    case 'missingFiles':
      statuses.push('error');
      statuses.push('inactive');
      statuses.push('stopped');
      break;
    case 'uploading':
      statuses.push('complete');
      statuses.push('active');
      statuses.push('seeding');
      break;
    case 'pausedUP':
    case 'stoppedUP':
      statuses.push('complete');
      statuses.push('inactive');
      statuses.push('stopped');
      break;
    case 'queuedUP':
      statuses.push('complete');
      statuses.push('inactive');
      statuses.push('seeding');
      statuses.push('queued');
      break;
    case 'stalledUP':
      statuses.push('complete');
      statuses.push('inactive');
      statuses.push('seeding');
      break;
    case 'forcedUP':
      statuses.push('complete');
      statuses.push(isTransferring ? 'active' : 'inactive');
      statuses.push('seeding');
      break;
    case 'checkingUP':
      statuses.push('complete');
      statuses.push('checking');
      break;
    case 'allocating':
      statuses.push('downloading');
      break;
    case 'metaDL':
    case 'forcedMetaDL':
    case 'downloading':
      statuses.push('active');
      statuses.push('downloading');
      break;
    case 'forcedDL':
      statuses.push(isTransferring ? 'active' : 'inactive');
      statuses.push('downloading');
      break;
    case 'pausedDL':
    case 'stoppedDL':
      statuses.push('inactive');
      statuses.push('stopped');
      break;
    case 'queuedDL':
      statuses.push('inactive');
      statuses.push('downloading');
      statuses.push('queued');
      break;
    case 'stalledDL':
      statuses.push('inactive');
      statuses.push('downloading');
      break;
    case 'checkingDL':
      statuses.push('checking');
      break;
    case 'moving':
      statuses.push('moving');
      break;
    case 'checkingResumeData':
    case 'unknown':
      statuses.push('checking');
      break;
    default:
      break;
  }

  if (trackerMessage.length > 0) {
    statuses.push('warning');
  }

  return statuses;
};
