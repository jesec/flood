import type {
  AddTorrentByFileOptions,
  AddTorrentByURLOptions,
  ReannounceTorrentsOptions,
  SetTorrentsCategoryOptions,
  SetTorrentsTagsOptions,
} from '@shared/schema/api/torrents';
import type {UserInDatabase} from '@shared/schema/Auth';
import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';
import type {SetClientSettingsOptions} from '@shared/types/api/client';
import type {
  CheckTorrentsOptions,
  DeleteTorrentsOptions,
  MoveTorrentsOptions,
  SetTorrentContentsPropertiesOptions,
  SetTorrentsInitialSeedingOptions,
  SetTorrentsPriorityOptions,
  SetTorrentsSequentialOptions,
  SetTorrentsTrackersOptions,
  SetTorrentTrackersEnabledOptions,
  StartTorrentsOptions,
  StopTorrentsOptions,
} from '@shared/types/api/torrents';
import type {ClientSettings} from '@shared/types/ClientSettings';
import type {TorrentListSummary, TorrentProperties} from '@shared/types/Torrent';
import type {TorrentContent} from '@shared/types/TorrentContent';
import type {TorrentPeer} from '@shared/types/TorrentPeer';
import type {TorrentTracker} from '@shared/types/TorrentTracker';
import type {TransferSummary} from '@shared/types/TransferData';
import type TypedEmitter from 'typed-emitter';

import config from '../../config';
import type {ServiceInstances} from '.';
import BaseService from './BaseService';

type ClientGatewayServiceEvents = {
  CLIENT_CONNECTION_STATE_CHANGE: (isConnected: boolean) => void;
  PROCESS_TORRENT_LIST_START: () => void;
  PROCESS_TORRENT_LIST_END: (torrentListSummary: TorrentListSummary) => void;
  PROCESS_TORRENT: (torrentProperties: TorrentProperties) => void;
};

export interface AddTorrentTagOptions {
  allowCreateLabel?: boolean;
  bestEffort?: boolean;
  onTagError?: (error: unknown) => void;
}

export interface ClientGatewayService extends TypedEmitter<ClientGatewayServiceEvents> {
  errorCount: number;
  retryTimer?: NodeJS.Timeout | null;

  /**
   * Adds torrents by file
   *
   * @param options - An object of options...
   * @return - Resolves with an array of hashes of added torrents or rejects with error.
   */
  addTorrentsByFile(options: Required<AddTorrentByFileOptions>, tagOptions?: AddTorrentTagOptions): Promise<string[]>;

  /**
   * Adds torrents by URL
   *
   * @param options - An object of options...
   * @return - Resolves with an array of hashes of added torrents or rejects with error.
   */
  addTorrentsByURL(options: Required<AddTorrentByURLOptions>, tagOptions?: AddTorrentTagOptions): Promise<string[]>;

  /**
   * Checks torrents
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  checkTorrents({hashes}: CheckTorrentsOptions): Promise<void>;

  /**
   * Gets the list of contents of a torrent.
   *
   * @param hash - Hash of torrent
   * @return - Resolves with TorrentContentTree or rejects with error.
   */
  getTorrentContents(hash: TorrentProperties['hash']): Promise<Array<TorrentContent>>;

  /**
   * Gets the list of peers of a torrent.
   *
   * @param hash - Hash of torrent
   * @return - Resolves with an array of TorrentPeer or rejects with error.
   */
  getTorrentPeers(hash: TorrentProperties['hash']): Promise<Array<TorrentPeer>>;

  /**
   * Gets the list of trackers of a torrent.
   *
   * @param hash - Hash of torrent
   * @return - Resolves with an array of TorrentTracker or rejects with error.
   */
  getTorrentTrackers(hash: TorrentProperties['hash']): Promise<Array<TorrentTracker>>;

  /**
   * Moves torrents to specified destination path.
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  moveTorrents(options: MoveTorrentsOptions): Promise<void>;

  /**
   * Reannounces torrents to trackers
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  reannounceTorrents({hashes}: ReannounceTorrentsOptions): Promise<void>;

  /**
   * Removes torrents. Optionally deletes data of torrents.
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  removeTorrents(options: DeleteTorrentsOptions): Promise<void>;

  /**
   * Sets initial seeding mode of torrents
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  setTorrentsInitialSeeding(options: SetTorrentsInitialSeedingOptions): Promise<void>;

  /**
   * Sets priority of torrents
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  setTorrentsPriority(options: SetTorrentsPriorityOptions): Promise<void>;

  /**
   * Sets sequential mode of torrents
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  setTorrentsSequential(options: SetTorrentsSequentialOptions): Promise<void>;

  /**
   * Sets tags of torrents
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  setTorrentsTags(options: SetTorrentsTagsOptions, allowCreateLabel?: boolean): Promise<void>;

  /**
   * Sets category of torrents
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  setTorrentsCategory(options: SetTorrentsCategoryOptions): Promise<void>;

  /**
   * Sets trackers of torrents
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  setTorrentsTrackers(options: SetTorrentsTrackersOptions): Promise<void>;

  /**
   * Enables or disables trackers of a torrent
   *
   * @param hash - Hash of the torrent.
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  setTorrentTrackersEnabled(hash: string, options: SetTorrentTrackersEnabledOptions): Promise<void>;

  /**
   * Sets priority of contents of a torrent
   *
   * @param hash - Hash of the torrent.
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  setTorrentContentsPriority(hash: string, options: SetTorrentContentsPropertiesOptions): Promise<void>;

  /**
   * Starts torrents
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  startTorrents(options: StartTorrentsOptions): Promise<void>;

  /**
   * Stops torrents
   *
   * @param options - An object of options...
   * @return - Rejects with error.
   */
  stopTorrents(options: StopTorrentsOptions): Promise<void>;

