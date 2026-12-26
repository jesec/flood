import {readFile} from 'node:fs/promises';

import type {TorrentList} from '@shared/types/Torrent';
import {z} from 'zod';

import {createLogger} from '../util/logger';

const scoreSchema = z.number().min(1).max(10);
const pathSchema = z.string().regex(/^\/(film|serial)\/(?:[A-Za-z0-9._~+-]|%[0-9A-Fa-f]{2})+-[0-9]{4}-[0-9]+$/);
const entrySchema = z.object({
  score: scoreSchema.optional(),
  filmweb: pathSchema.optional().catch(undefined),
});
type Rating = z.infer<typeof entrySchema>;
const schema = z.record(z.string(), z.union([scoreSchema.transform((score): Rating => ({score})), entrySchema]));
const logger = createLogger('imdb');

export function applyRatings(torrents: TorrentList, ratings: ReadonlyMap<string, Rating>) {
  for (const [hash, torrent] of Object.entries(torrents)) {
    const {score, filmweb} = ratings.get(torrent.name) ?? {};
    if (score !== torrent.imdbRating || filmweb !== torrent.filmwebPath) {
      const updated = {...torrent};
      if (score == null) {
        delete updated.imdbRating;
      } else {
        updated.imdbRating = score;
      }
      if (filmweb == null) {
        delete updated.filmwebPath;
      } else {
        updated.filmwebPath = filmweb;
      }
      torrents[hash] = updated;
    }
  }
}

export async function readRatings(file: string) {
  const values = schema.parse(JSON.parse(await readFile(file, 'utf8')));
  return new Map(Object.entries(values));
}

const file = process.env.FLOOD_IMDB_FILE;
let ratings = new Map<string, Rating>();
if (file) {
  let failed = false;
  const refresh = async () => {
    try {
      ratings = await readRatings(file);
      failed = false;
    } catch {
      if (!failed) logger.warn('Cannot load FLOOD_IMDB_FILE. Check permissions and rating format.');
      failed = true;
    } finally {
      setTimeout(refresh, 60000).unref();
    }
  };
  void refresh();
}

export function enrichTorrents(torrents: TorrentList) {
  if (file) applyRatings(torrents, ratings);
}
