import type {Operation} from 'fast-json-patch';

import type {ClientCapabilities} from '../schema/ClientCapabilities';
import type {Disks} from './DiskUsage';
import type {NotificationCount} from './Notification';
import type {Taxonomy} from './Taxonomy';
import type {TorrentList} from './Torrent';
import type {TransferHistory, TransferSummary} from './TransferData';

// type: data
export interface ClientCapabilitiesUpdate {
  capabilities: ClientCapabilities | null;
  categories: Array<string>;
  // Null means the inventory is unavailable. An empty list means there are no tags.
  tags: Array<string> | null;
}

export interface ServerEvents {
  CLIENT_CAPABILITIES_UPDATE: ClientCapabilitiesUpdate;
  CLIENT_CONNECTIVITY_STATUS_CHANGE: {
    isConnected: boolean;
  };
  DISK_USAGE_CHANGE: Disks;
  NOTIFICATION_COUNT_CHANGE: NotificationCount;
  TAXONOMY_FULL_UPDATE: Taxonomy;
  TAXONOMY_DIFF_CHANGE: Operation[];
  TORRENT_LIST_FULL_UPDATE: TorrentList;
  TORRENT_LIST_DIFF_CHANGE: Operation[];
  TRANSFER_HISTORY_FULL_UPDATE: TransferHistory;
  TRANSFER_SUMMARY_FULL_UPDATE: TransferSummary;
}
