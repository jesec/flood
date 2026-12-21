# Design

## Context

Transmission looks for existing files each time a torrent is added. Since 4.0, it skips the full check when every file has the expected size and was last modified before the torrent was added, and when the first piece is valid. Otherwise, it checks the torrent. Users can require a full check with `torrent_added_verify_mode` set to `full`. Transmission 3 always checks existing files.

## Goals / Non-Goals

**Goals:**

- Let Transmission skip the full check when it can.

**Non-Goals:**

- Skipping the check on Transmission 3, which has no option for it.
- Skipping the check for files modified after the torrent was added, or overriding the user's settings.

## Decisions

Flood removes its own check instead of making it depend on the version. The check is redundant on every version, because Transmission does it itself when it is needed.

## Risks / Trade-offs

- On Transmission 4, files with the right size and a valid first piece are accepted even if the rest is wrong. Transmission already does this for torrents added without the completed option, and checks the pieces later, before it uploads them.
