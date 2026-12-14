# Proposal

## Why

qBittorrent users organize torrents with categories (commonly assigned by *arr tools and qBittorrent-side RSS rules), but Flood only exposes tags. A qBittorrent category is not visible on the torrent, cannot be filtered in the sidebar, and cannot be assigned when adding or editing torrents (jesec/flood#686). Each qBittorrent torrent has at most one optional category, so it maps naturally to a single-value property and a single-select filter rather than tags.

## What Changes

- Add a `category` property to torrent properties: qBittorrent populates it from `torrents/info` (`''` when uncategorized); every other adapter returns `''`.
- Extend the taxonomy with per-category counts and sizes (including an uncategorized bucket) so category counts arrive through the existing SSE taxonomy updates.
- Add an optional `categories` capability to the client capability descriptor: qBittorrent declares `categories: true`, while clients without category support omit it (`undefined` is treated as false), so unrelated adapters do not need per-capability edits.
- Add an independent, single-select **Filter by Category** sidebar section with counts/sizes, an All entry, and an Uncategorized entry, persisted with the other sidebar filters and toggleable in the UI settings.
- Accept an optional `category` on the add-torrents requests and apply it when qBittorrent adds the torrent; add a category input to the add-torrents URL and file forms.
- Add `PATCH /api/torrents/category` to set or clear the category of selected torrents, and expose it through a context-menu action and modal. Unsupported adapters are gated out in the UI and reject the operation.
- Deliver the complete category name list (including categories with no torrents) inside the `CLIENT_CAPABILITIES_UPDATE` activity stream event payload together with client capabilities, before the torrent list, so category pickers have the full list without a separate request or inclusion in the torrent poll.

Out of scope: managing category definitions (creating/editing/deleting categories and their save paths) and assigning categories from RSS feed download rules. Categories remain a qBittorrent-only concept in this change; tags are unchanged.

## Capabilities

### New Capabilities

- `torrent-categories`: the torrent category property, taxonomy counts, single-select sidebar filter, capability gating, and setting categories when adding or editing torrents.

### Modified Capabilities

None.

## Impact

- Shared types and schemas: `shared/types/Torrent.ts`, `shared/types/Taxonomy.ts`, `shared/types/ServerEvents.ts`, `shared/schema/ClientCapabilities.ts`, `shared/schema/api/torrents.ts`, `shared/types/api/torrents.ts`, `shared/types/FloodSettings.ts`, `shared/schema/FloodSettings.ts`.
- Server: `server/services/taxonomyService.ts`, all adapters under `server/services/` (only qBittorrent returns or writes a category), each adapter's capability baseline including `server/services/qBittorrent/capabilities.ts` where qBittorrent declares `categories: true`, `server/services/clientGatewayService.ts`, `server/routes/api/torrents.ts`, and the mock client in `server/testing/mockClient/`.
- Client: `TorrentFilterStore`, `TorrentStore`, `filterTorrents`, the sidebar Category filter, the add-torrents modal, `CategorySelect`, the torrent context menu and a set-category modal, `TorrentActions`, `FloodActions`/`SettingStore` SSE handling, `app.tsx` dependencies, settings modal, and Storybook mocks/stories.
- API/stream: `POST /api/torrents/add-urls` and `POST /api/torrents/add-files` gain an optional `category`; new `PATCH /api/torrents/category`; `CLIENT_CAPABILITIES_UPDATE` SSE payload gains the complete category list alongside capabilities.
- i18n: new English strings in `client/src/javascript/i18n/strings/en.json`. No database migration.
