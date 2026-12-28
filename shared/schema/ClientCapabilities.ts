import type {infer as zodInfer} from 'zod';
import {array, boolean, enum as zodEnum, strictObject} from 'zod';

import {clientSettingsSchema} from './ClientSettings';

export const torrentPriorityModelSchema = zodEnum(['levels', 'queue', 'bandwidth', 'none']);

export const clientCapabilitiesSchema = strictObject({
  client: zodEnum(['Deluge', 'Neptune', 'qBittorrent', 'rTorrent', 'Transmission']),
  tags: boolean(),
  categories: boolean().optional(),
  // Whether torrents can start without waiting in the queue of the client
  forceStart: boolean().optional(),
  initialSeeding: boolean(),
  sequential: boolean(),
  torrentPriority: torrentPriorityModelSchema,
  filePriority: boolean(),
  add: strictObject({
    url: boolean(),
    magnet: boolean(),
    basePath: boolean(),
  }),
  move: strictObject({
    files: boolean(),
    checkHash: boolean(),
    basePath: boolean(),
  }),
  trackers: strictObject({
    toggle: boolean(),
    remove: boolean(),
  }),
  clientSettings: array(clientSettingsSchema.keyof()),
});

export type ClientCapabilities = zodInfer<typeof clientCapabilitiesSchema>;
export type TorrentPriorityModel = zodInfer<typeof torrentPriorityModelSchema>;
