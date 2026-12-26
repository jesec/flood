import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

import {defaultFloodSettings, floodSettingsSchema} from '@shared/schema/FloodSettings';
import type {TorrentList} from '@shared/types/Torrent';
import {expect, it} from 'vitest';

import {applyRatings, readRatings} from './imdbRatings';

it('matches only exact names, removes stale scores and rejects invalid input', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ratings-'));
  try {
    const file = join(dir, 'ratings.json');
    await writeFile(file, JSON.stringify({'Example.2025': 8.3}));
    const torrents = {A: {name: 'Example.2025'}, B: {name: 'Example.2024'}} as unknown as TorrentList;
    applyRatings(torrents, await readRatings(file));
    expect(torrents.A.imdbRating).toBe(8.3);
    expect(torrents.B.imdbRating).toBeUndefined();
    applyRatings(torrents, new Map());
    expect(torrents.A).not.toHaveProperty('imdbRating');
    await writeFile(file, '{"example":11}');
    await expect(readRatings(file)).rejects.toThrow();
  } finally {
    await rm(dir, {recursive: true});
  }
});

it('preserves widths saved before the IMDb column was added', () => {
  const widths: Record<string, number> = {...defaultFloodSettings.torrentListColumnWidths};
  delete widths.imdbRating;
  delete widths.filmwebPath;
  expect(
    floodSettingsSchema.parse({torrentListColumnWidths: {...widths, name: 312}}).torrentListColumnWidths,
  ).toMatchObject({name: 312, imdbRating: 80, filmwebPath: 110});
});

it('accepts movie and series links, clears stale links, and ignores external destinations', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'filmweb-'));
  try {
    const file = join(dir, 'ratings.json');
    const movie = '/film/Incepcja-2010-500891';
    const series = '/serial/Breaking+Bad-2008-430668';
    await writeFile(
      file,
      JSON.stringify({
        movie: {score: 8.8, filmweb: movie},
        series: {filmweb: series},
        unsafe: {score: 7.1, filmweb: 'https://example.org/'},
        legacy: 6.5,
      }),
    );
    const torrents = Object.fromEntries(
      ['movie', 'series', 'unsafe', 'legacy'].map((name) => [name, {name}]),
    ) as TorrentList;
    applyRatings(torrents, await readRatings(file));
    expect(torrents.movie).toMatchObject({imdbRating: 8.8, filmwebPath: movie});
    expect(torrents.series.filmwebPath).toBe(series);
    expect(torrents.series.imdbRating).toBeUndefined();
    expect(torrents.unsafe).toEqual({name: 'unsafe', imdbRating: 7.1});
    expect(torrents.legacy.imdbRating).toBe(6.5);
    applyRatings(torrents, new Map());
    expect(torrents.movie.filmwebPath).toBeUndefined();
  } finally {
    await rm(dir, {recursive: true});
  }
});
