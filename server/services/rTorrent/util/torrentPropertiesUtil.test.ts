import {describe, expect, it} from 'vitest';

import {getAddTorrentPropertiesCalls, getTorrentStatusFromProperties} from './torrentPropertiesUtil';

const baseProperties = {
  isHashing: false,
  isComplete: true,
  isOpen: true,
  upRate: 0,
  downRate: 0,
  state: 1,
  message: '',
};

describe('getAddTorrentPropertiesCalls', () => {
  const options = {isBasePath: false, isSequential: false, isInitialSeeding: false, tags: ['linux']};

  it.each([
    {isBasePath: false, method: 'd.directory.set'},
    {isBasePath: true, method: 'd.directory_base.set'},
  ])('quotes the entire destination as one $method argument', ({isBasePath, method}) => {
    const calls = getAddTorrentPropertiesCalls({
      ...options,
      isBasePath,
      destination: String.raw`/data/a";b,\"c`,
    });

    expect(calls[2]).toBe(String.raw`${method}="/data/a\";b,\\\"c"`);
  });

  it('preserves literal directory names and the other load commands', () => {
    const destination = '/data/日本語 100%/$archive';
    expect(getAddTorrentPropertiesCalls({...options, destination})).toEqual([
      'd.tied_to_file.set=""',
      expect.stringMatching(/^d\.custom\.set=addtime,\d+$/),
      `d.directory.set="${destination}"`,
      'd.custom1.set="linux"',
    ]);
  });

  it('rejects relative destinations that could start with a command substitution', () => {
    expect(() => getAddTorrentPropertiesCalls({...options, destination: '$archive'})).toThrow('absolute path');
  });
});

describe('getTorrentStatusFromProperties', () => {
  it('maps Tracker: messages to warning instead of error', () => {
    expect(
      getTorrentStatusFromProperties({
        ...baseProperties,
        message: 'Tracker: [v4 : network error: ETIMEDOUT  |  v6 : network error: ENETUNREACH]',
      }),
    ).toEqual(['complete', 'seeding', 'warning', 'inactive']);
  });

  it('keeps non-tracker messages as error', () => {
    expect(
      getTorrentStatusFromProperties({
        ...baseProperties,
        isComplete: false,
        isOpen: false,
        state: 0,
        message: 'File chunk error: Permission denied',
      }),
    ).toEqual(['stopped', 'error', 'inactive']);
  });

  it('omits error and warning when message is empty', () => {
    expect(getTorrentStatusFromProperties({...baseProperties, upRate: 1024})).toEqual([
      'complete',
      'seeding',
      'active',
    ]);
  });

  it('reports hashing torrents as checking without an activity label', () => {
    expect(getTorrentStatusFromProperties({...baseProperties, isHashing: true})).toEqual(['checking']);
  });

  it('reports a complete stopped torrent as complete', () => {
    expect(getTorrentStatusFromProperties({...baseProperties, state: 0})).toEqual(['stopped', 'complete', 'inactive']);
  });

  it('warns a private torrent on any tracker message when tracker commands are available', () => {
    expect(
      getTorrentStatusFromProperties({
        ...baseProperties,
        isPrivate: true,
        trackerMessages: {total: 3, withMessage: 1},
      }),
    ).toEqual(['complete', 'seeding', 'warning', 'inactive']);
  });

  it('does not warn a public torrent when only some trackers report a message', () => {
    expect(
      getTorrentStatusFromProperties({
        ...baseProperties,
        isPrivate: false,
        trackerMessages: {total: 3, withMessage: 1},
      }),
    ).toEqual(['complete', 'seeding', 'inactive']);
  });

  it('warns a public torrent when every tracker reports a message', () => {
    expect(
      getTorrentStatusFromProperties({
        ...baseProperties,
        isPrivate: false,
        trackerMessages: {total: 3, withMessage: 3},
      }),
    ).toEqual(['complete', 'seeding', 'warning', 'inactive']);
  });

  it('does not warn a public torrent with no eligible trackers', () => {
    expect(
      getTorrentStatusFromProperties({
        ...baseProperties,
        isPrivate: false,
        trackerMessages: {total: 0, withMessage: 0},
      }),
    ).toEqual(['complete', 'seeding', 'inactive']);
  });

  it('treats d.message as a hard error when tracker commands are available', () => {
    expect(
      getTorrentStatusFromProperties({
        ...baseProperties,
        message: 'Tracker: [network error]',
        trackerMessages: {total: 1, withMessage: 0},
      }),
    ).toEqual(['complete', 'seeding', 'error', 'inactive']);
  });
});
