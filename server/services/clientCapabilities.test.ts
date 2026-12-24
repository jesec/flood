import type {UserInDatabase} from '@shared/schema/Auth';
import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';
import type {DelugeConnectionSettings} from '@shared/schema/ClientConnectionSettings';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import {describe, expect, it, vi} from 'vitest';

import {TorrentPriority} from '../../shared/types/Torrent';
import Users from '../models/Users';
import {delugeCapabilities} from './Deluge/capabilities';
import DelugeClientGatewayService from './Deluge/clientGatewayService';
import DelugeClientRequestManager from './Deluge/clientRequestManager';
import {neptuneCapabilities} from './Neptune/capabilities';
import NeptuneClientGatewayService from './Neptune/clientGatewayService';
import {qBittorrentCapabilities} from './qBittorrent/capabilities';
import {resolveRTorrentCapabilities, rTorrentCapabilities} from './rTorrent/capabilities';
import {resolveTransmissionCapabilities, transmissionCapabilities} from './Transmission/capabilities';
import TransmissionClientGatewayService from './Transmission/clientGatewayService';
import type TransmissionClientRequestManager from './Transmission/clientRequestManager';

vi.mock('./Deluge/clientRequestManager');

const labelMethods = ['label.get_labels', 'label.add', 'label.set_torrent'];
const addOptions = {
  destination: '/downloads',
  tags: [],
  category: '',
  isBasePath: false,
  isCompleted: false,
  isInitialSeeding: false,
  isSequential: false,
  start: true,
};

const createDeluge = (methods = labelMethods) => {
  const connection: DelugeConnectionSettings = {
    client: 'Deluge',
    type: 'rpc',
    version: 1,
    host: 'localhost',
    port: 58846,
    username: 'test',
    password: '',
  };
  const rpc = vi.mocked(new DelugeClientRequestManager(connection));
  rpc.daemonGetMethodList.mockResolvedValue(methods);
  rpc.coreGetEnabledPlugins.mockResolvedValue(['Label']);
  rpc.labelGetLabels.mockResolvedValue([]);
  rpc.coreAddTorrentFile.mockResolvedValue('filehash');
  rpc.coreAddTorrentMagnet.mockResolvedValue('magnethash');
  const gateway = new DelugeClientGatewayService({...Users.getConfigUser(), client: connection}, rpc);
  return {gateway, rpc};
};

