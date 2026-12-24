# Design

## Context

See proposal.md — Why.

- `server/services/clientGatewayService.ts` defines the adapter interface and a small `BaseClientGatewayService`; it has no capability surface today.
- Per-instance signals already exist:
  - rTorrent fetches `system.listMethods` in `static create()` and stores `availableMethodCalls` on the instance.
  - qBittorrent lazily resolves `apiVersion` per instance and switches between `paused` and `stopped` on it.
  - Deluge exposes `daemon.get_method_list`, currently used only by `testGateway`.
  - Transmission exposes `rpc-version` in its session properties but does not read it.
- Services are per user (`serviceInstances` keyed by user id), so two users can be connected to different clients or versions.
- The frontend preloads client and Flood settings in both auth paths (`AuthActions.login`, `AuthActions.verify`) and stores client settings in `SettingStore`; per-connection state (transfer history, torrent list, taxonomy) arrives through the activity stream's initial snapshot.

## Goals / Non-Goals

**Goals:**

- One capability descriptor per connected client instance, derived from a type-level baseline plus instance-level probing.
- A single source of truth used by the API, the adapters, and the UI.
- Unsupported operations fail explicitly; the UI never offers them.

**Non-Goals:**

- Queue-position display or reordering.
- Per-torrent speed limits.
- Correcting approximated torrent properties.
- Probing every client/version difference; only signals the adapters already have or can obtain cheaply.

## Decisions

### D1. Descriptor shape

```ts
type TorrentPriorityModel = 'levels' | 'queue' | 'bandwidth' | 'none';

interface ClientCapabilities {
  client: ClientConnectionSettings['client'];
  tags: boolean;
  initialSeeding: boolean;
  sequential: boolean;
  torrentPriority: TorrentPriorityModel;
  filePriority: boolean;
  add: {url: boolean; magnet: boolean; basePath: boolean};
  move: {files: boolean; checkHash: boolean; basePath: boolean};
  clientSettings: Array<ClientSettings>;
}
```

The descriptor describes what the client can do, not which controls exist. `filePriority` is separate from `torrentPriority`: it describes per-file priority levels in the files tab, which Neptune cannot represent (its API only exposes skip/normal and reports no per-file priority). `add.basePath` and `move.basePath` are separate because they differ per action (qBittorrent supports base path on add but not on move; rTorrent supports both).

Rejected: exposing a list of enabled UI action ids (couples the server to UI vocabulary); deriving capabilities from `-1`/`0` sentinels in `ClientSettings` (cannot express actions and is the fragility being removed).

### D2. Capabilities are per connection instance and computed asynchronously

`BaseClientGatewayService` gains `abstract getCapabilities(): Promise<ClientCapabilities>`. Each adapter composes a module-level type baseline with instance probing:

- rTorrent awaits its existing `availableMethodCalls` and reports `sequential` from `d.down.sequential.set`. The add path uses the same report instead of probing separately.
- Deluge, Neptune, and qBittorrent return their baseline; qBittorrent may later fold in `apiVersion` without changing the contract.

Version-dependent support is resolved inside the adapter, using the strongest signal the protocol offers: method lists where available (rTorrent `system.listMethods`, Deluge `daemon.get_method_list`), otherwise the advertised protocol version (Transmission `rpc-version`, qBittorrent `apiVersion`). Concretely, Transmission reports `tags` only when `rpc-version >= 16`: labels were added in Transmission 3.00 for `torrent-get`/`torrent-set` (rpc-version 16), and Flood applies tags through `torrent-set` after adding, so the `torrent-add` labels added in 4.0.0 (rpc-version 17) are not required.

Probes are lazy per instance and memoized; a failed probe reports the conservative value (unsupported) and is retried after the connection is re-established. The public descriptor contains only resolved booleans and enums, never version numbers, so the frontend stays stable as adapters refine detection.

