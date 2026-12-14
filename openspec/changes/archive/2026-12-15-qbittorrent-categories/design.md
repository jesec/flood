# Design

## Context

See proposal.md — Why.

- `TorrentProperties` has no category field; qBittorrent's `torrents/info` response already contains `category`, but `server/services/qBittorrent/clientGatewayService.ts` drops it.
- Filter dimensions are wired end to end: filter state in `client/src/javascript/stores/TorrentFilterStore.ts`, matching in `client/src/javascript/util/filterTorrents.ts`, sidebar sections in `client/src/javascript/components/sidebar/`, and server-computed counts/sizes in `server/services/taxonomyService.ts` delivered through the activity stream.
- `ClientCapabilities` already gates client-specific UI and is delivered over both `GET /api/client/capabilities` and the activity stream snapshot. Capability baselines live per adapter under `server/services/<client>/capabilities.ts`.
- qBittorrent category semantics (verified against qBittorrent source): a torrent has zero or one category; `torrents/add` auto-creates a valid missing category and falls back to uncategorized for an invalid name; `torrents/setCategory` fails unless a non-empty category already exists; `categories` are flat strings with `/` separators, and qBittorrent's own filter treats a parent category as matching its descendants; API endpoints `torrents/categories` (complete category definitions, including categories with no torrents), `torrents/createCategory`, and `torrents/setCategory` exist.
- Torrent polling runs every 2 seconds while a user is connected (`torrentClientPollInterval`), so adding a category-list request to every poll would multiply qBittorrent requests; the activity stream initial snapshot already carries per-connection state (capabilities, transfer history, disk usage, taxonomy) before the torrent list renders.
- The add-torrents routes pass normalized options (with defaults) to every adapter; schemas for add options live in `shared/schema/api/torrents.ts`.

## Goals / Non-Goals

**Goals:**

- Treat category as a first-class, single-value torrent property with the same server-computed taxonomy and persisted filter lifecycle as tags/trackers.
- Match qBittorrent's hierarchy semantics for filtering and counts while keeping the UI a single-select flat list.
- Gate every category control through a new `categories` capability, with explicit rejection from unsupported adapters.
- Make add and edit category assignment work through the real qBittorrent API, creating missing categories before assignment.

**Non-Goals:**

- Category definition management (save paths, share limits, rename/remove categories) — only implicit creation when assigning a new category name.
- Category support in other adapters or in RSS feed download rules.
- Showing empty categories with zero torrents in the sidebar filter; the sidebar remains torrent-derived, while the complete category list is used for assignment suggestions.

## Decisions

### D1. Category is a scalar string, empty means uncategorized

`TorrentProperties.category: string` holds the full qBittorrent category name and `''` when none. The qBittorrent adapter copies `info.category`; Deluge, Neptune, rTorrent, and Transmission always return `''` (and the mock client does the same). This rejects modelling categories as an array or reusing `tags`: qBittorrent exposes tags and categories as distinct concepts, and each torrent has at most one category, so a scalar keeps the filter single-select and the API unambiguous. Add options and the set endpoint use the same scalar with `''` meaning clear.

### D2. Hierarchical taxonomy counts and a single-select filter state

qBittorrent treats a category filter as matching the category and any descendant (`movies` matches `movies/anime`). To keep sidebar counts consistent with filter results, `TaxonomyService` increments counts/sizes for every ancestor prefix of a torrent's category (`movies/anime/2024` increments `movies`, `movies/anime`, and `movies/anime/2024`). The taxonomy adds `categoryCounts` and `categorySizes` keyed by named category plus `''` for the all-torrents bucket (existing convention), and separate `uncategorizedCount` / `uncategorizedSize` fields for empty categories. Separate fields avoid using `''` both for “all” and “uncategorized”; a reserved sentinel string would collide with a real category named that sentinel. The counts are reset and rebuilt by the existing `PROCESS_TORRENT_LIST_START` / `PROCESS_TORRENT` / `PROCESS_TORRENT_LIST_END` hooks and streamed through existing taxonomy diffs.

