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
  expect(
    floodSettingsSchema.parse({torrentListColumnWidths: {...widths, name: 312}}).torrentListColumnWidths,
  ).toMatchObject({name: 312, imdbRating: 80});
});
