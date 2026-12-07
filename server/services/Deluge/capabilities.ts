import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

export const delugeCapabilities: ClientCapabilities = {
  client: 'Deluge',
  tags: false,
  initialSeeding: true,
  sequential: true,
  torrentPriority: 'none',
  add: {url: true, magnet: true, basePath: false},
  move: {files: false, checkHash: false, basePath: false},
  trackers: {disable: false, remove: true},
  clientSettings: [
    'dht',
    'directoryDefault',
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
