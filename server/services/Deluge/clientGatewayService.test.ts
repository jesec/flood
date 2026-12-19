import fs from 'node:fs';
import path from 'node:path';

import bencode from 'bencode';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import type {UserInDatabase} from '../../../shared/schema/Auth';
import {getTempPath} from '../../models/TemporaryStorage';
import DelugeClientGatewayService from './clientGatewayService';
import type ClientRequestManager from './clientRequestManager';

const destination = getTempPath('deluge-completed-test');

const createTorrent = (name: string) =>
  Buffer.from(
    bencode.encode({
      info: {
        name,
        'piece length': 16384,
        pieces: Buffer.alloc(20),
        files: ['a.bin', 'b.bin'].map((file) => ({length: 4, path: [file]})),
      },
    }),
  ).toString('base64');

const addTorrents = async (files: [string, ...string[]], isCompleted: boolean) => {
  const coreAddTorrentFile = vi.fn(async (_filename: string, file: string, _options: {seed_mode?: boolean}) =>
    files.indexOf(file).toString(),
  );
  const coreForceRecheck = vi.fn().mockResolvedValue(undefined);
  const service = new DelugeClientGatewayService(
    {_id: 'test'} as UserInDatabase,
    {coreAddTorrentFile, coreForceRecheck} as unknown as ClientRequestManager,
  );

  await service.addTorrentsByFile({
    files,
    destination,
    tags: [],
    category: '',
    isBasePath: false,
    isCompleted,
    isSequential: false,
    isInitialSeeding: false,
    start: true,
  });

  return {
    seedModes: coreAddTorrentFile.mock.calls.map(([, , options]) => options.seed_mode),
    checked: coreForceRecheck.mock.calls.flatMap(([hashes]) => hashes),
  };
};

beforeAll(() => {
  fs.mkdirSync(path.join(destination, 'complete'), {recursive: true});
  fs.mkdirSync(path.join(destination, 'missing'), {recursive: true});
  fs.mkdirSync(path.join(destination, 'truncated'), {recursive: true});
  fs.writeFileSync(path.join(destination, 'complete', 'a.bin'), 'test');
  fs.writeFileSync(path.join(destination, 'complete', 'b.bin'), 'test');
  fs.writeFileSync(path.join(destination, 'missing', 'a.bin'), 'test');
  fs.writeFileSync(path.join(destination, 'truncated', 'a.bin'), 'test');
  fs.writeFileSync(path.join(destination, 'truncated', 'b.bin'), 't');
});

afterAll(() => {
  fs.rmSync(destination, {recursive: true, force: true});
});

describe('addTorrentsByFile', () => {
  it('uses the seed mode only for completed torrents with all their files, and checks the others', async () => {
    const files: [string, ...string[]] = [
      createTorrent('missing'),
      createTorrent('complete'),
      createTorrent('truncated'),
      Buffer.from('invalid').toString('base64'),
    ];

    await expect(addTorrents(files, true)).resolves.toEqual({
      seedModes: [false, true, false, false],
      checked: ['0', '2', '3'],
    });
  });

  it('does not use the seed mode or force a check when the torrent is not completed', async () => {
    await expect(addTorrents([createTorrent('complete')], false)).resolves.toEqual({seedModes: [false], checked: []});
  });
});
