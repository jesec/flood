import fs from 'node:fs';
import path from 'node:path';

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
import type {TorrentProperties} from '@shared/types/Torrent';
import type {TorrentContent} from '@shared/types/TorrentContent';
import type {TorrentPeer} from '@shared/types/TorrentPeer';
import {type TorrentTracker, TorrentTrackerStatus, TorrentTrackerType} from '@shared/types/TorrentTracker';
import type {TransferSummary} from '@shared/types/TransferData';
import parseTorrent from 'parse-torrent';

import {TorrentPriority} from '../../../shared/types/Torrent';
import {TorrentContentPriority} from '../../../shared/types/TorrentContent';
import {getTempPath} from '../../models/TemporaryStorage';
import ClientGatewayService from '../../services/clientGatewayService';
import {fetchUrls} from '../../util/fetchUtil';

const defaultClientSettings: ClientSettings = {
  dht: false,
  dhtPort: 0,
  directoryDefault: '',
  networkHttpMaxOpen: 0,
  networkLocalAddress: [],
  networkMaxOpenFiles: 0,
  networkPortOpen: true,
  networkPortRandom: false,
  networkPortRange: '',
  piecesHashOnCompletion: false,
  piecesMemoryMax: 0,
  protocolPex: false,
  throttleGlobalDownSpeed: 0,
  throttleGlobalUpSpeed: 0,
  throttleMaxPeersNormal: 0,
  throttleMaxPeersSeed: 0,
  throttleMaxDownloads: 0,
  throttleMaxDownloadsGlobal: 0,
  throttleMaxUploads: 0,
  throttleMaxUploadsGlobal: 0,
  throttleMinPeersNormal: 0,
  throttleMinPeersSeed: 0,
  trackersNumWant: 0,
};

type MockTorrent = {
  properties: TorrentProperties;
  contents: Array<TorrentContent>;
  disabledTrackers: Set<number>;
};

export const mockCapabilities: ClientCapabilities = {
  client: 'rTorrent',
  tags: true,
  initialSeeding: true,
  sequential: true,
  torrentPriority: 'levels',
  filePriority: true,
  add: {url: true, magnet: true, basePath: true},
  move: {files: true, checkHash: true, basePath: true},
  trackers: {toggle: true, remove: true},
  clientSettings: Object.keys(defaultClientSettings) as Array<keyof ClientSettings>,
};

class MockClientGatewayService extends ClientGatewayService {
  static create(user: UserInDatabase) {
    return new MockClientGatewayService(user);
  }

  private torrents = new Map<string, MockTorrent>();
  private clientSettings: ClientSettings = {...defaultClientSettings};
  private sessionDirectory: string;

  constructor(user: UserInDatabase) {
    super(user);

    this.sessionDirectory = getTempPath('mock-session');
    fs.mkdirSync(this.sessionDirectory, {recursive: true});
  }

  private getTorrentRecord(hash: TorrentProperties['hash']) {
    return this.torrents.get(hash.toUpperCase());
  }

  private createTorrentProperties(
    hash: string,
    name: string,
    contents: Array<TorrentContent>,
    options: {
      comment: string;
      directory: string;
      isPrivate: boolean;
      isCompleted: boolean;
      isInitialSeeding: boolean;
      isSequential: boolean;
      start: boolean;
      tags: Array<string>;
      category: string;
    },
  ): TorrentProperties {
    const {comment, directory, isPrivate, isCompleted, isInitialSeeding, isSequential, start, tags, category} = options;
    const sizeBytes = contents.reduce((sum, content) => sum + content.sizeBytes, 0);
    const now = Math.floor(Date.now() / 1000);

    return {
      bytesDone: isCompleted ? sizeBytes : 0,
      category,
      comment,
      dateActive: 0,
      dateAdded: now,
      dateCreated: now,
      dateFinished: isCompleted ? now : 0,
      directory,
      downRate: 0,
      downTotal: 0,
      eta: -1,
      hash,
      isInitialSeeding,
      isPrivate,
      isSequential,
      message: '',
      name,
      peersConnected: 0,
      peersTotal: 0,
      percentComplete: isCompleted ? 100 : 0,
      priority: TorrentPriority.NORMAL,
      ratio: 0,
      seedsConnected: 0,
      seedsTotal: 0,
      selectedSizeBytes: sizeBytes,
      sizeBytes,
      status: start ? (isCompleted ? ['seeding', 'complete'] : ['downloading']) : ['stopped', 'inactive'],
      tags,
      trackerURIs: [],
      upRate: 0,
      upTotal: 0,
    };
  }

