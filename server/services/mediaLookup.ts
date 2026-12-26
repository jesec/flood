import {z} from 'zod';

export type Media = {title: string; year: string; kind: 'movie' | 'series'};
export type Metadata = {score?: number; filmweb?: string};

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replaceAll('ł', 'l')
    .replaceAll('&', 'and')
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]/gu, '');

export function parseMedia(name: string): Media | undefined {
  if (
    !name ||
    name.length > 512 ||
    /^[.]/.test(name) ||
    /[/\\]|\b(?:ebook|audiobook|mp3|flac|pdf|epub|iso|exe|zip|rar|torrent)\b/i.test(name)
  )
    return;
  const clean = name
    .replace(/\.(mkv|mp4|avi|mov|wmv|m4v|ts|m2ts|mpg|mpeg|webm|flv|vob)$/i, '')
    .replace(/[._()[\] ]+/g, ' ')
    .trim();
  const episode = /\b(?:s\d{1,3}(?:e\d+)*|season\s*\d+|\d{1,2}x\d{2,3})\b/i.exec(clean);
  const titlePart = clean
    .slice(0, episode?.index)
    .split(/\b(?:2160p|1080[pi]|720p|480p|4k|blu[ -]?ray|web[ -]?(?:dl|rip)|[xh] ?26[45]|bdrip|dvdrip|uhd|hevc)\b/i)[0];
  const year = Array.from(titlePart.matchAll(/\b(18[89]\d|19\d\d|20\d\d)\b/g))
    .filter((m) => m.index > 0)
    .at(-1);
  if (!episode && !year && !/\.(mkv|mp4|avi|mov|wmv|m4v|mpg|mpeg|webm)$/i.test(name)) return;
  const title = titlePart.slice(0, year?.index).replace(/^[- ]+|[- ]+$/g, '');
  if (!normalize(title) || title.length > 180) return;
  return {title, year: year?.[0] ?? '', kind: episode ? 'series' : 'movie'};
}

export const mediaKey = (media: Media) => JSON.stringify([media.kind, normalize(media.title), media.year]);

async function get(url: string): Promise<unknown> {
  const response = await fetch(url, {signal: AbortSignal.timeout(6000), redirect: 'error'});
  if (!response.ok) throw new Error('Metadata request failed');
  return response.json();
}

const search = z.object({
  metas: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      releaseInfo: z.string().optional(),
      year: z.union([z.number(), z.string()]).optional(),
    }),
  ),
});
const details = z.object({meta: z.object({imdbRating: z.coerce.number().min(1).max(10).optional().catch(undefined)})});
const hits = z.object({
  searchHits: z.array(
    z.object({id: z.number().int().positive(), type: z.string(), matchedTitle: z.string().nullish()}),
  ),
});
const preview = z.object({
  entityName: z.string(),
  year: z.coerce.string(),
  title: z.object({title: z.string()}).nullish(),
});

async function filmweb({title, kind, year}: Media, request: typeof get) {
  if (!/^\d{4}$/.test(year)) return;
  const api = 'https://www.filmweb.pl/api/v1/';
  const type = kind === 'series' ? 'serial' : 'film';
  const results = hits.parse(await request(api + 'live/search?query=' + encodeURIComponent(title)));
  const ids = new Set(
    results.searchHits
      .slice(0, 12)
      .filter((h) => h.type === type && normalize(h.matchedTitle ?? '') === normalize(title))
      .map((h) => h.id),
  );
  if (ids.size > 5) return;
  let path: string | undefined;
  for (const id of ids) {
    const item = preview.parse(await request(api + 'film/' + id + '/preview'));
    if (item.entityName !== type || item.year !== year) continue;
    if (path) return;
    const slug = encodeURIComponent(item.title?.title || title)
      .replaceAll('%20', '+')
      .replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    path = '/' + type + '/' + slug + '-' + year + '-' + id;
  }
  return path;
}

export async function resolveMedia(media: Media, request = get) {
  const {title, kind} = media;
  let {year} = media;
  const result: Metadata = {};
  let failed = false;
  const api = 'https://v3-cinemeta.strem.io/';
  try {
    const catalog = search.parse(
      await request(api + 'catalog/' + kind + '/top/search=' + encodeURIComponent(title) + '.json'),
    );
    const matches = new Map<string, string>();
    for (const item of catalog.metas) {
      const start = String(item.releaseInfo || item.year || '').slice(0, 4);
      if (normalize(item.name) === normalize(title) && (!year || year === start) && /^tt\d+$/.test(item.id))
        matches.set(item.id, start);
    }
    if (matches.size === 1) {
      const [id, start] = Array.from(matches)[0];
      year = year || start;
      result.score = details.parse(await request(api + 'meta/' + kind + '/' + id + '.json')).meta.imdbRating;
    }
  } catch {
    failed = true;
  }
  try {
    result.filmweb = await filmweb({...media, year}, request);
  } catch {
    failed = true;
  }
  return {result, failed};
}