describe('client capabilities', () => {
  it('declares Deluge capabilities', () => {
    expect(delugeCapabilities).toMatchObject({
      client: 'Deluge',
      tags: false,
      initialSeeding: true,
      sequential: true,
      torrentPriority: 'none',
      filePriority: true,
      add: {url: true, magnet: true, basePath: false},
      move: {files: false, checkHash: false, basePath: false},
      trackers: {toggle: false, remove: true},
    });
  });

  it('detects Deluge Label on that connection without reading the label list', async () => {
    const enabled = createDeluge();
    const disabled = createDeluge([]);
    await expect(enabled.gateway.getCapabilities()).resolves.toEqual({...delugeCapabilities, tags: true});
    await expect(disabled.gateway.getCapabilities()).resolves.toEqual(delugeCapabilities);
    expect(enabled.rpc.labelGetLabels).not.toHaveBeenCalled();
  });

  it.each(labelMethods)('requires the Deluge RPC method %s', async (missing) => {
    const {gateway, rpc} = createDeluge(labelMethods.filter((method) => method !== missing));
    await expect(gateway.getCapabilities()).resolves.toEqual(delugeCapabilities);
    await expect(gateway.getNativeLabels()).rejects.toThrow('Deluge does not support tags.');
    expect(rpc.labelGetLabels).not.toHaveBeenCalled();
    expect(rpc.coreGetEnabledPlugins).not.toHaveBeenCalled();
  });

  it('rechecks Deluge support after a discovery failure or a plugin toggle', async () => {
    const {gateway, rpc} = createDeluge();
    rpc.daemonGetMethodList.mockRejectedValueOnce(new Error('Discovery failed'));
    await expect(gateway.getCapabilities()).resolves.toEqual(delugeCapabilities);
    await expect(gateway.getCapabilities(true)).resolves.toMatchObject({tags: true});
    rpc.coreGetEnabledPlugins.mockResolvedValue([]);
    await expect(gateway.getCapabilities(true)).resolves.toMatchObject({tags: false});
    await expect(gateway.getNativeLabels()).rejects.toThrow('Deluge does not support tags.');
    expect(rpc.labelGetLabels).not.toHaveBeenCalled();
    rpc.coreGetEnabledPlugins.mockRejectedValue(new Error('Plugin state unavailable'));
    await expect(gateway.getCapabilities(true)).resolves.toMatchObject({tags: false});
  });

  it('declares Neptune capabilities', () => {
    expect(neptuneCapabilities).toMatchObject({
      client: 'Neptune',
      tags: true,
      initialSeeding: false,
      sequential: false,
      torrentPriority: 'none',
      filePriority: false,
      add: {url: false, magnet: false, basePath: true},
      move: {files: false, checkHash: false, basePath: false},
      trackers: {toggle: false, remove: true},
    });
  });

  it('declares qBittorrent capabilities', () => {
    expect(qBittorrentCapabilities).toMatchObject({
      client: 'qBittorrent',
      tags: true,
      categories: true,
      initialSeeding: true,
      sequential: true,
      torrentPriority: 'queue',
      filePriority: true,
      add: {url: true, magnet: true, basePath: true},
      move: {files: false, checkHash: false, basePath: false},
      trackers: {toggle: false, remove: true},
    });
  });

  it('declares rTorrent capabilities', () => {
    expect(rTorrentCapabilities).toMatchObject({
      client: 'rTorrent',
      tags: true,
      initialSeeding: true,
      sequential: true,
      torrentPriority: 'levels',
      filePriority: true,
      add: {url: true, magnet: false, basePath: true},
      move: {files: true, checkHash: true, basePath: true},
      trackers: {toggle: true, remove: false},
    });
  });

  it('detects rTorrent sequential download support from the method list', () => {
    expect(resolveRTorrentCapabilities({methodList: [], clientSetting: {}}).sequential).toBe(false);

    expect(
      resolveRTorrentCapabilities({
        methodList: ['d.down.sequential.set'],
        clientSetting: {},
      }).sequential,
    ).toBe(true);
  });

  it('declares Transmission capabilities', () => {
    expect(transmissionCapabilities).toMatchObject({
      client: 'Transmission',
      initialSeeding: false,
      sequential: false,
      torrentPriority: 'bandwidth',
      filePriority: true,
      add: {url: true, magnet: true, basePath: false},
      move: {files: true, checkHash: false, basePath: false},
      trackers: {toggle: false, remove: true},
    });
  });

  it('detects Transmission label support from the RPC version', () => {
    expect(resolveTransmissionCapabilities(undefined).tags).toBe(false);
    expect(resolveTransmissionCapabilities(15).tags).toBe(false);
    expect(resolveTransmissionCapabilities(16).tags).toBe(true);
    expect(resolveTransmissionCapabilities(17).tags).toBe(true);
  });

  it('declares category support only for qBittorrent', () => {
    expect(qBittorrentCapabilities.categories).toBe(true);
    expect(delugeCapabilities.categories).toBeUndefined();
    expect(neptuneCapabilities.categories).toBeUndefined();
    expect(rTorrentCapabilities.categories).toBeUndefined();
    expect(transmissionCapabilities.categories).toBeUndefined();
  });

  it('rejects unsupported operations instead of silently succeeding', async () => {
    const {gateway: deluge} = createDeluge([]);

    await expect(deluge.setTorrentsTags({hashes: ['HASH'], tags: []})).rejects.toThrow('Deluge does not support tags.');
    await expect(deluge.setTorrentsCategory({hashes: ['HASH'], category: 'movies'})).rejects.toThrow(
      'Deluge does not support categories.',
    );
    await expect(deluge.getCategories()).resolves.toEqual([]);
    await expect(deluge.setTorrentsPriority({hashes: ['HASH'], priority: TorrentPriority.NORMAL})).rejects.toThrow(
      'Deluge does not support torrent priority.',
    );
    await expect(deluge.setTorrentTrackersEnabled()).rejects.toThrow(
      'Deluge does not support enabling or disabling trackers.',
    );

    const neptune = new NeptuneClientGatewayService({
      client: {client: 'Neptune', type: 'rpc', version: 1, url: 'http://127.0.0.1:1', token: 'token'},
    } as UserInDatabase);

    await expect(neptune.setTorrentsPriority({hashes: ['HASH'], priority: TorrentPriority.NORMAL})).rejects.toThrow(
      'Neptune does not support torrent priority.',
    );
    await expect(neptune.setTorrentsCategory({hashes: ['HASH'], category: 'movies'})).rejects.toThrow(
      'Neptune does not support categories.',
    );
    await expect(neptune.getCategories()).resolves.toEqual([]);
    await expect(neptune.setTorrentTrackersEnabled()).rejects.toThrow(
      'Neptune does not support enabling or disabling trackers.',
    );

    const transmission = new TransmissionClientGatewayService(
      {} as UserInDatabase,
      {} as TransmissionClientRequestManager,
    );
    await expect(transmission.setTorrentsCategory({hashes: ['HASH'], category: 'movies'})).rejects.toThrow(
      'Transmission does not support categories.',
    );
    await expect(transmission.getCategories()).resolves.toEqual([]);
  });

  it('caches capabilities per connection and recomputes after a reconnect', async () => {
    const {gateway: deluge} = createDeluge();
    const resolve = vi.spyOn(
      deluge as unknown as {resolveCapabilities: () => Promise<ClientCapabilities>},
      'resolveCapabilities',
    );

    await deluge.getCapabilities();
    await deluge.getCapabilities();
    expect(resolve).toHaveBeenCalledTimes(1);

    deluge.errorCount = 1;
    deluge.processClientRequestSuccess(undefined);
    await deluge.getCapabilities();
    expect(resolve).toHaveBeenCalledTimes(2);
  });
});

