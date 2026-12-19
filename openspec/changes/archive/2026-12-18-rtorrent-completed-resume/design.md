# Design

## Context

See `proposal.md` for motivation and `specs/rtorrent-add-completed/spec.md` for the behavior contract.

Current rTorrent integration:

- `setCompleted()` replaces `libtorrent_resume` in the torrent with a full bitfield and one entry per file. rTorrent compares the size and modification time of each entry with the disk, and checks the files that do not match. Flood records no modification time for files that are missing, have another size or are symbolic links, so rTorrent never accepts them blindly.
- `addTorrentsByFile()` loads the result with `load.start_throw` / `load.start` or `load.throw` / `load.normal` over JSON-RPC, and with `load.raw_start` / `load.raw` otherwise.
- rTorrent 0.16.29 (`28f31eab`) clears the bitfield of imported resume data for every load method except the `_edited` ones. Without the bitfield, it checks the whole torrent.

## Goals / Non-Goals

**Goals:**

- Skip the hash check again for completed torrents on rTorrent 0.16.29 and later.
- Keep the same requests for other torrents and for older rTorrent versions.

**Non-Goals:**

- Changing the resume data written by `setCompleted()`, including the priority it gives to each file. The spec describes it as it is.
- Skipping the hash check for magnet links, which have no file list to build resume data from.
- Changing how other clients handle completed torrents.

## Decisions

### Detect support from `system.listMethods`

Use an `_edited` method only when rTorrent lists it. Version parsing is rejected because Flood already relies on the method list for capability detection, and custom builds may expose methods independently of the version string.

### Use the `_edited` methods only for completed torrents

These methods tell rTorrent to trust the progress stored in the torrent. rTorrent stopped trusting it by default because a torrent file can come from anyone. Using them for every torrent would bring that problem back, since a downloaded torrent could contain its own `libtorrent_resume`.

For completed torrents this is safe: `setCompleted()` overwrites any existing `libtorrent_resume`, so the only progress rTorrent trusts is the one written by Flood at the request of the user.

### Prefer the `_edited` method over the throwing variant

There is no `_edited` counterpart to `load.throw` / `load.start_throw`. When both are listed, the `_edited` method is preferred for completed torrents, because the throwing variant would not skip the check.

## Risks / Trade-offs

- An instance that lists both variants would not report a load error for a completed torrent through the throwing method → acceptable, and rTorrent 0.16.30 does not list the throwing variants, so nothing is lost there.
- Files with the right size but wrong content are accepted without a check → this is what adding a torrent as completed means, and it is the behavior on older versions.

## Migration Plan

No data or API migration. Support is detected when Flood connects to rTorrent. Rollback is a code revert.
