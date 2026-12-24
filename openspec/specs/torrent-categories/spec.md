# torrent-categories Specification

## Purpose

Expose a single optional qBittorrent category on torrents: report it on torrent properties and in taxonomy counts, filter torrents by it in a single-select sidebar section, and let users assign or clear it when adding and editing torrents.

## Requirements

### Requirement: Torrent properties carry an optional single category

The torrent properties SHALL include a `category` string. An empty string SHALL mean the torrent has no category, and each torrent SHALL have at most one category. qBittorrent SHALL populate the field from the category reported by the client; adapters without category support SHALL report an empty string.

#### Scenario: qBittorrent categorized torrent

- **WHEN** qBittorrent reports a torrent in category `movies/anime`
- **THEN** the torrent's `category` is `movies/anime`

#### Scenario: qBittorrent uncategorized torrent

- **WHEN** qBittorrent reports a torrent with no category
- **THEN** the torrent's `category` is the empty string

#### Scenario: Unsupported client

- **WHEN** the connected client is Deluge, Transmission, rTorrent, or Neptune
- **THEN** every torrent's `category` is the empty string

### Requirement: Taxonomy reports category counts and sizes

The taxonomy SHALL report count and size per category through the existing taxonomy snapshot and diff stream. A named category SHALL include torrents in that category and in its nested subcategories (category names separated by `/`), the uncategorized bucket SHALL include torrents with an empty category, and the all-torrents bucket SHALL include every torrent.

#### Scenario: Parent category includes nested torrents

- **WHEN** torrents are assigned to `movies`, `movies/anime`, and `movies/anime/2024`
- **THEN** `movies` counts all three torrents and sums their sizes, while each subcategory counts only itself and its descendants

#### Scenario: Uncategorized bucket

- **WHEN** a torrent has an empty category
- **THEN** it increments the uncategorized count and size, and no named category

#### Scenario: Category change updates taxonomy

- **WHEN** the torrent list is refreshed after a torrent's category changes
- **THEN** the taxonomy diff removes the count and size from the old category and adds them to the new category

### Requirement: Client capabilities advertise category support

The client capability descriptor SHALL include an optional `categories` boolean. qBittorrent SHALL declare `categories: true`; clients without category support SHALL omit the field, and an absent or `undefined` value SHALL be treated as false. The capability SHALL be available in both the capabilities API and the activity stream snapshot.

#### Scenario: qBittorrent supports categories

- **WHEN** the connected client is qBittorrent
- **THEN** capabilities report `categories` as true

#### Scenario: Other clients do not declare categories

- **WHEN** the connected client is Deluge, Neptune, rTorrent, or Transmission
- **THEN** capabilities omit `categories` (treated as false) and category controls are hidden

#### Scenario: Capabilities unavailable

- **WHEN** capabilities are unavailable for the connection
- **THEN** category controls are treated as unsupported and hidden

### Requirement: Sidebar category filter is single-select and hierarchical

The interface SHALL show an independent Category sidebar section listing All, every category present in the current torrent list with its count and size, and Uncategorized when uncategorized torrents exist. Selecting a category SHALL replace any previous selection and match that category and its nested subcategories. Selecting Uncategorized SHALL match only empty categories, and selecting All SHALL clear the category filter. The filter SHALL combine with other active filters.

#### Scenario: Selecting a category replaces the previous one

- **WHEN** the user has category `movies` selected and selects category `tv`
- **THEN** only `tv` remains selected and the torrent list is filtered to `tv` and its subcategories

#### Scenario: Parent category matches nested torrents

- **WHEN** the user selects category `movies` and a torrent is in `movies/anime`
- **THEN** that torrent is shown

#### Scenario: Filtering uncategorized torrents

- **WHEN** the user selects Uncategorized
- **THEN** only torrents whose category is empty are shown

### Requirement: Category filter is persisted, clearable, and capability-gated

The category selection SHALL be persisted with the sidebar filters and cleared by Clear All Filters. The Category section SHALL be hidden when its UI setting is disabled or the connected client lacks category support.

#### Scenario: Restoring and clearing the filter

- **WHEN** the user reloads the interface with category `movies` selected, or invokes Clear All Filters
- **THEN** the category selection is restored, or cleared to All, respectively

#### Scenario: Unsupported client or disabled setting

- **WHEN** the connected client lacks category support or the sidebar category setting is off
- **THEN** the Category filter section is not rendered

### Requirement: Adding torrents can assign a category