describe('Deluge native labels', () => {
  it('lists current labels independently of torrent status, including unused labels', async () => {
    const {gateway, rpc} = createDeluge();
    await expect(gateway.getNativeLabels()).resolves.toEqual([]);
    rpc.labelGetLabels.mockResolvedValue(['movies', 'unused']);
    await expect(gateway.getNativeLabels()).resolves.toEqual(['movies', 'unused']);
    expect(rpc.coreGetTorrentsStatus).not.toHaveBeenCalled();
  });

  it('reports label list failures without changing the capabilities', async () => {
    const {gateway, rpc} = createDeluge();
    rpc.labelGetLabels.mockRejectedValue(new Error('Label inventory unavailable'));
    await expect(gateway.getNativeLabels()).rejects.toThrow('Label inventory unavailable');
    await expect(gateway.getCapabilities(true)).resolves.toMatchObject({tags: true});
    await expect(gateway.setTorrentsTags({hashes: ['A'], tags: ['movies']}, true)).rejects.toThrow(
      'Label inventory unavailable',
    );
    expect(rpc.labelAdd).not.toHaveBeenCalled();
    expect(rpc.labelSetTorrent).not.toHaveBeenCalled();
  });

  it('maps labels and leaves torrents untagged when Deluge omits the plugin field', async () => {
    const {gateway, rpc} = createDeluge([]);
    const status = {
      active_time: 20,
      comment: '',
      download_location: '/downloads',
      download_payload_rate: 0,
      eta: 0,
      finished_time: 0,
      message: '',
      name: 'Example',
      num_peers: 0,
      num_seeds: 0,
      private: false,
      progress: 100,
      ratio: 1,
      sequential_download: false,
      state: 'Seeding' as const,
      super_seeding: false,
      time_added: 1,
      total_done: 100,
      total_payload_download: 100,
      total_payload_upload: 100,
      total_peers: 0,
      total_size: 100,
      total_seeds: 0,
      tracker_host: '',
      upload_payload_rate: 0,
    };
    vi.mocked(rpc.coreGetTorrentsStatus<keyof typeof status | 'label'>).mockResolvedValue({
      a: {...status, label: 'movies'},
      b: {...status, label: ''},
      c: status,
    });
    const transfer = {
      'net.recv_payload_bytes': 100,
      'net.sent_payload_bytes': 200,
      payload_download_rate: 3,
      payload_upload_rate: 4,
    };
    vi.mocked(rpc.coreGetSessionStatus<keyof typeof transfer>).mockResolvedValue(transfer);

    await expect(gateway.fetchTorrentList()).resolves.toMatchObject({
      torrents: {A: {tags: ['movies']}, B: {tags: []}, C: {tags: []}},
    });
    expect(rpc.coreGetTorrentsStatus).toHaveBeenCalledWith(expect.arrayContaining(['label']));
    await expect(gateway.fetchTransferSummary()).resolves.toEqual({
      downRate: 3,
      downTotal: 100,
      upRate: 4,
      upTotal: 200,
    });
    expect(rpc.daemonGetMethodList).not.toHaveBeenCalled();
  });

  it.each([[['movies', 'tv']], [['tv shows']], [['bad/name']], [['tv\n']], [['']]])(
    'rejects invalid labels %j',
    async (tags) => {
      const {gateway, rpc} = createDeluge();
      await expect(gateway.setTorrentsTags({hashes: ['A'], tags}, true)).rejects.toThrow('Deluge supports one label');
      expect(rpc.labelAdd).not.toHaveBeenCalled();
      expect(rpc.labelSetTorrent).not.toHaveBeenCalled();
    },
  );

  it('assigns and replaces a label in bulk, then clears it without relisting labels', async () => {
    const {gateway, rpc} = createDeluge();
    rpc.labelGetLabels.mockResolvedValue(['movies', 'tv_shows-1.2']);
    const hashes = ['A', 'B'];

    await gateway.setTorrentsTags({hashes, tags: ['Movies']});
    await gateway.setTorrentsTags({hashes, tags: ['TV_Shows-1.2']});
    await gateway.setTorrentsTags({hashes, tags: []});

    expect(rpc.labelSetTorrent.mock.calls).toEqual([
      ['A', 'movies'],
      ['B', 'movies'],
      ['A', 'tv_shows-1.2'],
      ['B', 'tv_shows-1.2'],
      ['A', ''],
      ['B', ''],
    ]);
    expect(rpc.labelGetLabels).toHaveBeenCalledTimes(2);
    expect(rpc.labelAdd).not.toHaveBeenCalled();
  });

  it('creates a missing label only after confirmation', async () => {
    const {gateway, rpc} = createDeluge();
    const request = {hashes: ['A'], tags: ['Movies']};

    await expect(gateway.setTorrentsTags(request)).rejects.toThrow('Confirm creation');
    expect(rpc.labelAdd).not.toHaveBeenCalled();
    expect(rpc.labelSetTorrent).not.toHaveBeenCalled();
    await gateway.setTorrentsTags(request, true);
    expect(rpc.labelAdd).toHaveBeenCalledExactlyOnceWith('movies');
    expect(rpc.labelSetTorrent).toHaveBeenCalledExactlyOnceWith('A', 'movies');
  });

  it('accepts concurrent creation only if the same label is now present', async () => {
    const {gateway, rpc} = createDeluge();
    rpc.labelGetLabels.mockResolvedValueOnce([]).mockResolvedValueOnce(['movies']);
    rpc.labelAdd.mockRejectedValue(new Error('Label already exists'));
    await gateway.setTorrentsTags({hashes: ['A'], tags: ['movies']}, true);
    expect(rpc.labelSetTorrent).toHaveBeenCalledExactlyOnceWith('A', 'movies');

    rpc.labelSetTorrent.mockClear();
    rpc.labelAdd.mockRejectedValue(new Error('Creation denied'));
    rpc.labelGetLabels.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('Read failed'));
    await expect(gateway.setTorrentsTags({hashes: ['A'], tags: ['other']}, true)).rejects.toThrow('Creation denied');
    expect(rpc.labelSetTorrent).not.toHaveBeenCalled();
  });

  it('adds unlabelled files without discovering the label plugin', async () => {
    const {gateway, rpc} = createDeluge();
    await expect(gateway.addTorrentsByFile({...addOptions, files: ['base64']})).resolves.toEqual(['FILEHASH']);
    expect(rpc.daemonGetMethodList).not.toHaveBeenCalled();
    expect(rpc.labelSetTorrent).not.toHaveBeenCalled();
  });

  it('adds files while the label plugin is disabled and makes no label RPCs', async () => {
    const {gateway, rpc} = createDeluge([]);
    await expect(
      gateway.addTorrentsByFile({...addOptions, files: ['base64'], tags: ['movies']}, {allowCreateLabel: true}),
    ).resolves.toEqual(['FILEHASH']);
    expect(rpc.labelGetLabels).not.toHaveBeenCalled();
    expect(rpc.labelAdd).not.toHaveBeenCalled();
    expect(rpc.labelSetTorrent).not.toHaveBeenCalled();
  });

  it('adds torrents and reports an unavailable label list separately', async () => {
    const {gateway, rpc} = createDeluge();
    const failure = new Error('Inventory unavailable');
    const onTagError = vi.fn();
    rpc.labelGetLabels.mockRejectedValue(failure);
    await expect(
      gateway.addTorrentsByFile({...addOptions, files: ['base64'], tags: ['movies']}, {onTagError}),
    ).resolves.toEqual(['FILEHASH']);
    expect(onTagError).toHaveBeenCalledExactlyOnceWith(failure);
    expect(rpc.labelSetTorrent).not.toHaveBeenCalled();
  });

  it('retains successful torrent adds when one label assignment fails', async () => {
    const {gateway, rpc} = createDeluge();
    const failure = new Error('Assignment failed');
    const onTagError = vi.fn();
    rpc.coreAddTorrentFile.mockResolvedValueOnce('one').mockResolvedValueOnce('two');
    rpc.labelGetLabels.mockResolvedValue(['movies']);
    rpc.labelSetTorrent.mockRejectedValueOnce(failure);
    await expect(
      gateway.addTorrentsByFile({...addOptions, files: ['one', 'two'], tags: ['movies']}, {onTagError}),
    ).resolves.toEqual(['ONE', 'TWO']);
    expect(onTagError).toHaveBeenCalledExactlyOnceWith(failure);
    expect(rpc.labelSetTorrent).toHaveBeenCalledWith('two', 'movies');
  });

  it('prepares one label for a mixed HTTP URL and magnet add', async () => {
    const {gateway, rpc} = createDeluge();
    const mockHTTP = new MockAdapter(axios);
    const url = 'https://example.test/example.torrent';
    const magnet = 'magnet:?xt=urn:btih:abcdef';
    mockHTTP.onGet(url).reply(200, Buffer.from('test torrent'));
    try {
      await expect(
        gateway.addTorrentsByURL(
          {...addOptions, urls: [url, magnet], cookies: {}, tags: ['new']},
          {allowCreateLabel: true},
        ),
      ).resolves.toEqual(['magnethash', 'FILEHASH']);
    } finally {
      mockHTTP.restore();
    }

    expect(rpc.labelAdd).toHaveBeenCalledExactlyOnceWith('new');
    expect(rpc.labelGetLabels).toHaveBeenCalledOnce();
    expect(rpc.coreAddTorrentMagnet).toHaveBeenCalledWith(magnet, expect.any(Object));
    expect(rpc.labelSetTorrent.mock.calls).toEqual([
      ['magnethash', 'new'],
      ['FILEHASH', 'new'],
    ]);
  });

  it('logs unattended assignment failures without losing successful adds', async () => {
    const {gateway, rpc} = createDeluge();
    rpc.labelGetLabels.mockResolvedValue(['movies']);
    rpc.labelSetTorrent.mockRejectedValue(new Error('Assignment rejected'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      await expect(
        gateway.addTorrentsByFile({...addOptions, files: ['base64'], tags: ['movies']}, {bestEffort: true}),
      ).resolves.toEqual(['FILEHASH']);
      expect(warn).toHaveBeenCalledWith(expect.any(String), 'filehash', expect.any(Error));
    } finally {
      warn.mockRestore();
    }
  });

  it('keeps unattended rules downloading when their saved label does not exist', async () => {
    const {gateway, rpc} = createDeluge();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      await expect(
        gateway.addTorrentsByURL(
          {...addOptions, urls: ['magnet:?xt=urn:btih:abcdef'], cookies: {}, tags: ['missing']},
          {bestEffort: true},
        ),
      ).resolves.toEqual(['magnethash']);
      expect(warn).toHaveBeenCalledOnce();
      expect(rpc.labelSetTorrent).not.toHaveBeenCalled();
      expect(rpc.labelAdd).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});
