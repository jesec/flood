import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

export const transmissionCapabilities: ClientCapabilities = {
  client: 'Transmission',
  tags: true,
  forceStart: true,
  initialSeeding: false,
  sequential: false,
  torrentPriority: 'bandwidth',
  filePriority: true,
  add: {url: true, magnet: true, basePath: false},
  move: {files: true, checkHash: false, basePath: false},
  trackers: {toggle: false, remove: true},
  clientSettings: [
    'dht',
    'directoryDefault',
    'networkPortRandom',
    'networkPortRange',
    'protocolPex',
    'throttleGlobalDownSpeed',
    'throttleGlobalUpSpeed',
    'throttleMaxUploadsGlobal',
  ],
};

// Labels were added to torrent-get/torrent-set in Transmission 3.00 (rpc-version 16).
export const resolveTransmissionCapabilities = (rpcVersion: number | undefined): ClientCapabilities => ({
  ...transmissionCapabilities,
  tags: rpcVersion != null && rpcVersion >= 16,
});
