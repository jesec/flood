# Design

## Context

In seed mode, Deluge considers that all files are present and does not read them when the torrent is added. When a file is missing or has another size, Deluge 2.2.0 puts the torrent in the error state ("Missing or invalid torrent data!") and does not download the rest.

## Goals / Non-Goals

**Goals:**

- Skip the hash check when all files are present.
- Keep the current result when some files are missing or incomplete.

**Non-Goals:**

- Supporting the base path option with Deluge. It is ignored today, and stays ignored.

## Decisions

### Look at the files before using seed mode

Flood looks for the files before it adds the torrent, and uses seed mode only when each one has the expected size. This reuses `setCompleted()`, which already does this lookup for rTorrent. Always using seed mode is simpler, but it would break torrents with missing files, which work today.

### Keep the hash check as a fallback

When Flood cannot find the files, the torrent is added as before, followed by a forced check. This also covers setups where Flood and Deluge do not see the files under the same path.

## Risks / Trade-offs

- A file with the right size and the wrong content is accepted, as with the other clients that can skip the check.
