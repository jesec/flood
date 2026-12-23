# Proposal

## Why

- With Transmission, "Start" always ignores the download queue ([#411](https://github.com/jesec/flood/issues/411)).
- With qBittorrent, a torrent that reached its ratio or seeding time limit stops again a few seconds after "Start". qBittorrent has a forced start for this, but Flood does not offer it ([#498](https://github.com/jesec/flood/issues/498)).

## What Changes

- "Start" respects the queue of Transmission.
- Add "Force Start" to the context menu for Transmission and qBittorrent.
- Show menu actions added by a new version to users who already saved their menu settings.

## Capabilities

### New Capabilities

- `torrent-start`: how torrents are started, with or without the queue and limits of the client.

### Modified Capabilities

None.

## Impact

- API: optional `isForced` in `POST /api/torrents/start`, and optional `forceStart` in the client capabilities.
- **Behavior change**: with Transmission and its queue enabled, "Start" can now leave a torrent queued. "Force Start" does what "Start" did before.
