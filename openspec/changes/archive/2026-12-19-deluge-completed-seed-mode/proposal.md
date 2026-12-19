# Proposal

## Why

With Deluge, torrents added as completed always go through a full hash check, which can take hours on large torrents. Flood assumes that Deluge cannot skip it, but Deluge has a `seed_mode` option for torrents whose files are all present.

## What Changes

- Add completed torrents with `seed_mode` when all their files are in the destination with the expected size.
- Keep the hash check for the other completed torrents, so that Deluge downloads what is missing.
- Specify the whole add-as-completed behavior for Deluge, including the parts that already existed.

## Capabilities

### New Capabilities

- `deluge-add-completed`: how Flood adds torrents marked as completed to Deluge.

### Modified Capabilities

None.

## Impact

- Changed: `server/services/Deluge/clientGatewayService.ts`, and a new helper in `server/util/torrentFileUtil.ts`.
- New: `server/services/Deluge/clientGatewayService.test.ts`.
- No change to the API, the client or the other torrent clients.
