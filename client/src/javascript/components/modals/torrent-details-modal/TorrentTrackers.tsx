import {FC, useEffect, useState} from 'react';
import {Trans} from '@lingui/react';

import TorrentActions from '@client/actions/TorrentActions';
import UIStore from '@client/stores/UIStore';

import type {TorrentTracker} from '@shared/types/TorrentTracker';

import Badge from '../../general/Badge';

const trackerTypes = ['http', 'udp', 'dht'];

const TorrentTrackers: FC = () => {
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
  const hasMessage = trackers.some((tracker) => tracker.message != null);
  const columnCount = 2 + Number(hasTier) + Number(hasMessage);

  const trackerDetails = trackers.map((tracker) => (
    <tr key={tracker.url}>
      {hasTier ? <td className="torrent-details__trackers--tier">{tracker.tier ?? null}</td> : null}
      <td className="torrent-details__trackers--type">{trackerTypes[tracker.type - 1]}</td>
      <td className="torrent-details__trackers--url" title={tracker.url}>
        {tracker.url}
      </td>
      {hasMessage ? (
        <td className="torrent-details__trackers--message" title={tracker.message ?? undefined}>
          {tracker.message ?? null}
        </td>
      ) : null}
    </tr>
  ));

  return (
    <div className="torrent-details__trackers torrent-details__section">
      <table className="torrent-details__table table">
        <thead className="torrent-details__table__heading">
          <tr>
            {hasTier ? (
              <th className="torrent-details__table__heading--secondary torrent-details__trackers--tier">
                <Trans id="torrents.details.trackers.tier" />
              </th>
            ) : null}
            <th className="torrent-details__table__heading--secondary torrent-details__trackers--type">
              <Trans id="torrents.details.trackers.type" />
            </th>
            <th className="torrent-details__table__heading--primary">
              <Trans id="torrents.details.trackers" />
              <Badge>{trackerCount}</Badge>
            </th>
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
