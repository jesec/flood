## ADDED Requirements

### Requirement: Filmweb links

Flood SHALL offer an optional Filmweb column.

#### Scenario: Unique match

- **WHEN** a user taps a matched title link
- **THEN** the movie or series opens in a new tab without activating the torrent row

#### Scenario: Missing or ambiguous match

- **WHEN** no single match is available
- **THEN** the column shows a dash without a search link
