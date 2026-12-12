# Proposal

## Why

Flood's torrent details modal shows a Trackers tab, but it only lists each tracker's URL and protocol type. When a tracker fails or announces slowly, users cannot see the tracker status, peer counts, or tracker message in Flood (see issue #647 for qBittorrent) and have to open the native client web UI. Transmission, qBittorrent, and Neptune already return this per-tracker data from their APIs.

## What Changes

- Extend `TorrentTracker` with optional per-tracker detail fields (`tier`, `status`, `seeds`, `leechers`, `downloads`, `nextAnnounce`, `message`) so clients that do not expose a field remain valid.
- Map the available per-tracker fields in the Transmission, qBittorrent, Neptune, and Deluge adapters; rTorrent keeps its current URL/type-only output.
- Document the `GET /api/torrents/{hash}/trackers` response with a Zod schema instead of `z.unknown()`, so the OpenAPI spec reflects the new fields.
- Render the extra columns in the torrent details Trackers tab only when at least one tracker supplies the data; the tab requests the tracker list when it is opened and shows the existing empty-state message when there are no trackers.
- Keep per-tracker messages out of the torrent list and activity stream: per-tracker details are returned only by the per-torrent trackers endpoint requested when the Trackers tab is opened.
- Add the new UI labels to the English catalog and enrich the Storybook tracker fixtures.

## Capabilities

### New Capabilities

- `torrent-trackers`: exposing per-tracker details for a torrent through the API and displaying them in the torrent details Trackers tab.

### Modified Capabilities

## Impact

- `shared/types/TorrentTracker.ts`, `shared/schema/api/torrents.ts`
- `server/services/{Transmission,qBittorrent,Neptune,Deluge}/clientGatewayService.ts` and their `util/torrentPropertiesUtil.ts`
- `server/routes/api/torrents.ts`, `server/routes/api/torrents.test.ts`
- `client/src/javascript/components/modals/torrent-details-modal/TorrentTrackers.tsx`
- `client/src/javascript/i18n/strings/en.json`, `.storybook/mocks/_fixtures.ts`
- No database or settings changes; no breaking API change because all new fields are optional.
