import {describe, expect, it} from 'vitest';

import {getMethodCalls} from '../../util/rTorrentMethodCallUtil';
import torrentListMethodCallConfigs from './torrentList';

const transformTrackerMessages = torrentListMethodCallConfigs.trackerMessages.transformValue;
const trackerMessagesIndex = Object.keys(torrentListMethodCallConfigs).indexOf('trackerMessages');
const requiredMethods = torrentListMethodCallConfigs.trackerMessages.requiredMethods;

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
    expect(transformTrackerMessages('')).toEqual({total: 0, withMessage: 0});
  });

  it('reports the commands as unavailable for the false placeholder response', () => {
    expect(transformTrackerMessages(false)).toBeUndefined();
    expect(transformTrackerMessages(0)).toBeUndefined();
  });
});

describe('getMethodCalls', () => {
  it('uses the nested tracker multicall when all required commands are available', () => {
    const methodCalls = getMethodCalls(torrentListMethodCallConfigs, [...requiredMethods]);

    expect(methodCalls).toHaveLength(Object.keys(torrentListMethodCallConfigs).length);
    expect(methodCalls[trackerMessagesIndex]).toContain('string.length');
    expect(methodCalls[trackerMessagesIndex]).toContain('t.error_message');
    expect(methodCalls[trackerMessagesIndex]).toContain('t.warning_message');
  });

  it('uses the false placeholder when a required command is missing', () => {
    const methodList = requiredMethods.filter((method) => method !== 't.error_message');

    expect(getMethodCalls(torrentListMethodCallConfigs, methodList)[trackerMessagesIndex]).toBe('false=');
  });
});
