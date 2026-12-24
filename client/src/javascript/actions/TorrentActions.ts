import axios, {CancelToken} from 'axios';
import download from 'js-file-download';

import FloodActions from '@client/actions/FloodActions';
import {confirmTorrentTags} from '@client/util/confirmTorrentTags';
import AlertStore from '@client/stores/AlertStore';
import ConfigStore from '@client/stores/ConfigStore';
import SettingStore from '@client/stores/SettingStore';
import UIStore from '@client/stores/UIStore';

import type {
  AddTorrentByFileOptions,
  AddTorrentByURLOptions,
  ReannounceTorrentsOptions,
  SetTorrentsCategoryOptions,
  SetTorrentsTagsOptions,
} from '@shared/schema/api/torrents';
import {
  CheckTorrentsOptions,
  ICreateTorrentOptions,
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
  TorrentAddResponse,
  TorrentMediainfoResponse,
} from '@shared/types/api/torrents';
import type {TorrentContent} from '@shared/types/TorrentContent';
import type {TorrentPeer} from '@shared/types/TorrentPeer';
import type {TorrentTracker} from '@shared/types/TorrentTracker';
import type {TorrentProperties} from '@shared/types/Torrent';

const {baseURI} = ConfigStore;

const emitRequestSentAlert = (count: number) => {
  AlertStore.add({
    id: 'alert.torrent.add.sent',
    count,
  });
};

const emitTorrentAddedAlert = (count: number) => {
  AlertStore.add({
    id: 'alert.torrent.add',
    type: 'success',
    count,
  });
};

const emitFailedToAddTorrentAlert = (count: number, tags?: string[]) => {
  if (tags?.length && SettingStore.clientCapabilities?.client === 'Deluge') {
    FloodActions.restartActivityStream();
  }
  AlertStore.add({
    id: 'alert.torrent.add.failed',
    type: 'error',
    count,
  });
};

const delugeLabelConfig = (allowCreate: boolean) =>
  allowCreate ? {headers: {'x-flood-create-deluge-label': 'true'}} : undefined;

const handleAddedTags = (tags: string[] | undefined, warning?: unknown) => {
  if (warning === 'true') {
    AlertStore.add({id: 'torrents.deluge.label.add.warning', type: 'error'});
    FloodActions.restartActivityStream();
    return;
  }
  if (tags?.length) {
    SettingStore.addClientTags(SettingStore.clientCapabilities?.tagLimit === 1 ? [tags[0].toLowerCase()] : tags);
  }
};

