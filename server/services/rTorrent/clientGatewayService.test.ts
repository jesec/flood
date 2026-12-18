import fs from 'node:fs';
import path from 'node:path';

import bencode from 'bencode';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

import type {UserInDatabase} from '../../../shared/schema/Auth';
import {getTempPath} from '../../models/TemporaryStorage';
import RTorrentClientGatewayService from './clientGatewayService';
import type ClientRequestManager from './clientRequestManager';

const destination = getTempPath('rtorrent-completed-test');
const file = Buffer.from(
  bencode.encode({info: {name: 'file.bin', length: 4, 'piece length': 16384, pieces: Buffer.alloc(20)}}),
).toString('base64');

const OLD_METHODS = ['load.normal', 'load.start', 'load.raw', 'load.raw_start'];
const NEW_METHODS = [...OLD_METHODS, 'load.edited', 'load.start_edited', 'load.raw_edited', 'load.raw_start_edited'];

const addTorrent = async (
  methodList: string[],
  {isJSONCapable, isCompleted, start}: {isJSONCapable: boolean; isCompleted: boolean; start: boolean},
  torrent = file,
) => {
  const methodCall = vi.fn().mockResolvedValue([]);
  const service = new RTorrentClientGatewayService(
    {_id: 'test'} as UserInDatabase,
    {isJSONCapable, methodCall} as unknown as ClientRequestManager,
    {
      methodList,
      clientSetting: {},
      torrentContent: [],
      torrentList: [],
      torrentPeer: [],
      torrentTracker: [],
      transferSummary: {},
    },
  );

  await service.addTorrentsByFile({
    files: [torrent],
    destination,
    tags: [],
    category: '',
    isBasePath: false,
    isCompleted,
    isSequential: false,
    isInitialSeeding: false,
    start,
  });

  return methodCall.mock.calls[0];
};

const getLoadMethod = async (...args: Parameters<typeof addTorrent>): Promise<string> => {
  const [method, params] = await addTorrent(...args);
  return args[1].isJSONCapable ? params[0][0].methodName : method;
};

beforeAll(() => {
  fs.mkdirSync(destination, {recursive: true});
  fs.writeFileSync(path.join(destination, 'file.bin'), 'test');
});

afterAll(() => {
  fs.rmSync(destination, {recursive: true, force: true});
});

describe('addTorrentsByFile load method', () => {
  it.each([
    {isJSONCapable: true, start: true, edited: 'load.start_edited', plain: 'load.start'},
    {isJSONCapable: true, start: false, edited: 'load.edited', plain: 'load.normal'},
    {isJSONCapable: false, start: true, edited: 'load.raw_start_edited', plain: 'load.raw_start'},
    {isJSONCapable: false, start: false, edited: 'load.raw_edited', plain: 'load.raw'},
  ])('JSON: $isJSONCapable, start: $start', async ({isJSONCapable, start, edited, plain}) => {
    // keeps the resume data of completed torrents where rTorrent requires it
    expect(await getLoadMethod(NEW_METHODS, {isJSONCapable, start, isCompleted: true})).toBe(edited);
    expect(await getLoadMethod(NEW_METHODS, {isJSONCapable, start, isCompleted: false})).toBe(plain);
    expect(await getLoadMethod(OLD_METHODS, {isJSONCapable, start, isCompleted: true})).toBe(plain);
  });

  it('replaces resume data already present in a completed torrent', async () => {
    const withResume = Buffer.from(
      bencode.encode({...bencode.decode(Buffer.from(file, 'base64')), libtorrent_resume: {bitfield: 999, files: []}}),
    ).toString('base64');

    const [, params] = await addTorrent(
      NEW_METHODS,
      {isJSONCapable: false, isCompleted: true, start: true},
      withResume,
    );

    const {bitfield, files} = bencode.decode(params[1]).libtorrent_resume;
    expect(bitfield).toBe(1);
    expect(files).toHaveLength(1);
  });
});
