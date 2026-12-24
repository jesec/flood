# torrent-start Specification

## Purpose

Define how Flood starts torrents, and how users can ignore the queue and the seeding limits of the torrent client.

## Requirements

### Requirement: Start respects the client

When a user starts torrents, Flood SHALL let the torrent client apply its own queue and seeding limits.

#### Scenario: Queue is full

- **WHEN** the download queue of Transmission or qBittorrent is full and a user starts another download
- **THEN** the torrent waits in the queue

### Requirement: Users can force the start

For clients that support it, Flood SHALL offer "Force Start" in the context menu, to start the selected torrents without waiting in the queue of the client.

#### Scenario: Queue is full

- **WHEN** the download queue is full and a user forces the start of a torrent
- **THEN** the torrent starts immediately

#### Scenario: Seeding limit is reached in qBittorrent

- **WHEN** qBittorrent stopped a torrent at its ratio limit and a user forces its start
- **THEN** the torrent keeps seeding until the user stops it

#### Scenario: Client without forced start

- **WHEN** Flood is connected to rTorrent, Deluge or Neptune
- **THEN** the context menu does not offer "Force Start"

### Requirement: New menu actions use their default visibility

When the saved context menu settings of a user do not have an action, the context menu SHALL use the default visibility of this action.

#### Scenario: Settings saved before an update

- **WHEN** a user saved the context menu settings before "Force Start" existed
- **THEN** the context menu shows "Force Start" if the client supports it
