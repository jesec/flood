# Proposal

## Why

Adding a torrent as completed is meant to skip the hash check. With rTorrent, Flood does this by writing `libtorrent_resume` data into the torrent before loading it. Since 0.16.29, rTorrent drops the progress in this data unless the torrent is loaded with one of the new `load.*_edited` methods, so completed torrents are fully checked again.

## What Changes

- Load completed torrents with `load.edited` / `load.start_edited`, or `load.raw_edited` / `load.raw_start_edited` when the connection does not use JSON-RPC.
- Detect these methods per rTorrent instance through `system.listMethods`, and keep the current methods when they are not available.
- Keep the current methods for torrents that are not added as completed.
- Specify the whole add-as-completed behavior for rTorrent, including the parts that already existed and the differences between rTorrent versions.

## Capabilities

### New Capabilities

- `rtorrent-add-completed`: how Flood adds torrents marked as completed to rTorrent, on older and newer versions.

### Modified Capabilities

None.

## Impact

- `server/services/rTorrent/clientGatewayService.ts`: load method selection in `addTorrentsByFile()`. Torrent files fetched from a URL and torrents created by Flood go through the same function.
- `server/services/rTorrent/clientGatewayService.test.ts`: coverage for the selected method.
- No API, settings or UI changes. rTorrent < 0.16.29 and the other clients are not affected.
