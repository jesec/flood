## ADDED Requirements

### Requirement: Automatic metadata

Flood SHALL support opt-in title lookup on discovery.

#### Scenario: New torrent

- **WHEN** a recognizable media name appears or replaces magnet metadata
- **THEN** Flood queues a lookup without waiting for download completion

#### Scenario: Repeated polls

- **WHEN** a title is pending or fresh
- **THEN** repeated polls and other episodes reuse the same work