  private async addTorrent(
    file: Buffer,
    destination: string,
    tags: Array<string>,
    category: string,
    isBasePath: boolean,
    isCompleted: boolean,
    start: boolean,
    isInitialSeeding: boolean,
    isSequential: boolean,
  ): Promise<string> {
    const torrent = await parseTorrent(file);
    const hash = (torrent.infoHash as string).toUpperCase();
    const name = torrent.name as string;
    const files =
      torrent.files && torrent.files.length > 0
        ? torrent.files
        : [{path: name, length: (torrent as {length?: number}).length ?? 0}];

    const pathPrefix = `${name}/`;
    const contents: Array<TorrentContent> = files.map((entry, index) => ({
      index,
      path: isBasePath && entry.path.startsWith(pathPrefix) ? entry.path.slice(pathPrefix.length) : entry.path,
      filename: entry.path.split('/').pop() || '',
      percentComplete: isCompleted ? 100 : 0,
      priority: TorrentContentPriority.NORMAL,
      sizeBytes: entry.length,
    }));

    const properties = this.createTorrentProperties(hash, name, contents, {
      comment: torrent.comment || '',
      directory: destination,
      isPrivate: Boolean(torrent.private),
      isCompleted,
      isInitialSeeding,
      isSequential,
      start,
      tags,
      category,
    });

    this.torrents.set(hash, {properties, contents, disabledTrackers: new Set()});
    fs.mkdirSync(this.sessionDirectory, {recursive: true});
    fs.writeFileSync(path.join(this.sessionDirectory, `${hash}.torrent`), file);

    return hash;
  }

  async addTorrentsByFile({
    files,
    destination,
    tags,
    category,
    isBasePath,
    isCompleted,
    isSequential,
    isInitialSeeding,
    start,
  }: Required<AddTorrentByFileOptions>): Promise<string[]> {
    const hashes: Array<string> = [];

    for (const file of files) {
      hashes.push(
        await this.addTorrent(
          Buffer.from(file, 'base64'),
          destination,
          tags,
          category,
          isBasePath,
          isCompleted,
          start,
          isInitialSeeding,
          isSequential,
        ),
      );
    }

    return hashes;
  }

  async addTorrentsByURL({
    urls,
    cookies,
    destination,
    tags,
    category,
    isBasePath,
    isCompleted,
    isSequential,
    isInitialSeeding,
    start,
  }: Required<AddTorrentByURLOptions>): Promise<string[]> {
    const {files} = await fetchUrls(urls, cookies);

    return this.addTorrentsByFile({
      files: files.map((file) => file.toString('base64')),
      destination,
      tags,
      category,
      isBasePath,
      isCompleted,
      isSequential,
      isInitialSeeding,
      start,
    });
  }

  async checkTorrents(_options: CheckTorrentsOptions): Promise<void> {}

  async getTorrentContents(hash: TorrentProperties['hash']): Promise<Array<TorrentContent>> {
    return this.getTorrentRecord(hash)?.contents ?? [];
  }

  async getTorrentPeers(_hash: TorrentProperties['hash']): Promise<Array<TorrentPeer>> {
    return [];
  }

  async getTorrentTrackers(hash: TorrentProperties['hash']): Promise<Array<TorrentTracker>> {
    const record = this.getTorrentRecord(hash);
    if (record == null) {
      return [];
    }

    return record.properties.trackerURIs.map((url, index) => ({
      url,
      type: TorrentTrackerType.HTTP,
      tier: index,
      status: TorrentTrackerStatus.WORKING,
      seeds: 100 + index,
      leechers: 10 + index,
      downloads: 1000 + index,
      message: `Tracker ${index} is working`,
      isEnabled: !record.disabledTrackers.has(index),
    }));
  }

  async moveTorrents({hashes, destination, moveFiles, isBasePath}: MoveTorrentsOptions): Promise<void> {
    for (const hash of hashes) {
      const record = this.getTorrentRecord(hash);
      if (record == null) {
        continue;
      }

      const targetDirectory = isBasePath ? destination : path.join(destination, record.properties.name);

      if (moveFiles) {
        for (const content of record.contents) {
          const source = path.join(record.properties.directory, content.path);
          const target = path.join(targetDirectory, content.path);

          if (fs.existsSync(source)) {
            fs.mkdirSync(path.dirname(target), {recursive: true});
            fs.renameSync(source, target);
          }
        }
      }

      record.properties.directory = targetDirectory;
      this.torrents.set(hash.toUpperCase(), record);
    }
  }

  async reannounceTorrents(_options: ReannounceTorrentsOptions): Promise<void> {}

