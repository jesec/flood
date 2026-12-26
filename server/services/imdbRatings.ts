import {createHash} from 'node:crypto';
import {mkdir, readFile, rename, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

import type {TorrentList} from '@shared/types/Torrent';
import {z} from 'zod';

import config from '../../config';
import {createLogger} from '../util/logger';
import {type Media, mediaKey, parseMedia, resolveMedia} from './mediaLookup';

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

const cachedEntry = entrySchema.extend({expires: z.number()});
const hour = 3600000;

export class AutomaticRatings {
  private cache = new Map<string, z.infer<typeof cachedEntry>>();
  private queue = new Map<string, Media>();
  private active = new Set<string>();
  private running = false;
  private nextCleanup = 0;
  private names = new Map<string, {media: Media; key: string} | null>();

  constructor(
    private directory: string,
    private resolve = resolveMedia,
    private pause = 350,
  ) {}

  collect(torrents: TorrentList, previous: TorrentList, fallback: ReadonlyMap<string, Rating>) {
    const visible = new Map<string, Rating>();
    const now = Date.now();
    if (now >= this.nextCleanup) {
      this.nextCleanup = now + hour;
      this.names.clear();
      for (const [key, entry] of this.cache) if (entry.expires + hour < now) this.cache.delete(key);
    }
    const priority = new Map<string, Media>();
    for (const torrent of Object.values(torrents)) {
      const {name, hash} = torrent;
      const saved = fallback.get(name);
      if (saved) visible.set(name, saved);
      if (!this.names.has(name)) {
        const media = parseMedia(name);
        this.names.set(name, media ? {media, key: mediaKey(media)} : null);
      }
      const parsed = this.names.get(name);
      if (!parsed) continue;
      const {key, media} = parsed;
      const cached = this.cache.get(key);
      if (cached) {
        visible.set(name, {score: cached.score ?? saved?.score, filmweb: cached.filmweb ?? saved?.filmweb});
        if (cached.expires > now) continue;
      }
      if (this.active.has(key)) continue;
      if (previous[hash]?.name !== name) priority.set(key, media);
      else this.queue.set(key, media);
    }
    if (priority.size) this.queue = new Map([...priority, ...this.queue]);
    if (!this.running && this.queue.size) void this.drain();
    return visible;
  }

  private async drain() {
    this.running = true;
    try {
      while (this.queue.size) {
        const [key, media] = this.queue.entries().next().value!;
        this.queue.delete(key);
        this.active.add(key);
        try {
          const path = join(this.directory, createHash('sha256').update(key).digest('hex') + '.json');
          let old = this.cache.get(key);
          if (!old) {
            try {
              old = cachedEntry.parse(JSON.parse(await readFile(path, 'utf8')));
              this.cache.set(key, old);
              if (old.expires > Date.now()) continue;
            } catch {
              /* Missing or incomplete entry. */
            }
          }
          const {result, failed} = await this.resolve(media);
          const fresh = entrySchema.parse(result);
          const entry = {
            score: fresh.score ?? (failed ? old?.score : undefined),
            filmweb: fresh.filmweb ?? (failed ? old?.filmweb : undefined),
            expires: Date.now() + (failed ? hour / 4 : fresh.score && fresh.filmweb ? 24 * hour : 6 * hour),
          };
          this.cache.set(key, entry);
          if (failed) logger.warn('Media provider unavailable. Retrying in 15 minutes.');
          try {
            await mkdir(this.directory, {recursive: true, mode: 0o700});
            const temp = path + '.' + process.pid + '.tmp';
            await writeFile(temp, JSON.stringify(entry), {mode: 0o600});
            await rename(temp, path);
          } catch {
            logger.warn('Unable to persist automatic ratings. Keeping in memory.');
          }
        } catch {
          this.cache.set(key, {...this.cache.get(key), expires: Date.now() + hour / 4});
        } finally {
          this.active.delete(key);
        }
        await new Promise((resolve) => setTimeout(resolve, this.pause));
      }
    } finally {
      this.running = false;
    }
  }
}

const automatic =
  process.env.FLOOD_IMDB_AUTO === '1' ? new AutomaticRatings(join(config.dbPath, 'media-ratings')) : undefined;

export function enrichTorrents(torrents: TorrentList, previous: TorrentList) {
  if (automatic) applyRatings(torrents, automatic.collect(torrents, previous, ratings));
  else if (file) applyRatings(torrents, ratings);
}
