/**
 * @file confirmTorrentTags.ts
 * @date 07/12/2026
 * @brief Parse torrent tag input and confirm native Deluge label creation.
 */

import {i18n} from '@lingui/core';

import AlertStore from '@client/stores/AlertStore';
import SettingStore from '@client/stores/SettingStore';
import TorrentFilterStore from '@client/stores/TorrentFilterStore';

import {normalizeDelugeLabel} from '@shared/util/delugeLabel';

/** Keep comma-separated Deluge input intact so that multiple labels fail validation. */
export const parseTorrentTags = (input?: string): string[] => {
  if (!input) {
    return [];
  }
  const tags = input.split(',');
  return SettingStore.clientCapabilities?.tagLimit === 1 ? tags : tags.filter(Boolean);
};

export const isKnownDelugeLabel = (label: string): boolean =>
  SettingStore.clientTags?.includes(label) === true ||
  (label !== 'untagged' && TorrentFilterStore.taxonomy.tagCounts[label] > 0);

/**
 * Prompt only if this client uses native labels and the requested label is missing.
 *
 * @param tags Requested torrent tags.
 * @return True authorises creation, false submits without creation, and null cancels.
 */
export const confirmTorrentTags = (tags: string[] = []): boolean | null => {
  const capabilities = SettingStore.clientCapabilities;
  if (!capabilities?.tags || capabilities.tagLimit !== 1 || tags.length === 0) {
    return false;
  }

  const label = normalizeDelugeLabel(tags);
  if (label === null) {
    AlertStore.add({id: 'torrents.deluge.label.invalid', type: 'error'});
    return null;
  }

  if (isKnownDelugeLabel(label)) {
    return false;
  }

  if (SettingStore.clientTags == null) {
    AlertStore.add({id: 'torrents.deluge.label.unavailable', type: 'error'});
    return null;
  }

  return window.confirm(i18n._('torrents.deluge.label.confirm', {label})) ? true : null;
};
