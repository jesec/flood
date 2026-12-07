import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

export const neptuneCapabilities: ClientCapabilities = {
  client: 'Neptune',
  tags: true,
  initialSeeding: false,
  sequential: false,
  torrentPriority: 'none',
  add: {url: false, magnet: false, basePath: true},
  move: {files: false, checkHash: false, basePath: false},
  trackers: {disable: false, remove: true},
  clientSettings: ['throttleGlobalDownSpeed', 'throttleGlobalUpSpeed'],
};
