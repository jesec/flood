# transfer-totals Specification

## Purpose

Define how Flood computes, keeps and resets the downloaded and uploaded totals shown in the sidebar.

## Requirements

### Requirement: Totals survive restarts

By default, Flood SHALL show the downloaded and uploaded totals of all sessions of the torrent client, including the sessions before a restart of the torrent client or of Flood.

#### Scenario: Torrent client restarted

- **WHEN** a total reported by the torrent client goes down
- **THEN** Flood adds the last totals of the previous session to the new ones

#### Scenario: Another torrent client

- **WHEN** the user connects Flood to another torrent client instance
- **THEN** the totals start again from those of the new instance

### Requirement: Keeping totals is optional

Each user SHALL be able to turn off the totals of previous sessions. Flood SHALL then show the totals reported by the torrent client, and SHALL still record its sessions.

#### Scenario: Setting turned off

- **WHEN** the user turns the setting off
- **THEN** the next update shows the totals of the current session only

#### Scenario: Setting turned on again

- **WHEN** the user turns the setting on again
- **THEN** the totals include all sessions, also those that ended while the setting was off

### Requirement: Totals can be reset

While the setting is on, the user SHALL be able to reset the totals, after a confirmation. Flood SHALL then forget the previous sessions, and SHALL keep them if the reset cannot be saved.

#### Scenario: Reset

- **WHEN** the user confirms the reset
- **THEN** the totals are those of the current session

#### Scenario: Setting turned off

- **WHEN** the setting is off
- **THEN** the reset button is not shown