const TorrentActions = {
  addTorrentsByUrls: async (options: AddTorrentByURLOptions): Promise<void | false> => {
    const allowCreate = confirmTorrentTags(options.tags);
    if (allowCreate === null) {
      return false;
    }
    return axios
      .post<TorrentAddResponse>(`${baseURI}api/torrents/add-urls`, options, delugeLabelConfig(allowCreate))
      .then(
        ({data, headers}) => {
          handleAddedTags(options.tags, headers['x-flood-torrent-tag-warning']);
          if (options.category != null && options.category !== '') {
            SettingStore.addClientCategory(options.category);
          }

          if (data.length) {
            emitTorrentAddedAlert(data.length);
          } else {
            emitRequestSentAlert(options.urls.length);
          }
        },
        () => {
          emitFailedToAddTorrentAlert(options.urls.length, options.tags);
        },
      );
  },

  addTorrentsByFiles: async (options: AddTorrentByFileOptions): Promise<void | false> => {
    const allowCreate = confirmTorrentTags(options.tags);
    if (allowCreate === null) {
      return false;
    }
    return axios
      .post<TorrentAddResponse>(`${baseURI}api/torrents/add-files`, options, delugeLabelConfig(allowCreate))
      .then(
        ({data, headers}) => {
          handleAddedTags(options.tags, headers['x-flood-torrent-tag-warning']);
          if (options.category != null && options.category !== '') {
            SettingStore.addClientCategory(options.category);
          }

          if (data.length) {
            emitTorrentAddedAlert(data.length);
          } else {
            emitRequestSentAlert(options.files.length);
          }
        },
        () => {
          emitFailedToAddTorrentAlert(options.files.length, options.tags);
        },
      );
  },

  createTorrent: async (options: ICreateTorrentOptions): Promise<void | false> => {
    const allowCreate = confirmTorrentTags(options.tags);
    if (allowCreate === null) {
      return false;
    }
    return axios
      .post<Blob>(`${baseURI}api/torrents/create`, options, {
        responseType: 'blob',
        ...delugeLabelConfig(allowCreate),
      })
      .then(
        ({data, headers}) => {
          handleAddedTags(options.tags, headers['x-flood-torrent-tag-warning']);
          download(data, (options.name || `${Date.now()}`).concat('.torrent'));
          emitTorrentAddedAlert(1);
        },
        () => {
          emitFailedToAddTorrentAlert(1, options.tags);
        },
      );
  },

  deleteTorrents: (options: DeleteTorrentsOptions): Promise<void> =>
    axios.post(`${baseURI}api/torrents/delete`, options).then(
      () =>
        AlertStore.add({
          id: 'alert.torrent.remove',
          type: 'success',
          count: options.hashes.length,
        }),
      () =>
        AlertStore.add({
          id: 'alert.torrent.remove.failed',
          type: 'error',
          count: options.hashes.length,
        }),
    ),

  checkHash: (options: CheckTorrentsOptions): Promise<void> =>
    axios.post(`${baseURI}api/torrents/check-hash`, options).then(
      () => {
        // do nothing.
      },
      () => {
        // do nothing.
      },
    ),

  fetchMediainfo: (hash: TorrentProperties['hash'], cancelToken?: CancelToken): Promise<{output: string}> =>
    axios
      .get<TorrentMediainfoResponse>(`${baseURI}api/torrents/${hash}/mediainfo`, {cancelToken})
      .then<{output: string}>((res) => res.data),

  fetchTorrentContents: (hash: TorrentProperties['hash']): Promise<Array<TorrentContent> | null> =>
    axios.get<Array<TorrentContent>>(`${baseURI}api/torrents/${hash}/contents`).then(
      (res) => res.data,
      () => null,
    ),

  fetchTorrentPeers: (hash: TorrentProperties['hash']): Promise<Array<TorrentPeer> | null> =>
    axios.get<Array<TorrentPeer>>(`${baseURI}api/torrents/${hash}/peers`).then(
      (res) => res.data,
      () => null,
    ),

  fetchTorrentTrackers: (hash: TorrentProperties['hash']): Promise<Array<TorrentTracker> | null> =>
    axios.get<Array<TorrentTracker>>(`${baseURI}api/torrents/${hash}/trackers`).then(
      (res) => res.data,
      () => null,
    ),

  getTorrentContentsDataPermalink: (hash: TorrentProperties['hash'], indices: number[]): Promise<string> =>
    axios
      .get(`${ConfigStore.baseURI}api/torrents/${hash}/contents/${indices.join(',')}/token`)
      .then(
        (res) =>
          `${window.location.protocol}//${window.location.host}${
            ConfigStore.baseURI
          }api/torrents/${hash}/contents/${indices.join(',')}/data?token=${res.data}`,
      ),

  moveTorrents: (options: MoveTorrentsOptions): Promise<void> =>
    axios.post(`${baseURI}api/torrents/move`, options).then(
      () =>
        AlertStore.add({
          id: 'alert.torrent.move',
          type: 'success',
          count: options.hashes.length,
        }),
      () =>
        AlertStore.add({
          id: 'alert.torrent.move.failed',
          type: 'error',
          count: options.hashes.length,
        }),
    ),

  reannounce: (options: ReannounceTorrentsOptions): Promise<void> =>
    axios.post(`${baseURI}api/torrents/reannounce`, options).then(
      () => {
        // do nothing.
      },
      () => {
        // do nothing.
      },
    ),

  startTorrents: async (options: StartTorrentsOptions): Promise<void> => {
    if (options.hashes.length > 0) {
      return axios.post(`${baseURI}api/torrents/start`, options).then(
        () => {
          // do nothing.
        },
        () => {
          // do nothing.
        },
      );
    }
    return undefined;
  },

  stopTorrents: async (options: StopTorrentsOptions): Promise<void> => {
    if (options.hashes.length > 0) {
      return axios.post(`${baseURI}api/torrents/stop`, options).then(
        () => {
          // do nothing.
        },
        () => {
          // do nothing.
        },
      );
    }
    return undefined;
  },

  setInitialSeeding: (options: SetTorrentsInitialSeedingOptions): Promise<void> =>
    axios.patch(`${baseURI}api/torrents/initial-seeding`, options).then(
      () => {
        // do nothing.
      },
      () => {
        // do nothing.
      },
    ),

  setPriority: (options: SetTorrentsPriorityOptions): Promise<void> =>
    axios.patch(`${baseURI}api/torrents/priority`, options).then(
      () => {
        // do nothing.
      },
      () => {
        // do nothing.
      },
    ),

  setSequential: (options: SetTorrentsSequentialOptions): Promise<void> =>
    axios.patch(`${baseURI}api/torrents/sequential`, options).then(
      () => {
        // do nothing.
      },
      () => {
        // do nothing.
      },
    ),

  setFilePriority: (hash: TorrentProperties['hash'], options: SetTorrentContentsPropertiesOptions): Promise<void> =>
    axios.patch(`${baseURI}api/torrents/${hash}/contents`, options).then(
      () => {
        // do nothing.
      },
      () => {
        // do nothing.
      },
    ),

  setTags: (options: SetTorrentsTagsOptions, allowCreate = false): Promise<void> =>
    axios.patch(`${baseURI}api/torrents/tags`, options, delugeLabelConfig(allowCreate)).then(
      () => {
        handleAddedTags(options.tags);
        UIStore.handleSetTaxonomySuccess();
      },
      () => {
        if (SettingStore.clientCapabilities?.tagLimit === 1) {
          AlertStore.add({id: 'torrents.deluge.label.assignment.error', type: 'error'});
          FloodActions.restartActivityStream();
        }
      },
    ),

  setCategory: (options: SetTorrentsCategoryOptions): Promise<void> =>
    axios.patch(`${baseURI}api/torrents/category`, options).then(
      () => {
        SettingStore.addClientCategory(options.category);
        UIStore.handleSetCategorySuccess();
      },
      (error) => {
        AlertStore.add({
          id: 'alert.torrent.category.update.failed',
          type: 'error',
        });
        throw error;
      },
    ),

  setTorrentTrackersEnabled: (
    hash: TorrentProperties['hash'],
    options: SetTorrentTrackersEnabledOptions,
  ): Promise<void> =>
    axios.patch(`${baseURI}api/torrents/${hash}/trackers`, options).then(
      () => {
        // do nothing.
      },
      () =>
        AlertStore.add({
          id: 'alert.torrent.trackers.update.failed',
          type: 'error',
          count: options.indices.length,
        }),
    ),

  setTrackers: (options: SetTorrentsTrackersOptions): Promise<void> =>
    axios.patch(`${baseURI}api/torrents/trackers`, options).then(
      () => {
        // do nothing.
      },
      () => {
        // do nothing.
      },
    ),
};

export default TorrentActions;
