# Tasks

## 1. Shared tracker contract

- [x] 1.1 Add `TorrentTrackerStatus` enum and optional `tier`, `status`, `seeds`, `leechers`, `downloads`, `nextAnnounce`, `message` fields to `shared/types/TorrentTracker.ts`; verify `pnpm run check-types` passes.
- [x] 1.2 Add a `torrentTrackerSchema` to `shared/schema/api/torrents.ts` (optional fields, enum values) and use it for the `200` response of `GET /api/torrents/{hash}/trackers`; verify the route test still passes and `/api/openapi.json` documents the fields.

## 2. Client adapter mappings

- [x] 2.1 Add a qBittorrent tracker mapping helper in `server/services/qBittorrent/util/torrentPropertiesUtil.ts` (status, tier, seeds, leechers, downloads, message) and use it from the gateway; verify with unit tests covering the working, updating, not-contacted, and error statuses plus omitted fields.
- [x] 2.2 Add a Transmission tracker mapping helper in `server/services/Transmission/util/torrentPropertiesUtil.ts` (tier, counts, next announce time, message, derived status) and use it from the gateway; verify with unit tests for successful, in-progress, failed, and never-announced trackers.
- [x] 2.3 Map Neptune `tier`/`message` in the gateway; verify with a unit test that no other detail fields are emitted.
- [x] 2.4 Map Deluge tracker `tier`/`message` in `server/services/Deluge/util/torrentPropertiesUtil.ts` and use it from the gateway; verify with a unit test that no other detail fields are emitted.
- [x] 2.5 Confirm rTorrent and the mock client still return only `url`/`type` where no details exist; verify `pnpm run check-types` passes.

## 3. API coverage

- [x] 3.1 Enrich the mock client's tracker records so the app test can assert detail fields; extend the `GET /api/torrents/{hash}/trackers` test to check status, tier, counts, and message; verify with `pnpm exec vitest run --project app server/routes/api/torrents.test.ts`.

## 4. Trackers tab

- [x] 4.1 Rework `client/src/javascript/components/modals/torrent-details-modal/TorrentTrackers.tsx` to request the tracker list when the tab opens (the existing fetch-on-mount behavior), render optional columns only when the data exists, format tier/counts/next announce/status, wrap messages, and show the no-tracker-data message; verify `pnpm run check-types` and `pnpm run lint` pass.
- [x] 4.2 Add the new labels to `client/src/javascript/i18n/strings/en.json` and enrich `MOCK_TORRENT_TRACKER_LIST` in `.storybook/mocks/_fixtures.ts`; verify the Trackers tab in Storybook shows the extra columns and falls back to URL/type for a URL-only list.

## 5. Verification

- [x] 5.1 Run `pnpm run format-source`, `pnpm run check-source-formatting`, `pnpm run check-types`, `pnpm run lint`, and the affected Vitest projects (`app`, plus driver projects whose util tests changed); confirm all pass.
- [x] 5.2 Review the final diff for unrelated changes and confirm the API response shape matches the spec in `specs/torrent-trackers/spec.md`, and that tracker messages are only served by the trackers endpoint.

## Workflow follow-up

- Archive the change after review with `openspec archive`.
