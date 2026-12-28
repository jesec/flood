import path from 'node:path';

import type {TorrentStatus} from '@shared/constants/torrentStatusMap';
import type {AddTorrentByFileOptions} from '@shared/schema/api/torrents';
import type {TorrentProperties} from '@shared/types/Torrent';

import truncateTo from './numberUtils';

export const getTorrentETAFromProperties = (
  selectedSizeBytes: number,
  downRate: number,
  bytesDone: number,
): TorrentProperties['eta'] => {
  if (downRate > 0 && selectedSizeBytes > 0) {
    return (selectedSizeBytes - bytesDone) / downRate;
  }

  return -1;
};

export const getTorrentPercentCompleteFromProperties = (
  selectedSizeBytes: number,
  bytesDone: number,
): TorrentProperties['percentComplete'] => {
  if (!selectedSizeBytes) {
    return 0;
  }

  const percentComplete = (bytesDone / selectedSizeBytes) * 100;

  if (percentComplete > 0 && percentComplete < 10) {
    return Number(truncateTo(percentComplete, 2));
  }
  if (percentComplete > 10 && percentComplete < 100) {
    return Number(truncateTo(percentComplete, 1));
  }

  return percentComplete;
};

export type TrackerMessageSummary = {
  total: number;
  withMessage: number;
};

export const getTorrentStatusFromProperties = (
  processingTorrentProperties: Record<string, unknown>,
): TorrentProperties['status'] => {
  const {isHashing, isComplete, isOpen, isPrivate, upRate, downRate, state, message, trackerMessages} =
    processingTorrentProperties;

  const torrentStatus: Array<TorrentStatus> = [];

  if (isHashing) {
    torrentStatus.push('checking');
  } else if (isComplete && isOpen && state) {
    torrentStatus.push('complete');
    torrentStatus.push('seeding');
  } else if (isComplete && isOpen && !state) {
    torrentStatus.push('stopped');
    torrentStatus.push('complete');
  } else if (isComplete && !isOpen) {
    torrentStatus.push('stopped');
    torrentStatus.push('complete');
  } else if (!isComplete && isOpen && state) {
    torrentStatus.push('downloading');
  } else if (!isComplete && isOpen && !state) {
    torrentStatus.push('stopped');
  } else if (!isComplete && !isOpen) {
    torrentStatus.push('stopped');
  }

  if (trackerMessages === undefined) {
    if (typeof message === 'string' && message.length) {
      // rTorrent writes failed tracker announces to d.message as "Tracker: [...]",
      // which can happen on dead backup trackers even while the torrent is healthy.
      torrentStatus.push(message.startsWith('Tracker:') ? 'warning' : 'error');
    }
  } else {
    const {total, withMessage} = trackerMessages as TrackerMessageSummary;

    if (isPrivate ? withMessage > 0 : total > 0 && withMessage === total) {
      torrentStatus.push('warning');
    }

    if (typeof message === 'string' && message.length) {
      torrentStatus.push('error');
    }
  }

  if (!isHashing) {
    if (upRate !== 0 || downRate !== 0) {
      torrentStatus.push('active');
    } else {
      torrentStatus.push('inactive');
    }
  }

  return torrentStatus;
};

export const encodeTags = (tags: TorrentProperties['tags']): string => {
  return tags
    .reduce((accumulator: Array<string>, currentTag) => {
      const tag = encodeURIComponent(currentTag.trim());

      if (tag !== '' && accumulator.indexOf(tag) === -1) {
        accumulator.push(tag);
      }

      return accumulator;
    }, [])
    .join(',');
};

const SEQUENTIAL_SET_METHOD = 'd.down.sequential.set';

export const getAddTorrentPropertiesCalls = ({
  destination,
  isBasePath,
  isSequential,
  isInitialSeeding,
  tags,
}: Required<
  Pick<AddTorrentByFileOptions, 'destination' | 'isBasePath' | 'isSequential' | 'isInitialSeeding' | 'tags'>
>) => {
  // rTorrent evaluates a leading '$' even in a quoted argument.
  if (!path.isAbsolute(destination)) {
    throw new Error('rTorrent destination must be an absolute path');
  }

  // In rTorrent's load commands a backslash escapes the next character.
  const escapedDestination = destination.replace(/["\\]/g, '\\$&');
  const result: Array<string> = [
    'd.tied_to_file.set=""',
    `d.custom.set=addtime,${Math.round(Date.now() / 1000)}`,
    `${isBasePath ? 'd.directory_base.set' : 'd.directory.set'}="${escapedDestination}"`,
  ];

  if (tags.length > 0) {
    result.push(`d.custom1.set="${encodeTags(tags)}"`);
  }

  if (isSequential) {
    result.push(`${SEQUENTIAL_SET_METHOD}=1`);
  }

  if (isInitialSeeding) {
    result.push(`d.connection_seed.set=initial_seed`);
  }

  return result;
};
