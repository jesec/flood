import type {infer as zodInfer} from 'zod';
import {array, boolean, literal, number, record, strictObject, string, z} from 'zod';

import {TorrentTrackerStatus, TorrentTrackerType} from '../../types/TorrentTracker';
import {tagSchema, tagsSchema} from './tags';

// GET /api/torrents/{hash}/trackers
export const torrentTrackerSchema = strictObject({
  url: string(),
  type: z.enum(TorrentTrackerType),
  tier: number().optional(),
  status: z.enum(TorrentTrackerStatus).optional(),
  seeds: number().optional(),
  leechers: number().optional(),
  downloads: number().optional(),
  nextAnnounce: number().optional(),
  message: string().optional(),
  isEnabled: boolean().optional(),
});

// POST /api/torrents/add-urls
export const addTorrentByURLSchema = strictObject({
  // URLs to download torrents from
  urls: array(string()).nonempty(),
  // Cookies to attach to requests, arrays of strings in the format "name=value" with domain as key
  cookies: record(string(), array(string())).optional(),
  // Path of destination
  destination: string().optional(),
  // Tags
  tags: tagsSchema.optional(),
  // qBittorrent category
  category: string().optional(),
  // Whether destination is the base path [default: false]
  isBasePath: boolean().optional(),
  // Whether destination contains completed contents [default: false]
  isCompleted: boolean().optional(),
  // Whether contents of a torrent should be downloaded sequentially [default: false]
  isSequential: boolean().optional(),
  // Whether to use initial seeding mode [default: false]
  isInitialSeeding: boolean().optional(),
  // Whether to start torrent [default: false]
  start: boolean().optional(),
});

export type AddTorrentByURLOptions = zodInfer<typeof addTorrentByURLSchema>;

// POST /api/torrents/add-files
export const addTorrentByFileSchema = strictObject({
  // Torrent files in base64
  files: array(string()).nonempty(),
  // Path of destination
  destination: string().optional(),
  // Tags
  tags: tagsSchema.optional(),
  // qBittorrent category
  category: string().optional(),
  // Whether destination is the base path [default: false]
  isBasePath: boolean().optional(),
  // Whether destination contains completed contents [default: false]
  isCompleted: boolean().optional(),
  // Whether contents of a torrent should be downloaded sequentially [default: false]
  isSequential: boolean().optional(),
  // Whether to use initial seeding mode [default: false]
  isInitialSeeding: boolean().optional(),
  // Whether to start torrent [default: false]
  start: boolean().optional(),
});

export type AddTorrentByFileOptions = zodInfer<typeof addTorrentByFileSchema>;

// PATCH /api/torrents/tags
export const setTorrentsTagsSchema = strictObject({
  // An array of string representing hashes of torrents to operate on
  hashes: array(string()).nonempty(),
  // An array of string representing tags
  tags: array(tagSchema),
}).strip();

export type SetTorrentsTagsOptions = zodInfer<typeof setTorrentsTagsSchema>;

// PATCH /api/torrents/category
export const setTorrentsCategorySchema = strictObject({
  // An array of string representing hashes of torrents to operate on
  hashes: array(string()).nonempty(),
  // qBittorrent category; empty string clears the category
  category: string(),
}).strip();

export type SetTorrentsCategoryOptions = zodInfer<typeof setTorrentsCategorySchema>;

// POST /api/torrents/reannounce
export const reannounceTorrentsSchema = strictObject({
  // An array of string representing hashes of torrents to be reannounced
  hashes: array(string()).nonempty(),
}).strip();

export type ReannounceTorrentsOptions = zodInfer<typeof reannounceTorrentsSchema>;

// POST /api/torrents/move
export const moveTorrentsSchema = strictObject({
  // Hashes of torrents to be moved
  hashes: array(string()).nonempty(),
  // Path of destination
  destination: string(),
  // Whether to move data of torrents
  moveFiles: boolean(),
  // Whether destination is the base path
  isBasePath: boolean(),
  // Whether to check hash after completion
  isCheckHash: boolean(),
}).strip();

export type MoveTorrentsOptions = zodInfer<typeof moveTorrentsSchema>;

const torrentHashesSchema = array(string()).nonempty();

// POST /api/torrents/start
export const startTorrentsSchema = strictObject({
  hashes: torrentHashesSchema,
  // Whether to ignore the queue of the client [default: false]
  isForced: boolean().optional(),
}).strip();

// POST /api/torrents/stop
export const stopTorrentsSchema = strictObject({
  hashes: torrentHashesSchema,
}).strip();

// POST /api/torrents/check-hash
export const checkTorrentsSchema = strictObject({
  hashes: torrentHashesSchema,
}).strip();

// POST /api/torrents/delete
export const deleteTorrentsSchema = strictObject({
  hashes: torrentHashesSchema,
  deleteData: boolean().optional(),
}).strip();

// PATCH /api/torrents/initial-seeding
export const setTorrentsInitialSeedingSchema = strictObject({
  hashes: torrentHashesSchema,
  isInitialSeeding: boolean(),
}).strip();

// PATCH /api/torrents/priority
export const setTorrentsPrioritySchema = strictObject({
  hashes: torrentHashesSchema,
  priority: number().int().min(0).max(3),
}).strip();

// PATCH /api/torrents/sequential
export const setTorrentsSequentialSchema = strictObject({
  hashes: torrentHashesSchema,
  isSequential: boolean(),
}).strip();

// PATCH /api/torrents/trackers
export const setTorrentsTrackersSchema = strictObject({
  hashes: torrentHashesSchema,
  trackers: array(string()),
}).strip();

// PATCH /api/torrents/{hash}/trackers
export const setTorrentTrackersEnabledSchema = strictObject({
  indices: array(number().int().nonnegative()).nonempty(),
  isEnabled: boolean(),
}).strip();

// PATCH /api/torrents/{hash}/contents
export const setTorrentContentsPropertiesSchema = strictObject({
  indices: array(number().int().nonnegative()).nonempty(),
  priority: number().int().min(0).max(2),
}).strip();

// GET /api/torrents/{hash}/contents/{indices}/data
export const contentTokenSchema = strictObject({
  type: literal('content'),
  username: string(),
  hash: string(),
  indices: string(),
  // issued at
  iat: number(),
  // expiration
  exp: number(),
}).strip();

export type ContentToken = zodInfer<typeof contentTokenSchema>;
