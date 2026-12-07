import type {TorrentProperties} from '../../../../shared/types/Torrent';
import type {TorrentTracker} from '../../../../shared/types/TorrentTracker';
import {TorrentTrackerStatus, TorrentTrackerType} from '../../../../shared/types/TorrentTracker';
import type {
  TransmissionTorrentProperties,
  TransmissionTorrentTrackerStats,
} from '../types/TransmissionTorrentsMethods';
import {TransmissionTorrentError, TransmissionTorrentStatus} from '../types/TransmissionTorrentsMethods';

const TRACKER_ANNOUNCE_STATE_ACTIVE = 3;

const getTorrentStatus = (
  properties: Pick<
    TransmissionTorrentProperties,
    'error' | 'status' | 'rateDownload' | 'rateUpload' | 'haveValid' | 'totalSize'
  >,
): TorrentProperties['status'] => {
  const {error, status, rateDownload, rateUpload, haveValid, totalSize} = properties;
  const statuses: TorrentProperties['status'] = [];

  switch (status) {
    case TransmissionTorrentStatus.TR_STATUS_CHECK:
      statuses.push('checking');
      break;
    case TransmissionTorrentStatus.TR_STATUS_CHECK_WAIT:
      statuses.push('checking', 'queued');
      break;
    case TransmissionTorrentStatus.TR_STATUS_DOWNLOAD:
      statuses.push('downloading');
      break;
    case TransmissionTorrentStatus.TR_STATUS_DOWNLOAD_WAIT:
      statuses.push('downloading', 'queued');
      break;
    case TransmissionTorrentStatus.TR_STATUS_SEED:
      statuses.push('seeding');
      break;
    case TransmissionTorrentStatus.TR_STATUS_SEED_WAIT:
      statuses.push('seeding', 'queued');
      break;
    case TransmissionTorrentStatus.TR_STATUS_STOPPED:
      statuses.push('stopped');
      break;
    default:
      break;
  }

  // Checking is a local operation, not a transfer state: it is neither active nor inactive.
  if (
    status !== TransmissionTorrentStatus.TR_STATUS_CHECK &&
    status !== TransmissionTorrentStatus.TR_STATUS_CHECK_WAIT
  ) {
    statuses.push(rateDownload > 0 || rateUpload > 0 ? 'active' : 'inactive');
  }

  if (error !== TransmissionTorrentError.TR_STAT_OK) {
    if (error === TransmissionTorrentError.TR_STAT_TRACKER_WARNING) {
      statuses.push('warning');
    } else {
      statuses.push('error');
    }
  }

  // a magnet link has a total size of 0 until Transmission gets its metadata
  if (totalSize > 0 && haveValid === totalSize) {
    statuses.push('complete');
  }

  return statuses;
};

export const processTorrentTracker = (tracker: TransmissionTorrentTrackerStats): TorrentTracker => {
  const {
    announce,
    announceState,
    downloadCount,
    hasAnnounced,
    lastAnnounceResult,
    lastAnnounceSucceeded,
    leecherCount,
    nextAnnounceTime,
    seederCount,
    tier,
  } = tracker;

  const torrentTracker: TorrentTracker = {
    url: announce,
    type: announce.startsWith('udp') ? TorrentTrackerType.UDP : TorrentTrackerType.HTTP,
    tier,
  };

  // Transmission reports unknown counts as -1 and an unknown announce time as 0.
  if (seederCount >= 0) {
    torrentTracker.seeds = seederCount;
  }
  if (leecherCount >= 0) {
    torrentTracker.leechers = leecherCount;
  }
  if (downloadCount >= 0) {
    torrentTracker.downloads = downloadCount;
  }
  if (nextAnnounceTime > 0) {
    torrentTracker.nextAnnounce = nextAnnounceTime;
  }
  if (lastAnnounceResult) {
    torrentTracker.message = lastAnnounceResult;
  }

  if (announceState === TRACKER_ANNOUNCE_STATE_ACTIVE) {
    torrentTracker.status = TorrentTrackerStatus.UPDATING;
  } else if (lastAnnounceSucceeded) {
    torrentTracker.status = TorrentTrackerStatus.WORKING;
  } else if (!hasAnnounced) {
    torrentTracker.status = TorrentTrackerStatus.NOT_CONTACTED;
  } else {
    torrentTracker.status = TorrentTrackerStatus.ERROR;
  }

  return torrentTracker;
};

export default {getTorrentStatus, processTorrentTracker};
