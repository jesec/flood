import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

export const qBittorrentCapabilities: ClientCapabilities = {
  client: 'qBittorrent',
  tags: true,
  initialSeeding: true,
  sequential: true,
  torrentPriority: 'queue',
  add: {url: true, magnet: true, basePath: true},
  move: {files: false, checkHash: false, basePath: false},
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
