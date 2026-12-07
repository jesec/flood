# torrent-trackers Specification

## Purpose

Expose per-tracker details (status, tier, peer counts, announce timing, and tracker messages) for a torrent through the API, and display them in the torrent details Trackers tab.

## Requirements

### Requirement: Tracker list carries optional detail fields

The tracker list returned for a torrent SHALL include the optional fields `tier`, `status`, `seeds`, `leechers`, `downloads`, `nextAnnounce`, and `message` alongside the existing `url` and `type`. `status` SHALL be one of not-contacted, working, updating, or error. A field a client cannot provide SHALL be omitted, and a client that provides no details SHALL still return `url` and `type` only.

#### Scenario: Client without tracker details

- **WHEN** a torrent's trackers are requested from a client that exposes only tracker URLs
- **THEN** each tracker in the response contains `url` and `type` and no detail fields

#### Scenario: Optional detail fields are omitted, not defaulted

- **WHEN** a tracker has no announce message
- **THEN** the tracker entry omits `message` instead of returning an empty or placeholder value

### Requirement: qBittorrent exposes tracker status, tier, counts, and message

For qBittorrent, each tracker SHALL include its contact status mapped to the normalized status values, its priority tier, the seeder, leecher, and completed-download counts reported by the tracker, and the tracker message. Entries for DHT, PeX, and LSD SHALL remain excluded from the list.

#### Scenario: qBittorrent tracker details

- **WHEN** qBittorrent reports a working tracker with tier 0, 120 seeds, 4 leechers, 900 downloads, and a message
- **THEN** the tracker entry contains status working, tier 0, seeds 120, leechers 4, downloads 900, and that message

#### Scenario: qBittorrent tracker error

- **WHEN** qBittorrent reports a tracker in the error state
- **THEN** the tracker entry contains status error

#### Scenario: qBittorrent not-contacted tracker

- **WHEN** qBittorrent reports a tracker that has not been contacted yet
- **THEN** the tracker entry contains status not-contacted

### Requirement: Transmission exposes tracker status, tier, counts, announce timing, and message

For Transmission, each tracker SHALL include its tier, the seeder and leecher counts reported by the tracker, the completed-download count, the next announce time, and the last announce result as the message. The normalized status SHALL be updating while an announce is in progress, working after a successful announce, not-contacted before any announce completes, and error after a failed announce.

#### Scenario: Transmission successful announce

- **WHEN** Transmission reports a tracker whose last announce succeeded with 50 seeders, 3 leechers, and 200 downloads
- **THEN** the tracker entry contains status working, seeds 50, leechers 3, and downloads 200

#### Scenario: Transmission announce in progress

- **WHEN** Transmission reports that a tracker is currently announcing
- **THEN** the tracker entry contains status updating

#### Scenario: Transmission failed announce

- **WHEN** Transmission reports a tracker whose last announce failed with a failure reason
- **THEN** the tracker entry contains status error and that reason as the message

#### Scenario: Transmission announce not yet completed

- **WHEN** Transmission has not completed an announce for a tracker
- **THEN** the tracker entry contains status not-contacted

### Requirement: Neptune and Deluge expose their available tracker details

Neptune trackers SHALL include `tier` and `message`. Deluge trackers SHALL include `tier` and `message`. Neither client exposes seeder, leecher, download, or announce-time values, so those fields SHALL be omitted.

#### Scenario: Neptune tracker details

- **WHEN** Neptune reports a tracker with tier 1 and a message
- **THEN** the tracker entry contains tier 1 and that message, and no seeds, leechers, downloads, or nextAnnounce

#### Scenario: Deluge tracker details

- **WHEN** Deluge reports a tracker with tier 2 and a message
- **THEN** the tracker entry contains tier 2 and that message, and no seeds, leechers, downloads, or nextAnnounce

### Requirement: Trackers tab shows tier, URL, type and message

The torrent details Trackers tab SHALL show the tier, tracker URL, type and message columns in that order, showing tier and message only when at least one tracker provides the corresponding field. A list with neither SHALL show only the URL and type columns. Long URLs and messages SHALL be truncated with an ellipsis and expose their full value as a hover title.

#### Scenario: Rich tracker data

- **WHEN** the modal shows trackers that include tier and messages
- **THEN** the tab renders the tier, URL, type and message columns with the corresponding values

#### Scenario: Long tracker values

- **WHEN** a tracker URL or message is longer than its column
- **THEN** the cell shows an ellipsis and its full value in the hover title

#### Scenario: URL-only tracker data

- **WHEN** the modal shows trackers that provide only URL and type
- **THEN** the tab renders only the URL and type columns

#### Scenario: No trackers

- **WHEN** the tracker list is empty
- **THEN** the tab shows the existing no-tracker-data message

### Requirement: Trackers tab loads tracker details when opened

When the Trackers tab is opened, the client SHALL request the torrent's tracker list from the backend and display the tracker messages returned in that response. Per-tracker messages SHALL come from that response; the existing torrent-level message field is unchanged.

#### Scenario: Opening the Trackers tab

- **WHEN** the user opens the Trackers tab for a torrent
- **THEN** the client requests the torrent's tracker list and renders the returned tracker messages

#### Scenario: Reopening the tab

- **WHEN** the user closes and reopens the Trackers tab
- **THEN** a fresh request is made and the displayed messages reflect the latest response
