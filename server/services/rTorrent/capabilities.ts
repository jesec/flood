import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';
import type {ClientSettings} from '@shared/types/ClientSettings';

import {clientSettingMethodCallConfigs} from './constants/methodCallConfigs';

const SEQUENTIAL_DOWNLOAD_METHOD = 'd.down.sequential.set';

export const rTorrentCapabilities: ClientCapabilities = {
  client: 'rTorrent',
  tags: true,
  initialSeeding: true,
  sequential: true,
  torrentPriority: 'levels',
  filePriority: true,
  add: {url: true, magnet: false, basePath: true},
  move: {files: true, checkHash: true, basePath: true},
  trackers: {toggle: true, remove: false},
  clientSettings: Object.keys(clientSettingMethodCallConfigs) as Array<keyof ClientSettings>,
};

export const resolveRTorrentCapabilities = (availableMethodCalls: {
  methodList: Array<string>;
  clientSetting: Record<string, unknown>;
}): ClientCapabilities => ({
  ...rTorrentCapabilities,
  sequential: availableMethodCalls.methodList.includes(SEQUENTIAL_DOWNLOAD_METHOD),
  clientSettings: Object.keys(availableMethodCalls.clientSetting) as Array<keyof ClientSettings>,
});