`TorrentFilterStore` stores `categoryFilter: string | null` (`null` = All, `''` = Uncategorized, non-empty = category name), single-select (`setCategoryFilter` replaces the value), persisted in the existing `sidebarFilters` localStorage entry and cleared by `clearAllFilters`. A new `UISidebarFilterCategory` Flood settings boolean (default `true`, schema + settings modal toggle) controls section visibility, in addition to capability gating. `filterTorrents` gains a `category` filter type: `''` matches an empty category; a non-empty filter matches `torrent.category === filter || torrent.category.startsWith(`${filter}/`)`.

The sidebar section `CategoryFilters` renders `All`, sorted named categories with count/size, and `Uncategorized` when its count is non-zero. It hides when the setting is off, when capabilities do not report `categories`, or when no named categories exist (matching how `TagFilters` hides an all-untagged list).

### D3. Category support is a client capability

`ClientCapabilities` gains optional `categories?: boolean`; absent/`undefined` means unsupported, so unrelated adapters do not need to declare it. The qBittorrent adapter declares its category capability in `server/services/qBittorrent/capabilities.ts` (`qBittorrentCapabilities.categories = true`); the other four baselines and the mock client omit it (stories that exercise category UI override the mock capability with `categories: true`). Capability gating is preferred over inferring support from whether category data appears: the flag also controls write UI, and it matches the existing capability mechanism delivered before the torrent list renders.

### D4. Add-torrent category flows through the existing request options

`addTorrentByURLSchema` and `addTorrentByFileSchema` gain `category: string().optional()`. The routes forward `category: category ?? ''` to `addTorrentsByURL` / `addTorrentsByFile`. Because adapters type these parameters as `Required<AddTorrentByFileOptions>`, every adapter that recursively forwards URL adds to file adds passes `category` through unchanged. `QBittorrentClientGatewayService` passes `category` into its existing `QBittorrentTorrentsAddOptions` for both torrents-add calls; qBittorrent creates valid missing categories itself and leaves invalid inputs uncategorized.

The add-torrents URL and file forms add a single-value category field rendered only when `capabilities?.categories` is true. A shared `CategorySelect` component (textbox plus dropdown of existing categories from the complete category list, free text allowed, empty = no category) is used by both forms and the set-category modal.

### D5. Setting categories on existing torrents

New `setTorrentsCategorySchema` (`hashes` non-empty, `category` string, empty allowed) and inferred `SetTorrentsCategoryOptions`; `ClientGatewayService` adds `setTorrentsCategory(options)`. `PATCH /api/torrents/category` mirrors the `/tags` route: call the gateway, then refresh the torrent list so taxonomy and properties update through the normal flow.

qBittorrent implementation adds request-manager methods for `torrents/categories` (GET), `torrents/createCategory`, and `torrents/setCategory` (hashes joined with `|`, lowercased, matching existing qB request conventions). For a non-empty category, `setTorrentsCategory` checks the existing category list and calls `createCategory` when missing before `setCategory`; for an empty category it calls `setCategory` directly, which clears it. qBittorrent errors (for example invalid category names) propagate through `processClientRequestError` instead of being swallowed. Deluge, Neptune, rTorrent, and Transmission throw an explicit unsupported error, matching how Deluge rejects unsupported tags/priority.

The context menu adds a category action gated by `capabilities?.categories` that opens a new `set-category` modal (registered in `Modals`/`UIStore`). The modal pre-fills the first selected torrent's category through `CategorySelect`, sends the chosen string (empty to clear), closes on success, and surfaces a failure alert without closing, so a rejected update is visible.

### D7. Complete category list travels with capabilities in the SSE snapshot

Taxonomy only knows categories that currently have torrents; qBittorrent's `GET /api/v2/torrents/categories` is the source for the complete list, including empty categories. Add `ClientGatewayService.getCategories(): Promise<Array<string>>`; the qBittorrent adapter calls `torrents/categories` and returns its keys, while Deluge, Neptune, rTorrent, and Transmission return `[]`.

