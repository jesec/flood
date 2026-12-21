# qbittorrent-speed-limits Specification

## Purpose

Define which global speed limits Flood shows and changes when qBittorrent has both normal and alternative limits.

## Requirements

### Requirement: Flood shows the limits in effect

The global speed limits that Flood reads from qBittorrent SHALL be the limits in effect: the alternative limits when they are on, and the normal limits otherwise.

#### Scenario: Alternative limits are on

- **WHEN** alternative limits are on and the client settings are read
- **THEN** Flood returns the alternative limits

#### Scenario: Alternative limits are off

- **WHEN** alternative limits are off and the client settings are read
- **THEN** Flood returns the normal limits

### Requirement: Flood changes the limits in effect

When a user changes a global speed limit, Flood SHALL change the limit in effect. It SHALL NOT change the other limits or turn alternative limits on or off.

#### Scenario: Change while alternative limits are on

- **WHEN** alternative limits are on and a user changes the download limit
- **THEN** qBittorrent applies the new limit, and the normal limits stay the same

#### Scenario: Other setting

- **WHEN** a user saves a client setting that is not a speed limit
- **THEN** no speed limit changes
