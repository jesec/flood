# Design

## Context

Transmission has `torrent-start` and `torrent-start-now`. qBittorrent has a normal start and `setForceStart`, which ignores the queue and the seeding limits.

## Goals / Non-Goals

**Goals:**

- Respect the settings of the client by default, and let users ignore them for a torrent.

**Non-Goals:**

- Forced start for Deluge, rTorrent and Neptune.
- Showing in the list which torrents are forced.

## Decisions

### One action for both clients

Both clients have the same idea of a forced start, so one capability and one menu action cover them. A normal "Start" in qBittorrent ends the forced mode.

### Default visibility for missing menu settings

Saved menu settings only have the actions that existed when they were saved. Missing actions now use their default visibility, as the settings window already shows.

## Risks / Trade-offs

- Transmission users with a queue may be surprised that "Start" waits. The torrent has the "queued" status, and "Force Start" is next to "Start".