Adding torrents by URL or by file SHALL accept an optional `category` string. For qBittorrent, the added torrents SHALL be assigned that category, and a missing or empty category SHALL leave them uncategorized. The add-torrents URL and file forms SHALL offer a category input only when the client supports categories, with an empty input meaning no category.

#### Scenario: qBittorrent add with category

- **WHEN** a torrent is added to qBittorrent with category `movies`
- **THEN** qBittorrent reports the added torrent in category `movies`

#### Scenario: qBittorrent add without category

- **WHEN** a torrent is added to qBittorrent without a category or with an empty category
- **THEN** the added torrent has an empty category

#### Scenario: Category input visibility

- **WHEN** the connected client does not support categories
- **THEN** the add-torrents URL and file forms do not show a category input

### Requirement: Complete category list travels in the capabilities SSE event

The activity stream initial snapshot SHALL deliver the complete category name list in the same `CLIENT_CAPABILITIES_UPDATE` event payload as the client capabilities and before the torrent list, and the interface SHALL wait for it before rendering category pickers. qBittorrent SHALL include every category name its API reports, unsupported clients SHALL send an empty list, and lookup failure SHALL send an empty list without blocking the snapshot.

#### Scenario: qBittorrent sends empty categories too

- **WHEN** qBittorrent has categories `movies` and `tv` and no torrent is assigned to `tv`
- **THEN** the `CLIENT_CAPABILITIES_UPDATE` event payload's category list includes both `movies` and `tv`

#### Scenario: Categories arrive with capabilities before the torrent list

- **WHEN** the authenticated interface connects to the activity stream
- **THEN** the `CLIENT_CAPABILITIES_UPDATE` payload contains both capabilities and categories before the torrent list, and category pickers can render with the complete suggestions

#### Scenario: Unsupported client sends no categories

- **WHEN** the connected client is Deluge, Neptune, rTorrent, or Transmission
- **THEN** the stream sends an empty category list and category pickers are not shown

#### Scenario: Failed category lookup does not block the snapshot

- **WHEN** fetching the client's category list fails during the initial snapshot
- **THEN** the stream emits an empty category list and still delivers the torrent list and taxonomy

### Requirement: Category picker suggestions include accepted categories

Category pickers SHALL show the snapshot category names as suggestions while allowing free text, and a category accepted by a successful add or set-category request SHALL appear in suggestions for the rest of the session.

#### Scenario: Picker suggests an empty category

- **WHEN** the user opens a category picker and the snapshot list contains `tv` which has no torrents
- **THEN** `tv` is offered as a suggestion

#### Scenario: Newly assigned category becomes a suggestion

- **WHEN** the user assigns a category name `tv` through add-torrents or set-category and the request succeeds
- **THEN** reopening a category picker in the same session offers `tv` as a suggestion

### Requirement: Existing torrents can have their category set or cleared

The API SHALL provide `PATCH /api/torrents/category` accepting torrent hashes and a category string. For qBittorrent, a non-empty category SHALL be created if it does not exist before assignment, and an empty string SHALL clear the category. Unsupported adapters SHALL reject the request instead of silently succeeding, and the torrent list and taxonomy SHALL refresh after success.

#### Scenario: Set an existing category

- **WHEN** the user sets selected torrents to existing qBittorrent category `movies` and the request succeeds
- **THEN** the torrents report category `movies` and the list and taxonomy refresh

#### Scenario: Create and set a new category

- **WHEN** the user sets selected torrents to category `tv` that does not exist in qBittorrent
- **THEN** qBittorrent creates category `tv` and the torrents are assigned to it

#### Scenario: Clear the category

- **WHEN** the user clears the category for selected torrents
- **THEN** the torrents report an empty category

#### Scenario: Unsupported client rejects the update

- **WHEN** `PATCH /api/torrents/category` is called on a client that does not support categories
- **THEN** the request fails and the torrents are unchanged

### Requirement: Set-category action is exposed in the UI

The context menu SHALL offer a set-category action only when the client supports categories. It SHALL open a modal allowing the user to choose an existing category from the complete category list, enter a new category name, or clear the category, and a failed update SHALL be surfaced to the user without closing the modal.

#### Scenario: Category action visibility

- **WHEN** the connected client does not support categories
- **THEN** the context menu does not offer the set-category action

#### Scenario: Failed category update is surfaced

- **WHEN** setting the selected torrents' category fails
- **THEN** the user sees an error and the modal remains open
