# transmission-add-completed Specification

## Purpose

Define how Flood adds torrents marked as completed to Transmission, so that files already on disk are used without a forced hash check.

## Requirements

### Requirement: Transmission decides how existing files are checked

Flood SHALL add torrents marked as completed like other torrents, and SHALL NOT request a hash check after adding them. Transmission looks for existing files by itself, with or without the completed option.

#### Scenario: Complete files on Transmission 4

- **WHEN** all files have the expected size, were last modified before the torrent is added, and the first piece is valid
- **THEN** the torrent is complete without a full hash check

#### Scenario: Full check required by the user

- **WHEN** Transmission 4 is configured to fully check added torrents
- **THEN** Transmission checks all pieces of the torrent

#### Scenario: Transmission 3

- **WHEN** files are already in the destination
- **THEN** Transmission checks all pieces of the torrent

#### Scenario: Missing or incomplete files

- **WHEN** one file of a multi-file torrent is missing or does not have the expected size
- **THEN** Transmission checks the files, keeps the valid pieces and downloads the rest

#### Scenario: Torrent started later

- **WHEN** a torrent is added as completed without being started, and is started later
- **THEN** the files are handled in the same way as when it is started directly
