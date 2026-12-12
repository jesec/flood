# Tasks

## 1. Capability contract

- [x] 1.1 Add `shared/schema/ClientCapabilities.ts` with the zod schema, `TorrentPriorityModel`, and the inferred `ClientCapabilities` type from design D1; verify with `pnpm run check-types`.
- [x] 1.2 Add `getCapabilities(): Promise<ClientCapabilities>` to the gateway interface and `BaseClientGatewayService` in `server/services/clientGatewayService.ts`, and declare a module-level baseline descriptor in each adapter; verify `pnpm run check-types` reports no missing implementations.

## 2. Adapter capabilities

- [x] 2.1 Implement the Deluge baseline (tags and torrent priority unsupported, add by URL and magnet supported, add base path and all move options unsupported, supported settings list) and make `setTorrentsTags` / `setTorrentsPriority` reject; verify with new `server/services/clientCapabilities.test.ts` using `pnpm test -- --project app server/services/clientCapabilities.test.ts`.
- [x] 2.2 Implement the Neptune baseline (file-only adding, tags supported, initial seeding / sequential / torrent priority unsupported, add base path supported, move options unsupported, speed-limit settings only) and make `setTorrentsPriority` reject; extend the capability test and verify with the same command.
- [x] 2.3 Implement the qBittorrent baseline (`torrentPriority: 'queue'`, all torrent actions supported, add base path supported, move files / check hash / move base path unsupported, mapped settings keys); extend the capability test and verify with the same command.
- [x] 2.4 Implement the rTorrent baseline (`torrentPriority: 'levels'`, all move options supported, magnet add unsupported) with `sequential` derived from `availableMethodCalls`, and use that value in the add path instead of the separate method check; extend the capability test with method-present and method-absent cases and verify with the same command.
- [x] 2.5 Implement the Transmission baseline (`torrentPriority: 'bandwidth'`, initial seeding / sequential unsupported, move check hash and base path unsupported) with a lazy, per-instance `rpc-version` probe that reports `tags` only at version 16 or later; extend the capability test with versions 15 and 16 and a probe-failure case, and verify with the same command.

## 3. Capabilities API

- [x] 3.1 Add `GET /api/client/capabilities` to `server/routes/api/client.ts` with the schema response, and extend `server/routes/api/client.test.ts` to assert the response shape and that an unauthenticated request is rejected; verify with `pnpm test -- --project app server/routes/api/client.test.ts`.

## 4. Frontend loading

- [x] 4.1 Add `ClientActions.fetchCapabilities()`, a `clientCapabilities` field on `SettingStore`, and the call in both `AuthActions` preload paths; verify with `pnpm run check-types`.
- [x] 4.2 Update `.storybook/mocks` so `MockStateStore` provides default capabilities, `ClientActions` and `SettingActions` hydrate them, and `FloodActions.startActivityStream` leaves capability-gated UI visible; verify with `pnpm run build-storybook`.

## 5. UI gating

- [x] 5.1 Filter client settings fields in `BandwidthTab`, `ConnectivityTab`, and `ResourcesTab` by `clientSettings`; add a `SettingsModal` story for a restricted client and verify with `pnpm run build-storybook` and its play function under `pnpm run test-storybook`.
- [x] 5.2 Gate the tag, initial-seeding, and sequential context-menu items on their capabilities; add a story that asserts the items are absent for Transmission and Deluge and present for rTorrent, verified with `pnpm run build-storybook` and `pnpm run test-storybook`.
- [x] 5.3 Render torrent priority per `torrentPriority` (`levels` meter, `queue` top/bottom, `bandwidth` low/normal/high, `none` hidden), add the queue action translations to `client/src/javascript/i18n/strings/en.json`, and verify with stories for each model plus `pnpm run build`.
- [x] 5.4 Gate the add-torrent modal: hide the URL tab when `add.url` is false, skip magnet protocol registration when `add.magnet` is false, and hide the sequential and base-path toggles when unsupported; verify with stories for Neptune, rTorrent, and Transmission plus `pnpm run build-storybook`.
- [x] 5.5 Gate the move modal controls on `move.files`, `move.checkHash`, and `move.basePath`; verify with stories for Deluge, rTorrent, and Transmission plus `pnpm run build-storybook`.

## 6. Integration checks

- [ ] 6.1 Run `pnpm run check-types`, `pnpm run lint`, `pnpm run build`, and `pnpm run test`, and confirm the Storybook workflow commands (`pnpm run build-storybook` followed by `pnpm run test-storybook` against `storybook-static`) pass.
- [ ] 6.2 Run the client integration projects affected by the adapter changes (`pnpm test -- --project rtorrent`, `--project qbittorrent`, `--project transmission`) and confirm no regressions in torrent actions or settings.

## 7. Stream delivery, cache, and file priority (follow-up)

- [x] 7.1 Cache the descriptor in `BaseClientGatewayService` (memoized `getCapabilities()` over a per-adapter `resolveCapabilities()`), clear it when a failed connection recovers, and update the five adapters and the mock client; verify with `pnpm run check-types`.
- [x] 7.2 Add `filePriority` to the schema (Neptune false, Deluge/qBittorrent/rTorrent/Transmission true), and update the capability test, route test, and Storybook fixtures; verify with `pnpm exec vitest run --project app server/services/clientCapabilities.test.ts server/routes/api/client.test.ts`.
- [x] 7.3 Emit `CLIENT_CAPABILITIES_UPDATE` in the activity stream initial snapshot before the torrent list, store it from `FloodActions`, register a `client-capabilities` UI dependency so the interface waits for it, remove the `AuthActions` fetches, and add the dependency label to `en.json`; verify with `pnpm run check-types` and Storybook.
- [x] 7.4 Hide the files-tab priority column and the set-priority select when `filePriority` is false; verify with stories for a client with and without file priority.

## Verification notes

- `pnpm run check-types`, `pnpm run lint`, `pnpm run build`, `pnpm run build-storybook`, and `pnpm exec vitest run --project app` (141 tests) pass.
- `pnpm run check-types`, `pnpm run lint`, `pnpm exec vitest run --project app` (148 tests), `pnpm run build-storybook`, and `pnpm run test-storybook` (72 tests) pass after the stream delivery, cache, and file-priority follow-up.
- The rtorrent, qbittorrent, and transmission Vitest projects could not run because their client binaries are not installed in this environment.

## Workflow follow-up

- Archive the change after review and after the implementation is verified.
