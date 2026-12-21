# Proposal

## Why

qBittorrent has normal and alternative global speed limits. Flood only reads and writes the normal ones. When the alternative limits are on, Flood shows the wrong limits, and changing them in Flood has no effect on the real speed ([#495](https://github.com/jesec/flood/issues/495)).

## What Changes

- Show the global speed limits in effect.
- Change the global speed limits in effect.

## Capabilities

### New Capabilities

- `qbittorrent-speed-limits`: which global speed limits of qBittorrent Flood shows and changes.

### Modified Capabilities

None.

## Impact

- Changed: `clientGatewayService.ts` and `clientRequestManager.ts` of qBittorrent.
- No change to the API of Flood or to other clients.
