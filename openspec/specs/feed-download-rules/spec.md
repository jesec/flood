# feed-download-rules Specification

## Purpose

Define how download rules are saved and edited, and which options they use to add the torrents of a feed.

## Requirements

### Requirement: Rules can be saved without tags

A user SHALL be able to save a download rule with or without tags.

#### Scenario: No tags

- **WHEN** a user saves a rule and leaves the tags empty
- **THEN** the rule is saved without tags

### Requirement: Editing a rule never loses it

When a user edits a rule, Flood SHALL keep the old version until the new version is saved.

#### Scenario: New version is saved

- **WHEN** the new version of a rule is saved
- **THEN** it replaces the old version

#### Scenario: New version is refused

- **WHEN** the server refuses the new version of a rule
- **THEN** the old version stays, and the user sees an error

### Requirement: Rules add matching items with their options

When a feed item matches a rule and was not added before, Flood SHALL add its torrent with the destination, tags, start option and base path option of the rule.

#### Scenario: Base path option is on

- **WHEN** a rule with "Use as Base Path" adds a torrent that has a folder
- **THEN** the files are saved in the destination itself

#### Scenario: Base path option is off

- **WHEN** a rule without "Use as Base Path" adds a torrent that has a folder
- **THEN** the files are saved in the folder of the torrent, inside the destination

### Requirement: The form shows the saved options

When a user edits a rule, the form SHALL show the saved options of the rule, including "Use as Base Path". It SHALL only offer "Use as Base Path" when the torrent client supports it.

#### Scenario: Base path option was saved

- **WHEN** a user edits a rule saved with "Use as Base Path"
- **THEN** the option is shown as on

#### Scenario: Client without base path support

- **WHEN** Flood is connected to Transmission or Deluge
- **THEN** the form does not offer "Use as Base Path"