  /**
   * Fetches the list of torrents
   *
   * @return - Resolves with TorrentListSummary or rejects with error.
   */
  fetchTorrentList(): Promise<TorrentListSummary>;

  /**
   * Fetches the transfer summary
   *
   * @return - Resolves with TransferSummary or rejects with error.
   */
  fetchTransferSummary(): Promise<TransferSummary>;

  /**
   * Gets session directory (where .torrent files are stored) of the torrent client
   *
   * @return - Resolves with path of session directory or rejects with error.
   */
  getClientSessionDirectory(): Promise<{path: string; case: 'lower' | 'upper'}>;

  /**
   * Gets settings of the torrent client
   *
   * @return - Resolves with ClientSettings or rejects with error.
   */
  getClientSettings(): Promise<ClientSettings>;

  /**
   * Gets the capabilities of the connected client instance
   *
   * @param refresh Recheck capabilities that can change while the client is connected.
   * @return - Resolves with ClientCapabilities or rejects with error.
   */
  getCapabilities(refresh?: boolean): Promise<ClientCapabilities>;

  /**
   * Gets the complete list of categories known to the client
   *
   * @return - Resolves with category names or rejects with error.
   */
  getCategories(): Promise<Array<string>>;

  /**
   * Get all configured tags, including those assigned to no torrents.
   *
   * @return The full list or null if the client has no separate tag list.
   */
  getTags(): Promise<Array<string> | null>;

  /**
   * Sets settings of the torrent client
   *
   * @param settings - Settings to be set.
   * @return - Rejects with error.
   */
  setClientSettings(settings: SetClientSettingsOptions): Promise<void>;

  testGateway(): Promise<void>;

  destroyTimer(): void;
  destroy(drop: boolean): Promise<void>;
  startTimer(): void;
  processClientRequestSuccess: <T>(response: T) => T;
  processClientRequestError: (error: Error) => never;
  user: UserInDatabase;
  services?: ServiceInstances;
  updateServices(service?: ServiceInstances): void;
  updateUser(user: UserInDatabase): void;
  onServicesUpdated: () => void;
}

abstract class BaseClientGatewayService extends BaseService<ClientGatewayServiceEvents> {
  errorCount = 0;
  retryTimer?: NodeJS.Timeout | null = null;
  protected readonly hasDynamicCapabilities: boolean = false;
  private capabilitiesPromise: Promise<ClientCapabilities> | null = null;

  destroyTimer() {
    if (this.retryTimer != null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  destroy(drop: boolean) {
    this.destroyTimer();
    this.retryTimer = undefined;
    this.capabilitiesPromise = null;

    return super.destroy(drop);
  }

  startTimer() {
    if (this.retryTimer === null) {
      this.retryTimer = setTimeout(() => {
        this.errorCount += 1;
        this.destroyTimer();
        this.testGateway().catch(() => undefined);
      }, config.torrentClientPollInterval * this.errorCount);
    }
  }

  processClientRequestSuccess = <T>(response: T): T => {
    this.destroyTimer();

    if (this.errorCount !== 0) {
      this.errorCount = 0;
      this.capabilitiesPromise = null;
      this.emit('CLIENT_CONNECTION_STATE_CHANGE', true);
    }

    return response;
  };

  processClientRequestError = (error: Error) => {
    if (this.errorCount === 0) {
      this.errorCount += 1;
      this.emit('CLIENT_CONNECTION_STATE_CHANGE', false);
    }

    this.startTimer();

    throw error;
  };

  async getCapabilities(refresh = false): Promise<ClientCapabilities> {
    if (refresh && this.hasDynamicCapabilities) {
      this.capabilitiesPromise = null;
    }
    this.capabilitiesPromise ??= this.resolveCapabilities().catch((error: unknown) => {
      this.capabilitiesPromise = null;
      throw error;
    });

    return this.capabilitiesPromise;
  }

  // Clients without a separate tag list rely on the tags attached to torrents.
  async getTags(): Promise<Array<string> | null> {
    return null;
  }

  protected abstract resolveCapabilities(): Promise<ClientCapabilities>;

  abstract testGateway(): Promise<void>;
}

export default BaseClientGatewayService;
