import {UserInDatabase} from '@shared/schema/Auth';
import {LocationTreeNode} from '@shared/types/Taxonomy';
import type {TorrentList, TorrentProperties} from '@shared/types/Torrent';
import type {Operation} from 'fast-json-patch';
import {describe, expect, it, vi} from 'vitest';

import TaxonomyService from '../../server/services/taxonomyService';

vi.useRealTimers();

type LocationRecord = {[key: string]: LocationRecord | null};
const toTreeNodes = (locations: LocationRecord, separator = '/', basePath = '') =>
  Object.keys(locations).reduce((parentNodes, locationKey) => {
    const fullPath = locationKey !== '' ? basePath + separator + locationKey : locationKey;
    const subLocations = locations[locationKey];
    if (subLocations) {
      const parent = {
        directoryName: locationKey,
        fullPath: fullPath,
        children: toTreeNodes(subLocations, separator, fullPath),
        containedCount: 0,
        containedSize: 0,
      };
      for (const child of parent.children) {
        parent.containedCount += child.containedCount;
        parent.containedSize += child.containedSize;
      }
      parentNodes.push(parent);
    } else {
      parentNodes.push({
        directoryName: locationKey,
        fullPath: fullPath,
        children: [],
        containedCount: '' !== locationKey ? 1 : 0,
        containedSize: '' !== locationKey ? 10 : 0,
      });
    }
    return parentNodes;
  }, [] as LocationTreeNode[]);

describe('taxonomyService', () => {
  describe('incrementLocationCountsAndSizes() - locationTree', () => {
    for (const locationsAndExpected of [
      // No torrents
      {locations: [] as string[], expected: toTreeNodes({'': null})[0]},
      // Single root
      {
        locations: ['/mnt/dir1/file1', '/mnt/dir1/file2', '/mnt/dir2/file3', '/mnt/file4'],
        expected: toTreeNodes({
          '': {
            mnt: {dir1: {file1: null, file2: null}, dir2: {file3: null}, file4: null},
          },
        })[0],
      },
      // Multiple roots including overlapping case
      {
        locations: ['/mnt/file1', '/mnt/file2', '/mount/directory1/file3', '/Mount/directory2/file4'],
        expected: toTreeNodes({
          '': {
            mnt: {file1: null, file2: null},
            mount: {directory1: {file3: null}},
            Mount: {directory2: {file4: null}},
          },
        })[0],
      },
    ]) {
      const {locations, expected} = locationsAndExpected;

      it(`builds case-sensitive location tree correctly from ${locations}`, () => {
        const taxonomyService = new TaxonomyService({} as UserInDatabase);

        for (const location of locations) taxonomyService.incrementLocationCountsAndSizes(location, 10);

        expect(taxonomyService.taxonomy.locationTree).toMatchObject(expected);
      });
    }
  });

  describe('categoryCounts and categorySizes', () => {
    const torrent = (category: string, sizeBytes: number): TorrentProperties =>
      ({
        category,
        sizeBytes,
        directory: '/downloads',
        status: [],
        tags: [],
        trackerURIs: [],
      }) as unknown as TorrentProperties;

    it('rolls up nested categories and keeps uncategorized separate', () => {
      const taxonomyService = new TaxonomyService({} as UserInDatabase);

      taxonomyService.handleProcessTorrentListStart();
      taxonomyService.handleProcessTorrent(torrent('movies/anime', 10));
      taxonomyService.handleProcessTorrent(torrent('movies/anime/2024', 20));
      taxonomyService.handleProcessTorrent(torrent('movies', 30));
      taxonomyService.handleProcessTorrent(torrent('', 40));
      taxonomyService.handleProcessTorrentListEnd({
        torrents: {A: torrent('', 0), B: torrent('', 0), C: torrent('', 0), D: torrent('', 0)} as TorrentList,
      });

      expect(taxonomyService.taxonomy.categoryCounts).toEqual({
        '': 4,
        movies: 3,
        'movies/anime': 2,
        'movies/anime/2024': 1,
      });
      expect(taxonomyService.taxonomy.categorySizes).toEqual({
        '': 100,
        movies: 60,
        'movies/anime': 30,
        'movies/anime/2024': 20,
      });
      expect(taxonomyService.taxonomy.uncategorizedCount).toBe(1);
      expect(taxonomyService.taxonomy.uncategorizedSize).toBe(40);
    });

    it('emits a diff that moves counts and sizes between categories on refresh', () => {
      const taxonomyService = new TaxonomyService({} as UserInDatabase);

      taxonomyService.handleProcessTorrentListStart();
      taxonomyService.handleProcessTorrent(torrent('movies', 10));
      taxonomyService.handleProcessTorrentListEnd({torrents: {A: torrent('movies', 0)} as TorrentList});

      const diffs: Array<Operation[]> = [];
      taxonomyService.on('TAXONOMY_DIFF_CHANGE', ({diff}) => diffs.push(diff));

      taxonomyService.handleProcessTorrentListStart();
      taxonomyService.handleProcessTorrent(torrent('tv', 10));
      taxonomyService.handleProcessTorrentListEnd({torrents: {A: torrent('tv', 0)} as TorrentList});

      expect(diffs).toHaveLength(1);
      expect(diffs[0]).toEqual(
        expect.arrayContaining([
          expect.objectContaining({op: 'remove', path: '/categoryCounts/movies'}),
          expect.objectContaining({op: 'remove', path: '/categorySizes/movies'}),
          expect.objectContaining({op: 'add', path: '/categoryCounts/tv', value: 1}),
          expect.objectContaining({op: 'add', path: '/categorySizes/tv', value: 10}),
        ]),
      );
    });
  });
});
