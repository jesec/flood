import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

export const qBittorrentCapabilities: ClientCapabilities = {
  client: 'qBittorrent',
  tags: true,
  categories: true,
  forceStart: true,
  initialSeeding: true,
  sequential: true,
  torrentPriority: 'queue',
  filePriority: true,
  add: {url: true, magnet: true, basePath: true},
  move: {files: false, checkHash: false, basePath: false},
  trackers: {toggle: false, remove: true},
  clientSettings: [
    'dht',
    'directoryDefault',
    'networkHttpMaxOpen',
    'networkLocalAddress',
    'networkPortRandom',
    'networkPortRange',
    'protocolPex',
    'throttleGlobalDownSpeed',
    'throttleGlobalUpSpeed',
    'throttleMaxUploads',
    'throttleMaxUploadsGlobal',
  ],
};
