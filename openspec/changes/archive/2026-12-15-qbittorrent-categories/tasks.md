# Tasks

## 1. Shared Contracts and Capabilities

- [x] 1.1 Add `category` to `TorrentProperties`, extend `Taxonomy` with `categoryCounts`, `categorySizes`, `uncategorizedCount`, and `uncategorizedSize`, and add optional `categories?: boolean` to `clientCapabilitiesSchema`; verify with `pnpm run check-types` after updating all type consumers.
- [x] 1.2 Declare the category capability in `server/services/qBittorrent/capabilities.ts` (`categories: true` in `qBittorrentCapabilities`), omit `categories` in the Deluge, Neptune, rTorrent, and Transmission capability baselines and mock client, and update `MOCK_CLIENT_CAPABILITIES` and torrent fixtures with the new fields; add capability assertions that qBittorrent reports `categories: true` while absent/undefined on the other clients is treated as false, and verify with the capability tests and `pnpm run check-types`.
- [x] 1.3 Add `UISidebarFilterCategory` to `FloodSettings` type, defaults, Zod schema, and the UI settings toggle list with its English string; verify `pnpm run check-types` and `pnpm run lint`.

## 2. Server Category Data and API

- [x] 2.1 Populate `category` in every adapter: qBittorrent maps `info.category`, Deluge/Neptune/rTorrent/Transmission and the mock client return `''` unless the mock stores an assigned category; verify `pnpm exec vitest run --project app` and add qBittorrent property mapping coverage if a helper is introduced.
- [x] 2.2 Extend `TaxonomyService` to reset, accumulate, and snapshot category counts/sizes with ancestor roll-up for `/`-separated categories and separate uncategorized count/size, keeping the existing taxonomy diff emission; add tests in `server/services/taxonomyService.test.ts` for parent roll-up, uncategorized bucketing, and category changes between list refreshes, and run `pnpm exec vitest run --project app server/services/taxonomyService.test.ts`.
- [x] 2.3 Add optional `category` to the add-urls and add-files schemas and routes with empty-string default, pass it through gateway add options (including recursive URL-to-file calls in each adapter and the mock client), and pass it to qBittorrent `torrents/add` options; verify `pnpm run check-types` and route tests asserting a qB-style adapter receives the category and the mock stores it.
- [x] 2.4 Add `setTorrentsCategorySchema` / `SetTorrentsCategoryOptions`, the `setTorrentsCategory` gateway method, and `PATCH /api/torrents/category` route that refreshes the torrent list on success; implement the mock setter and explicit unsupported errors in Deluge, Neptune, rTorrent, and Transmission, then verify with app route tests for set, clear, and failure propagation.
- [x] 2.5 Implement qBittorrent category write support: request-manager methods for listing categories, `createCategory`, and `setCategory`, and a gateway `setTorrentsCategory` that creates a missing non-empty category before assignment and clears on empty string; add focused qBittorrent adapter/request tests for create-when-missing, existing-category, clear, and error propagation, and run `pnpm exec vitest run --project qbittorrent`.
- [x] 2.6 Add `ClientGatewayService.getCategories(): Promise<Array<string>>`, a qBittorrent request-manager call to `torrents/categories` returning all names including empty categories, `[]` from unsupported adapters and the mock client with any assigned mock categories, and merge the category list into the `CLIENT_CAPABILITIES_UPDATE` SSE event payload emitted before `TORRENT_LIST_FULL_UPDATE` (failed lookup emits `[]` without blocking); update the payload type in `shared/types/ServerEvents.ts` and verify with adapter/request tests, snapshot ordering tests, and `pnpm exec vitest run --project app`.

## 3. Client Filter State and Sidebar

- [x] 3.1 Add `categoryFilter: string | null` to `TorrentFilterStore` with single-select `setCategoryFilter`, persistence in `sidebarFilters`, inclusion in `isFilterActive`, and clearing in `clearAllFilters`; add a `category` filter type to `filterTorrents` that matches an exact category or descendant and treats `''` as uncategorized; verify via `pnpm run check-types` and manual browser check of multi-filter combination and reload persistence.
- [x] 3.2 Add `CategoryFilters` to the sidebar after `StatusFilters`, showing All, sorted named categories with counts/sizes, and Uncategorized when present, gated by the setting and `capabilities?.categories`; add English strings for the section, Uncategorized, and settings label; add a Storybook story covering category counts, single-select switching, uncategorized filtering, and hidden state, and verify with `pnpm run check-types`, `pnpm run lint`, and the Storybook story.

## 4. Client Add and Edit Category UI

- [x] 4.1 Unpack categories from the `CLIENT_CAPABILITIES_UPDATE` payload in `FloodActions`, store the list in `SettingStore.clientCategories`, register and satisfy a `client-categories` UI dependency in `app.tsx` alongside `client-capabilities`, and update Storybook mocks/state to seed the category list; build a shared single-value `CategorySelect` (textbox with suggestions from the stored list merged with taxonomy names, free text, empty clears) and use it only when `capabilities?.categories` is true in the add-torrents URL and file forms and in the set-category modal, sending the selected category; verify with `pnpm run check-types` and Storybook coverage for snapshot-loaded suggestions including empty categories, category field visibility, and submitted value.
- [x] 4.2 Add the context-menu category action gated by `capabilities?.categories`, a `set-category` modal registered in `Modals`/`UIStore` that uses the SSE-provided complete category list, and `TorrentActions.setCategory` that calls the new endpoint, closes the modal on success, merges the accepted category name into `SettingStore.clientCategories`, and raises a failure alert on error; add English strings and Storybook coverage for the menu action and modal, verifying with `pnpm run check-types`, `pnpm run lint`, and the Storybook story.

## 5. Integration Verification

- [x] 5.1 Run `pnpm run check-types`, `pnpm run lint`, `pnpm run format-source`, and `pnpm run check-source-formatting`; verify no type, lint, or format errors.
- [x] 5.2 Run `pnpm exec vitest run --project app`, `pnpm exec vitest run --project qbittorrent`, and `pnpm run test-storybook` (or document any skipped browser test with the reason); verify all executed suites pass.
- [x] 5.3 Run `pnpm run build` and verify the production server and client build succeeds.

## Workflow follow-up

- Archive the change after implementation and review requirements are satisfied.