`BaseClientGatewayService` owns the cache: `getCapabilities()` memoizes `resolveCapabilities()` (implemented per adapter) for the lifetime of the connection, and `processClientRequestSuccess` clears it when a previously failed connection starts succeeding. Adapters therefore only probe on the first request after a (re)connection, not once per API request or activity stream connection. No module-level cache keyed by client name: results belong to the gateway instance. Rejected: a static `Record<client, capabilities>` map (misses rTorrent's existing instance detection), a synchronous getter (cannot reflect detection), and caching per client type (wrong for multi-user/version mixes).

### D3. Delivery

`GET /api/client/capabilities` in `server/routes/api/client.ts` returns the cached descriptor, using `clientCapabilitiesSchema` from `shared/schema/ClientCapabilities.ts`. The existing authentication hook covers it.

The activity stream's initial snapshot also emits a `CLIENT_CAPABILITIES_UPDATE` event before `TORRENT_LIST_FULL_UPDATE`, alongside the transfer history, disk usage, taxonomy, and transfer summary snapshots in `server/middleware/clientActivityStream.ts`. The event carries the cached descriptor and `null` when the adapter cannot report one; the frontend satisfies the `client-capabilities` UI dependency either way, keeping gated controls hidden when support is unknown.

Rejected: only fetching over HTTP from `AuthActions` (capabilities then miss the activity stream reconnect cycle and the UI dependency graph); extending `GET /api/client/bootstrap` (the stream already carries the per-connection snapshot). Rejected: emitting capabilities after the torrent list (the loading overlay releases on `torrent-list`, so gated controls could render before capabilities are known).

### D4. Frontend loading and storage

- `FloodApp` registers a `client-capabilities` UI dependency next to the transfer history and torrent list dependencies, so the authenticated interface does not render before capabilities arrive.
- `FloodActions` handles `CLIENT_CAPABILITIES_UPDATE`, stores it through `SettingStore.handleClientCapabilitiesFetchSuccess`, and satisfies the dependency.
- The `AuthActions` preload no longer fetches capabilities; HTTP remains available for tooling and Storybook, where mocks hydrate the store explicitly.
- Components read the observable directly; no new hook or store. A `null` value hides capability-gated controls, which is only reachable before the stream snapshot arrives or in Storybook.

### D5. UI gating

- Context menu: build the tag, initial-seeding, sequential, and priority items conditionally.
- Add-torrent modal: `add.url` controls the URL entry; `add.magnet` controls the protocol handler registration and magnet input; `sequential` controls the sequential toggle; `add.basePath` controls the base-path toggle.
- Move modal: `move.files`, `move.checkHash`, and `move.basePath` control their respective inputs.
- Files tab: `filePriority` controls the per-row priority meter and the "Set Priority" toolbar select; Neptune hides both.
- Settings tabs: render a field only when its key is in `clientSettings`.
- No component branches on the client name; only capability values.

### D6. Priority control per model

- `levels`: existing `PriorityMeter` with `maxLevel: 3` (rTorrent).
- `queue`: "Move to top" / "Move to bottom" actions mapped to `TorrentPriority.HIGH` / `LOW` (qBittorrent).
- `bandwidth`: low / normal / high actions mapped to `TorrentPriority.LOW` / `NORMAL` / `HIGH` (Transmission), reusing the existing `priority.*` strings.
- `none`: no priority control (Deluge, Neptune).
- "Don't download" remains a file-content priority, not a torrent-priority choice.

### D7. Settings support lists

An adapter lists the keys it both reads in `getClientSettings` and writes in `setClientSettings`. Fields that are read-only or filled with placeholders are excluded, which is what removes the `-1`/`0` values from the form. The frontend sends only changed fields, so hidden fields are never written.

### D8. Explicit failures

Deluge `setTorrentsTags` / `setTorrentsPriority` and Neptune `setTorrentsPriority` throw instead of resolving. The UI already hides these actions; the API becomes honest for any consumer. Rejected: keeping silent no-ops for compatibility, which is the defect being fixed.

## Risks / Trade-offs

- **Descriptor drift** — an adapter adds a feature without updating its descriptor, so the UI hides a working action. → The base class makes the descriptor mandatory; a route test asserts each adapter's expected descriptor.
- **Stale cache** — capabilities cached for an instance outlive a client restart that changes method or version support. → The cache is cleared when the gateway observes a failed connection recovering; the next stream snapshot recomputes it.
- **Waiting on the stream** — the interface blocks on a new `client-capabilities` dependency. → A failed adapter report emits `null`, which still satisfies the dependency and keeps gated controls hidden instead of stalling the interface.
- **rTorrent detection failure** — `create()` falls back to `EMPTY_METHOD_CALLS`, so `sequential` reports false until reconnect. → Conservative and safe; status is recomputed on the next connection.
- **Hiding instead of disabling** — users get no explanation for a missing feature. → Accepted: the operation cannot succeed, and a disabled control with a client-specific reason adds UI and translation work without changing outcomes.
- **Incomplete version probes** — Deluge and Neptune have no version-gated capability modeled yet, and a fork may misreport its protocol version. → Prefer method presence where the protocol exposes it; unresolved cases keep the conservative baseline, and the descriptor can be refined without changing the API.
- **Breaking API behavior** — Deluge/Neptune no-op endpoints now return errors. → The only consumer is Flood's own client, which no longer calls them; no persisted state is affected.

## Migration Plan

- Additive endpoint and shared schema; no database or settings migration.
- Server and client ship in one bundle, so there is no version skew between capability data and gating logic.
- Rollback: revert the change; nothing is persisted.

## Open Questions

- Whether read-only client settings fields should be rendered disabled instead of hidden. Deferrable; the initial design hides them.
- Whether qBittorrent's `apiVersion` needs to gate any user-visible feature today. Deferrable; the internal `paused`/`stopped` choice does not change user-visible capability.
