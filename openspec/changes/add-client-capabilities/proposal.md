# Proposal

## Why

Flood presents the same interface for every torrent client, but the adapters differ in what they can actually do. Transmission throws on sequential download and initial seeding, Deluge silently accepts and discards tags and torrent priority, Neptune cannot add torrents by URL or magnet at all, and the client settings form shows `-1`/`0` placeholder values for fields a client does not expose. The frontend cannot tell the difference: it only knows `authMethod`, so users discover each limitation by triggering a failed or no-op action, and settings that appear editable are silently dropped on save.

## What Changes

- Introduce a `ClientCapabilities` contract: a per-client descriptor of supported torrent actions, add/move options, torrent and per-file priority semantics, and client settings fields.
- Require every client adapter (Deluge, Neptune, qBittorrent, rTorrent, Transmission) to declare its capabilities; rTorrent derives `sequential` from its existing runtime method detection.
- Expose the connected client's capabilities at `GET /api/client/capabilities`.
- Cache capabilities per client gateway instance and invalidate the cache when the connection is re-established, so the activity stream snapshot does not probe the client on every connection.
- Deliver capabilities with the activity stream's initial snapshot, the same initialization that loads transfer history, torrent list, and taxonomy; the interface waits for it through the UI dependency list.
- Hide controls the client does not support:
  - settings fields absent from the client's supported settings list;
  - context-menu actions: set tags, initial seeding, sequential download, torrent priority;
  - add-torrent options: URL tab, magnet handler, sequential toggle, base-path toggle;
  - move options: move files, check hash after move;
  - files tab: per-file priority, when the client cannot represent priority levels.
- Render torrent priority according to client semantics instead of always showing the four-level meter: levels (rTorrent), queue top/bottom (qBittorrent), bandwidth priority (Transmission), hidden (Deluge, Neptune).
- **BREAKING** Deluge `setTorrentsTags` and `setTorrentsPriority`, and Neptune `setTorrentsPriority`, now reject instead of resolving successfully.
- Out of scope: queue-position display and reordering, per-torrent speed limits, and correcting approximated torrent properties (for example Transmission peer totals and Deluge/qBittorrent session-directory guesses).

## Capabilities

### New Capabilities

- `client-capabilities`: the per-client feature contract, how Flood exposes it, and how the API and UI behave when a feature is unsupported.

### Modified Capabilities

None.

## Impact

- `shared/types/ClientCapabilities.ts` (new), `shared/schema/api/client.ts`, `shared/schema/ClientSettings.ts`.
- `server/services/clientGatewayService.ts` and all five adapters under `server/services/`.
- `server/routes/api/client.ts` and its route test.
- `client/src/javascript/actions/ClientActions.ts`, `SettingStore`, and the settings modal tabs.
- `client/src/javascript/components/torrent-list/TorrentListContextMenu.tsx`, `PriorityMeter`, the add-torrents modal, and the move-torrents modal.
- Lingui catalogs if any new label is introduced; no database or settings migration.