  async removeTorrents({hashes}: DeleteTorrentsOptions): Promise<void> {
    for (const hash of hashes) {
      this.torrents.delete(hash.toUpperCase());
    }
  }

  async setTorrentsInitialSeeding({hashes, isInitialSeeding}: SetTorrentsInitialSeedingOptions): Promise<void> {
    for (const hash of hashes) {
      const record = this.getTorrentRecord(hash);
      if (record != null) {
        record.properties.isInitialSeeding = isInitialSeeding;
      }
    }
  }

  async setTorrentsPriority({hashes, priority}: SetTorrentsPriorityOptions): Promise<void> {
    for (const hash of hashes) {
      const record = this.getTorrentRecord(hash);
      if (record != null) {
        record.properties.priority = priority;
      }
    }
  }

  async setTorrentsSequential({hashes, isSequential}: SetTorrentsSequentialOptions): Promise<void> {
    for (const hash of hashes) {
      const record = this.getTorrentRecord(hash);
      if (record != null) {
        record.properties.isSequential = isSequential;
      }
    }
  }

  async setTorrentsTags({hashes, tags}: SetTorrentsTagsOptions): Promise<void> {
    for (const hash of hashes) {
      const record = this.getTorrentRecord(hash);
      if (record != null) {
        record.properties.tags = tags;
      }
    }
  }

  async setTorrentsCategory({hashes, category}: SetTorrentsCategoryOptions): Promise<void> {
    for (const hash of hashes) {
      const record = this.getTorrentRecord(hash);
      if (record != null) {
        record.properties.category = category;
      }
    }
  }

  async getTags(): Promise<Array<string>> {
    return ['unused'];
  }

  async getCategories(): Promise<Array<string>> {
    const categories = new Set<string>();
    for (const record of this.torrents.values()) {
      if (record.properties.category !== '') {
        categories.add(record.properties.category);
      }
    }
    return [...categories].sort();
  }

  async setTorrentsTrackers({hashes, trackers}: SetTorrentsTrackersOptions): Promise<void> {
    for (const hash of hashes) {
      const record = this.getTorrentRecord(hash);
      if (record != null) {
        record.properties.trackerURIs = trackers;
        record.disabledTrackers.clear();
      }
    }
  }

  async setTorrentTrackersEnabled(hash: string, {indices, isEnabled}: SetTorrentTrackersEnabledOptions): Promise<void> {
    const record = this.getTorrentRecord(hash);
    if (record == null) {
      return;
    }

    for (const index of indices) {
      if (isEnabled) {
        record.disabledTrackers.delete(index);
      } else {
        record.disabledTrackers.add(index);
      }
    }
  }

  async setTorrentContentsPriority(
    hash: string,
    {indices, priority}: SetTorrentContentsPropertiesOptions,
  ): Promise<void> {
    const record = this.getTorrentRecord(hash);
    if (record == null) {
      return;
    }

    for (const content of record.contents) {
      if (indices.includes(content.index)) {
        content.priority = priority;
      }
    }
  }

  async startTorrents({hashes}: StartTorrentsOptions): Promise<void> {
    for (const hash of hashes) {
      const record = this.getTorrentRecord(hash);
      if (record != null) {
        record.properties.status =
          record.properties.percentComplete === 100 ? ['seeding', 'complete'] : ['downloading'];
      }
    }
  }

  async stopTorrents({hashes}: StopTorrentsOptions): Promise<void> {
    for (const hash of hashes) {
      const record = this.getTorrentRecord(hash);
      if (record != null) {
        record.properties.status = ['stopped', 'inactive'];
      }
    }
  }

  async fetchTorrentList() {
    return {
      id: Date.now(),
      torrents: Object.fromEntries(
        Array.from(this.torrents.entries()).map(([hash, record]) => [hash, {...record.properties}]),
      ),
    };
  }

  async fetchTransferSummary(): Promise<TransferSummary> {
    return {downRate: 0, downTotal: 0, upRate: 0, upTotal: 0};
  }

  async getClientSessionDirectory(): Promise<{path: string; case: 'lower' | 'upper'}> {
    return {path: this.sessionDirectory, case: 'upper'};
  }

  protected async resolveCapabilities(): Promise<ClientCapabilities> {
    return mockCapabilities;
  }

  async getClientSettings(): Promise<ClientSettings> {
    return {...this.clientSettings};
  }

  async setClientSettings(settings: SetClientSettingsOptions): Promise<void> {
    this.clientSettings = Object.assign(this.clientSettings, settings);
  }

  async testGateway(): Promise<void> {}
}

export default MockClientGatewayService;
