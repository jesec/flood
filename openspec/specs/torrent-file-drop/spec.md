# torrent-file-drop Specification

## Purpose

Define what Flood does with torrent files dropped on the torrent list or opened from the operating system, and how users can add dropped files in one step.

## Requirements

### Requirement: Dropped files open the "Add Torrents" window by default

When torrent files are dropped on the torrent list, Flood SHALL open the "Add Torrents" window with these files, unless the user has chosen to add them directly.

#### Scenario: Default settings

- **WHEN** a user drops a torrent file on the torrent list
- **THEN** the window opens with this file, and nothing is added until the user confirms

### Requirement: Users can add dropped files without confirmation

Flood SHALL provide a user setting, off by default, to add dropped torrent files without opening the window. The torrents SHALL use the last "Start Torrent" choice of the user, and the last destination chosen without a tag or, if there is none, the default directory of the torrent client.

#### Scenario: Several files in one drop

- **WHEN** the setting is on and a user drops several torrent files
- **THEN** all of them are added without opening the window

#### Scenario: Last start choice

- **WHEN** the setting is on and the user last added torrents without starting them
- **THEN** the dropped torrents are added without being started

#### Scenario: Last destination

- **WHEN** the setting is on and the user last added torrents without a tag to `/downloads/iso`
- **THEN** the dropped torrents are added to `/downloads/iso`

#### Scenario: Torrents cannot be added

- **WHEN** the setting is on and the server cannot add the dropped files
- **THEN** the user sees an error message

### Requirement: Files opened from the operating system always ask for confirmation

When Flood is installed as an app and opens a torrent file from the operating system, it SHALL open the "Add Torrents" window with this file, whatever the setting.

#### Scenario: Torrent file opened with a double click

- **WHEN** the setting is on and a torrent file is opened from the operating system
- **THEN** the window opens with this file
