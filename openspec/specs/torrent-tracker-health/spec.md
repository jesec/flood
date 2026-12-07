# torrent-tracker-health Specification

## Purpose

Expose rTorrent's per-tracker announce messages so Flood can report tracker health separately from download-level errors.

## Requirements

### Requirement: Tracker messages are collected from capable rTorrent instances

When rTorrent exposes `t.error_message`, `t.warning_message`, and `string.length`, Flood SHALL collect whether each enabled, non-DHT tracker reports an error or warning message as part of the torrent list refresh, without transferring the message text. Flood SHALL NOT issue these commands to rTorrent instances that do not list them as available.

#### Scenario: New rTorrent exposes tracker messages

- **WHEN** a torrent has an enabled non-DHT tracker with a non-empty error or warning message
- **THEN** the collected tracker counts report at least one tracker with a message

#### Scenario: Message contains delimiter-like text

- **WHEN** a tracker message contains `|||`, `|`, quotes, or newlines
- **THEN** the collected tracker counts are unaffected because only message lengths are transmitted

#### Scenario: Old rTorrent lacks tracker message commands

- **WHEN** `system.listMethods` does not include `t.error_message` or `t.warning_message`
- **THEN** Flood does not add those methods to any request and keeps the previous behavior

### Requirement: Tracker warnings depend on torrent privacy

When tracker messages are available, a private torrent SHALL carry `warning` when any enabled, non-DHT tracker reports a non-empty error or warning message, including `t.error_message`. A public torrent SHALL carry `warning` only when at least one enabled, non-DHT tracker exists and every such tracker reports a message. Disabled trackers and DHT SHALL be excluded, and tracker messages SHALL never produce `error`.

#### Scenario: Private torrent with one failing tracker

- **WHEN** a private torrent has one enabled tracker with a non-empty message
- **THEN** the torrent status includes `warning`

#### Scenario: Public torrent with one failing tracker

- **WHEN** a public torrent has several enabled trackers and only one reports a message
- **THEN** the torrent status does not include `warning` from tracker messages

#### Scenario: Public torrent with all trackers reporting

- **WHEN** every enabled tracker of a public torrent reports a non-empty message
- **THEN** the torrent status includes `warning`

#### Scenario: Public torrent with no eligible trackers

- **WHEN** a public torrent has no enabled, non-DHT trackers
- **THEN** the torrent status does not include `warning` from tracker messages

#### Scenario: Disabled tracker reports an error

- **WHEN** only a disabled tracker has a non-empty message
- **THEN** the torrent status does not include `warning`

#### Scenario: Tracker message with empty download message

- **WHEN** a tracker message triggers a warning and `d.message` is empty
- **THEN** the torrent status includes `warning` and not `error`

### Requirement: Download message classification depends on tracker command availability

When `t.error_message` and `t.warning_message` are available, Flood SHALL classify any non-empty `d.message` as `error` and SHALL use only the collected tracker messages for `warning`. When those commands are not available, Flood SHALL classify a `d.message` beginning with `Tracker:` as `warning` and any other non-empty `d.message` as `error`.

#### Scenario: Local download failure with tracker commands available

- **WHEN** `d.message` contains a file or disk error and `t.error_message` is supported
- **THEN** the torrent status includes `error` and not `warning` from `d.message`

#### Scenario: Tracker problem with tracker commands available

- **WHEN** a private torrent has a message from `t.error_message`, `d.message` is empty, and tracker commands are supported
- **THEN** the torrent status includes `warning` and not `error`

#### Scenario: Legacy tracker message without tracker commands

- **WHEN** `d.message` begins with `Tracker:` and `t.error_message` is not available
- **THEN** the torrent status includes `warning` and not `error`

#### Scenario: Local download failure without tracker commands

- **WHEN** `d.message` does not begin with `Tracker:` and `t.error_message` is not available
- **THEN** the torrent status includes `error`
