import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

export const delugeCapabilities: ClientCapabilities = {
  client: 'Deluge',
  tags: false,
  tagLimit: 1,
  initialSeeding: true,
  sequential: true,
  torrentPriority: 'none',
  filePriority: true,
  add: {url: true, magnet: true, basePath: false},
  move: {files: false, checkHash: false, basePath: false},
  trackers: {toggle: false, remove: true},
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
