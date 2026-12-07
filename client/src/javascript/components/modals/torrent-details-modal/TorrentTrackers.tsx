import {FC, useEffect, useState} from 'react';
import {Trans, useLingui} from '@lingui/react';

import TorrentActions from '@client/actions/TorrentActions';
import UIStore from '@client/stores/UIStore';
import {formatDate} from '@client/util/format';

import type {TorrentTracker} from '@shared/types/TorrentTracker';
import {TorrentTrackerStatus} from '@shared/types/TorrentTracker';

import Badge from '../../general/Badge';

const STATUS_TRANSLATION_IDS: Record<TorrentTrackerStatus, string> = {
  [TorrentTrackerStatus.NOT_CONTACTED]: 'torrents.details.trackers.status.not.contacted',
  [TorrentTrackerStatus.WORKING]: 'torrents.details.trackers.status.working',
  [TorrentTrackerStatus.UPDATING]: 'torrents.details.trackers.status.updating',
  [TorrentTrackerStatus.ERROR]: 'torrents.details.trackers.status.error',
};

const trackerTypes = ['http', 'udp', 'dht'];

const TorrentTrackers: FC = () => {
  const {i18n} = useLingui();
  const [trackers, setTrackers] = useState<Array<TorrentTracker>>([]);

  useEffect(() => {
    if (UIStore.activeModal?.id === 'torrent-details') {
      TorrentActions.fetchTorrentTrackers(UIStore.activeModal?.hash).then((data) => {
        if (data != null) {
          setTrackers(data);
        }
      });
    }
  }, []);

  const trackerCount = trackers.length;
  const hasTier = trackers.some((tracker) => tracker.tier != null);
  const hasStatus = trackers.some((tracker) => tracker.status != null);
  const hasSeeds = trackers.some((tracker) => tracker.seeds != null);
  const hasLeechers = trackers.some((tracker) => tracker.leechers != null);
  const hasDownloads = trackers.some((tracker) => tracker.downloads != null);
  const hasNextAnnounce = trackers.some((tracker) => tracker.nextAnnounce != null && tracker.nextAnnounce > 0);
  const hasMessage = trackers.some((tracker) => tracker.message != null);
  const columnCount =
    2 + [hasTier, hasStatus, hasSeeds, hasLeechers, hasDownloads, hasNextAnnounce, hasMessage].filter(Boolean).length;

  const trackerDetails = trackers.map((tracker) => (
    <tr key={tracker.url}>
      <td className="torrent-details__trackers--url">{tracker.url}</td>
      <td>{trackerTypes[tracker.type - 1]}</td>
      {hasTier ? <td>{tracker.tier ?? null}</td> : null}
      {hasStatus ? (
        <td>{tracker.status != null ? <Trans id={STATUS_TRANSLATION_IDS[tracker.status]} /> : null}</td>
      ) : null}
      {hasSeeds ? <td>{tracker.seeds ?? null}</td> : null}
      {hasLeechers ? <td>{tracker.leechers ?? null}</td> : null}
      {hasDownloads ? <td>{tracker.downloads ?? null}</td> : null}
      {hasNextAnnounce ? (
        <td>
          {tracker.nextAnnounce != null && tracker.nextAnnounce > 0
            ? formatDate(i18n.locale, new Date(tracker.nextAnnounce * 1000), {
                month: 'short',
                day: '2-digit',
                hour: 'numeric',
                minute: 'numeric',
              })
            : null}
        </td>
      ) : null}
      {hasMessage ? <td className="torrent-details__trackers--message">{tracker.message ?? null}</td> : null}
    </tr>
  ));

  return (
    <div className="torrent-details__trackers torrent-details__section">
      <table className="torrent-details__table table">
        <thead className="torrent-details__table__heading">
          <tr>
            <th className="torrent-details__table__heading--primary">
              <Trans id="torrents.details.trackers" />
              <Badge>{trackerCount}</Badge>
            </th>
            <th className="torrent-details__table__heading--secondary">
              <Trans id="torrents.details.trackers.type" />
            </th>
            {hasTier ? (
              <th className="torrent-details__table__heading--secondary">
                <Trans id="torrents.details.trackers.tier" />
              </th>
            ) : null}
            {hasStatus ? (
              <th className="torrent-details__table__heading--secondary">
                <Trans id="torrents.details.trackers.status" />
              </th>
            ) : null}
            {hasSeeds ? (
              <th className="torrent-details__table__heading--secondary">
                <Trans id="torrents.details.trackers.seeds" />
              </th>
            ) : null}
            {hasLeechers ? (
              <th className="torrent-details__table__heading--secondary">
                <Trans id="torrents.details.trackers.leeches" />
              </th>
            ) : null}
            {hasDownloads ? (
              <th className="torrent-details__table__heading--secondary">
                <Trans id="torrents.details.trackers.downloaded" />
              </th>
            ) : null}
            {hasNextAnnounce ? (
              <th className="torrent-details__table__heading--secondary">
                <Trans id="torrents.details.trackers.next.announce" />
              </th>
            ) : null}
            {hasMessage ? (
              <th className="torrent-details__table__heading--secondary">
                <Trans id="torrents.details.trackers.message" />
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {trackerDetails.length > 0 ? (
            trackerDetails
          ) : (
            <tr>
              <td colSpan={columnCount}>
                <Trans id="torrents.details.trackers.no.data" />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default TorrentTrackers;
