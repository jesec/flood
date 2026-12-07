import type {TorrentProperties} from '../../../../shared/types/Torrent';
import type {TransmissionTorrentProperties} from '../types/TransmissionTorrentsMethods';
import {TransmissionTorrentError, TransmissionTorrentStatus} from '../types/TransmissionTorrentsMethods';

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

export default {getTorrentStatus};
