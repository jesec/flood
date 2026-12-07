import {FC, useCallback, useEffect, useState} from 'react';
import {observer} from 'mobx-react-lite';
import {Trans} from '@lingui/react';

import {Checkbox} from '@client/ui';
import SettingStore from '@client/stores/SettingStore';
import TorrentActions from '@client/actions/TorrentActions';
import UIStore from '@client/stores/UIStore';

import type {TorrentTracker} from '@shared/types/TorrentTracker';

import Badge from '../../general/Badge';

const trackerTypes = ['http', 'udp', 'dht'];

const TorrentTrackers: FC = observer(() => {
  const [trackers, setTrackers] = useState<Array<TorrentTracker>>([]);

  const fetchTrackers = useCallback(() => {
    if (UIStore.activeModal?.id === 'torrent-details') {
      return TorrentActions.fetchTorrentTrackers(UIStore.activeModal.hash).then((data) => {
        if (data != null) {
          setTrackers(data);
        }
      });
    }

    return Promise.resolve();
  }, []);

  useEffect(() => {
    fetchTrackers();
  }, [fetchTrackers]);

  const trackerCount = trackers.length;
  const canDisableTrackers = SettingStore.clientCapabilities?.trackers.disable ?? false;
  const hasTier = trackers.some((tracker) => tracker.tier != null);
  const hasMessage = trackers.some((tracker) => tracker.message != null);
  const columnCount = 2 + Number(canDisableTrackers) + Number(hasTier) + Number(hasMessage);

  const trackerDetails = trackers.map((tracker, index) => (
    // The same URL may be listed more than once, so the index is the only stable identity.
    <tr key={index}>
      {canDisableTrackers ? (
        <td className="torrent-details__trackers--enabled">
          <Checkbox
            id={`tracker-enabled-${index}`}
            checked={tracker.isEnabled !== false}
            onClick={() => {
              if (UIStore.activeModal?.id === 'torrent-details') {
                TorrentActions.setTrackerEnabled(UIStore.activeModal.hash, {
                  indices: [index],
                  isEnabled: tracker.isEnabled === false,
                }).then(fetchTrackers);
              }
            }}
          />
        </td>
      ) : null}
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
            {canDisableTrackers ? (
              <th className="torrent-details__table__heading--secondary torrent-details__trackers--enabled">
                <Trans id="torrents.details.trackers.enabled" />
              </th>
            ) : null}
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
});

export default TorrentTrackers;
