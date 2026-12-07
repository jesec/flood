import {describe, expect, it} from 'vitest';

import torrentListMethodCallConfigs, {getTorrentListMethodCalls, hasTrackerMessageCommands} from './torrentList';

const transformTrackerMessages = torrentListMethodCallConfigs.trackerMessages.transformValue;
const trackerMessagesIndex = Object.keys(torrentListMethodCallConfigs).indexOf('trackerMessages');

describe('trackerMessages transformer', () => {
  it('counts enabled HTTP and UDP trackers with a message', () => {
    expect(transformTrackerMessages('115|0|||120|3|||')).toEqual({total: 2, withMessage: 2});
  });

  it('ignores disabled trackers', () => {
    expect(transformTrackerMessages('015|0|||')).toEqual({total: 0, withMessage: 0});
  });

  it('ignores DHT trackers', () => {
    expect(transformTrackerMessages('135|0|||')).toEqual({total: 0, withMessage: 0});
  });

  it('counts eligible trackers with empty messages', () => {
    expect(transformTrackerMessages('110|0|||')).toEqual({total: 1, withMessage: 0});
  });

  it('ignores empty and non-string values', () => {
    expect(transformTrackerMessages('')).toEqual({total: 0, withMessage: 0});
    expect(transformTrackerMessages(false)).toEqual({total: 0, withMessage: 0});
  });
});

describe('hasTrackerMessageCommands', () => {
  it('requires all three commands', () => {
    expect(hasTrackerMessageCommands(['t.error_message', 't.warning_message', 'string.length'])).toBe(true);
    expect(hasTrackerMessageCommands(['t.error_message', 't.warning_message'])).toBe(false);
    expect(hasTrackerMessageCommands(['t.error_message', 'string.length'])).toBe(false);
    expect(hasTrackerMessageCommands(['t.warning_message', 'string.length'])).toBe(false);
  });
});

describe('getTorrentListMethodCalls', () => {
  it('uses the nested tracker multicall when the commands are available', () => {
    const methodCalls = getTorrentListMethodCalls(['t.error_message', 't.warning_message', 'string.length']);

    expect(methodCalls).toHaveLength(Object.keys(torrentListMethodCallConfigs).length);
    expect(methodCalls[trackerMessagesIndex]).toContain('string.length');
    expect(methodCalls[trackerMessagesIndex]).toContain('t.error_message');
    expect(methodCalls[trackerMessagesIndex]).toContain('t.warning_message');
    expect(methodCalls[trackerMessagesIndex]).not.toContain('t.error_message=');
  });

  it('uses the false placeholder when the commands are not available', () => {
    expect(getTorrentListMethodCalls([])[trackerMessagesIndex]).toBe('false=');
    expect(getTorrentListMethodCalls(['t.error_message'])[trackerMessagesIndex]).toBe('false=');
  });

  it('keeps the tracker multicall when availability filtering runs first', () => {
    const applyAvailability = (methodCalls: Array<string>) => methodCalls.map(() => 'false=');
    const methodCalls = getTorrentListMethodCalls(
      ['t.error_message', 't.warning_message', 'string.length'],
      applyAvailability,
    );

    expect(methodCalls[trackerMessagesIndex]).toContain('string.length');
  });
});
