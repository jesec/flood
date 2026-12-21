# Proposal

## Why

Flood requests a full hash check for every torrent added as completed to Transmission. Since 4.0, Transmission accepts files that are already complete after it checks the first piece only. The forced check cancels this: a torrent added as completed is fully checked, while the same torrent added without the option is not.

## What Changes

- Stop requesting a hash check for torrents added as completed. Transmission already looks for existing files when a torrent is added.
- Specify the whole add-as-completed behavior for Transmission.

## Capabilities

### New Capabilities

- `transmission-add-completed`: how Flood adds torrents marked as completed to Transmission.

### Modified Capabilities

None.

## Impact

- Changed: `server/services/Transmission/clientGatewayService.ts`.
- New: `server/services/Transmission/clientGatewayService.test.ts`.
- No change to the API, the client or the other torrent clients.
