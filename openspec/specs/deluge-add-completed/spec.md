# deluge-add-completed Specification

## Purpose

Define how Flood adds torrents marked as completed to Deluge, so that files already on disk are used without a full hash check when they are all present.

## Requirements

### Requirement: Hash check is skipped when all files are present

For a torrent file added as completed, Flood SHALL look for each file in the destination, in a directory named after the torrent for multi-file torrents. When all files are regular files with the expected size, Flood SHALL add the torrent with the `seed_mode` option of Deluge and SHALL NOT request a hash check.

#### Scenario: All files are present

- **WHEN** all files are in the destination with the expected size and the torrent is started
- **THEN** the torrent is complete and seeding without a hash check, even if the content of the files is wrong

#### Scenario: Torrent started later

- **WHEN** all files are present and the torrent is added without being started, then started later
- **THEN** the torrent is complete without a hash check

### Requirement: Other completed torrents are checked

When Flood does not find all files of a torrent added as completed with the expected size, it SHALL add the torrent without `seed_mode` and SHALL request a hash check, so that Deluge downloads the missing parts.

#### Scenario: One file is missing or has the wrong size

- **WHEN** one file of a multi-file torrent is missing or has another size
- **THEN** Deluge checks the files, keeps the valid pieces and downloads the rest

#### Scenario: Flood does not see the files

- **WHEN** the files are not visible to Flood under the same path as Deluge
- **THEN** Deluge checks the files

#### Scenario: Several torrents in one request

- **WHEN** several torrents are added as completed and only some have all their files
- **THEN** only the torrents with missing or incomplete files are checked

### Requirement: Torrents outside of this behavior

Flood SHALL NOT use `seed_mode` or request a hash check for torrents that are not added as completed. Links passed to Deluge as is, such as magnet links, SHALL be added without `seed_mode`, because Flood does not have their file list.

#### Scenario: Torrent not added as completed

- **WHEN** a torrent is added without the completed option
- **THEN** Flood adds it without `seed_mode` and does not request a hash check

#### Scenario: Torrent file behind an HTTP(S) URL

- **WHEN** an HTTP(S) URL to a torrent file is added with the completed option
- **THEN** Flood downloads the torrent file and handles it like an uploaded file

#### Scenario: Magnet link

- **WHEN** a magnet link is added with the completed option
- **THEN** Flood passes the link to Deluge without `seed_mode`