The activity stream initial snapshot merges the complete category list into the existing `CLIENT_CAPABILITIES_UPDATE` SSE event payload: the payload becomes `{capabilities: ClientCapabilities | null, categories: Array<string>}` (typed in `shared/types/ServerEvents.ts`) and is emitted before `TORRENT_LIST_FULL_UPDATE`. `clientActivityStream.ts` resolves capabilities and categories concurrently with `Promise.all`, each with its own failure fallback (`capabilities: null` / `categories: []`) so a failed lookup does not block the rest of the snapshot. `FloodActions` handles that single event by storing capabilities and the list in `SettingStore.clientCategories` and satisfying both `client-capabilities` and `client-categories` UI dependencies registered in `app.tsx`. Category pickers read their suggestions from this store, merging taxonomy names as a fallback and still allowing free text.

Rejected: a separate `CLIENT_CATEGORIES_UPDATE` SSE event (the user wants the list in the same capabilities event); a separate on-demand HTTP endpoint (extra request and lifecycle, and the user prefers co-locating the data with capabilities in the snapshot); fetching categories inside every 2-second torrent poll (unnecessary qBittorrent request); embedding the dynamic list in the cached `ClientCapabilities` descriptor (the descriptor is static support metadata cached for the connection, while categories change and are data).

The snapshot refreshes the list whenever the stream reconnects. After a successful add or set-category request with a non-empty category name, the client adds that accepted name to `SettingStore.clientCategories` so picker suggestions include a category created during the session; reconnect replaces it with the client's authoritative list.

The sidebar filter deliberately stays torrent-derived: its counts/sizes and entries come from taxonomy, matching how tag/tracker filters hide values with no torrents and avoiding an empty-category selection that yields zero torrents. The full list is only for assignment suggestions in `CategorySelect`.

### D6. Client presentation and translations

- Sidebar order places `CategoryFilters` after `StatusFilters`; `SidebarFilter` continues to render the shared item shape.
- New `en.json` strings: sidebar title (`filter.category.title`), uncategorized label (`filter.uncategorized`), add/edit/context labels, and settings toggle label (`settings.ui.sidebar.filter.category`). Only `en.json` is edited.
- Torrent properties mock fixtures and Storybook `MOCK_CLIENT_CAPABILITIES` include `category` and the optional `categories` capability so existing stories and component tests keep compiling; Storybook mocks seed `clientCategories` in the same capabilities update flow (with empty categories included), plus stories for the category sidebar filter, category picker suggestions and the set-category modal.

## Risks / Trade-offs

- **Creating category definitions as a side effect** → Setting a new category creates it in qBittorrent with default category options (no explicit save path). This matches qBittorrent's own add-time behavior and avoids exposing category definition management; qBittorrent remains the source of truth.
- **Roll-up counts change on every category assignment** → Prefix iteration is linear in category depth (a handful of segments), and diffs flow through the existing JSON-patch taxonomy pipeline; no extra client requests.
- **Category assignment refresh races** → The route awaits the qBittorrent write before calling `fetchTorrentList()`, so the subsequent list contains the new category; failure rejects before the refresh.
- **Category list freshness between SSE reconnects** → The snapshot refreshes on every reconnect; categories accepted by Flood add/set writes are merged client-side immediately, and the picker also merges taxonomy names, so a stale snapshot only affects categories created outside Flood until the next reconnect.
- **Category list lookup latency or failure during the snapshot** → The lookup is one qBittorrent request per activity-stream connection (not per 2-second poll), runs alongside capability resolution, emits `[]` on failure, and does not block the torrent list or taxonomy; the picker falls back to taxonomy-derived suggestions and free text.
- **Existing localStorage/settings data** → `categoryFilter` defaults to `null` when absent from stored `sidebarFilters`, and `UISidebarFilterCategory` has a Zod default of `true`, so no migration is needed.
- **Tests depend on qBittorrent requests** → Driver-level qBittorrent tests can be covered by unit tests around `torrentsSetCategory` / gateway behavior and route tests on the app mock client; real-client integration tests require the qBittorrent test fixture.

## Migration Plan

No database or persisted-format migration: `FloodSettings` adds a defaulted boolean, `TorrentProperties` gains a field supplied by the server, and local filter state tolerates a missing `categoryFilter`. Deployment is a normal server + client build; rollback removes the schema/UI additions, with qBittorrent category data untouched in the client.
