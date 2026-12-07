export enum TorrentTrackerType {
  HTTP = 1,
  UDP = 2,
  DHT = 3,
}

export enum TorrentTrackerStatus {
  NOT_CONTACTED = 0,
  WORKING = 1,
  UPDATING = 2,
  ERROR = 3,
}

export interface TorrentTracker {
  url: string;
  type: TorrentTrackerType;
  tier?: number;
  status?: TorrentTrackerStatus;
  seeds?: number;
  leechers?: number;
  downloads?: number;
  nextAnnounce?: number;
  message?: string;
}
