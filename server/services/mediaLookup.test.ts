import {mkdtemp, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

import type {TorrentList} from '@shared/types/Torrent';
import {expect, it, vi} from 'vitest';

import {AutomaticRatings} from './imdbRatings';
import {type Media, parseMedia, resolveMedia} from './mediaLookup';

it('waits for magnet metadata, skips non-video files and preserves numeric titles', () => {
  expect(parseMedia('a'.repeat(40))).toBeUndefined();
  expect(parseMedia('Ubuntu.2025.iso')).toBeUndefined();
  expect(parseMedia('1917.2019.1080p.mkv')).toEqual({title: '1917', kind: 'movie', year: '2019'});
  expect(parseMedia('Example.S02E04.720p')).toEqual({title: 'Example', kind: 'series', year: ''});
});

it('uses the series premiere year to find the Polish page and ignores ambiguous results', async () => {
  const media = parseMedia('Example.S01E02.mkv')!;
  const responses = [
    {metas: [{name: 'Example', id: 'tt1234567', releaseInfo: '2017–2021'}]},
    {meta: {imdbRating: '8.2'}},
    {searchHits: [{id: 1, type: 'serial', matchedTitle: 'Example'}]},
    {entityName: 'serial', year: 2017, title: {title: 'Mój serial'}},
  ];
  const request = vi.fn(async () => responses.shift());
  expect(await resolveMedia(media, request)).toEqual({
    result: {score: 8.2, filmweb: '/serial/M%C3%B3j+serial-2017-1'},
    failed: false,
  });
  const ambiguous = async () => ({
    metas: [
      {name: 'Example', id: 'tt1'},
      {name: 'Example', id: 'tt2'},
    ],
  });
  expect((await resolveMedia(media, ambiguous)).result.score).toBeUndefined();
});

it('can resolve a movie link during a Cinemeta outage', async () => {
  const response = await resolveMedia(parseMedia('Demo.2023.mkv')!, async (url) => {
    if (url.includes('cinemeta')) throw new Error();
    return url.includes('/live/')
      ? {searchHits: [{type: 'film', id: 1, matchedTitle: 'Demo'}]}
      : {entityName: 'film', year: 2023};
  });
  expect(response).toMatchObject({result: {filmweb: '/film/Demo-2023-1'}, failed: true});
});

const list = (...names: string[]) =>
  Object.fromEntries(names.map((name, i) => [String(i), {name, hash: String(i)}])) as TorrentList;

it('prioritizes new arrivals, shares pending requests across episodes and reloads disk cache', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ratings-'));
  try {
    const order: string[] = [];
    let release!: () => void;
    const wait = new Promise<void>((resolve) => {
      release = resolve;
    });
    const lookup = vi.fn(async (media: Media) => {
      order.push(media.title);
      await wait;
      return {result: {score: 8}, failed: false};
    });
    const engine = new AutomaticRatings(dir, lookup, 1);
    const first = list('Series.S01E01', 'Old.2020.mkv');
    const next = list('Series.S01E01', 'Old.2020.mkv', 'New.2024.mkv', 'Series.S02E01');
    expect(engine.collect(first, {}, new Map()).size).toBe(0);
    await vi.waitFor(() => expect(order).toEqual(['Series']));
    engine.collect(next, first, new Map());
    engine.collect(next, next, new Map());
    release();
    await vi.waitFor(async () => expect((await readdir(dir)).filter((n) => n.endsWith('.json'))).toHaveLength(3));
    expect(order).toEqual(['Series', 'New', 'Old']);
    expect(engine.collect(next, next, new Map()).size).toBe(4);
    const restarted = new AutomaticRatings(dir, lookup, 1);
    restarted.collect(next, {}, new Map());
    await vi.waitFor(() => expect(restarted.collect(next, next, new Map()).size).toBe(4));
    expect(lookup).toHaveBeenCalledTimes(3);
  } finally {
    await rm(dir, {recursive: true});
  }
});
