# Proposal

## Why

Torrent clients only report the totals of their current session. Since #1391, Flood adds the previous sessions to the totals of the sidebar. There is no way to go back to the numbers of the torrent client itself.

## What Changes

- Add a user setting, on by default, to keep the transfer totals when the torrent client restarts.
- Specify the whole behavior of the transfer totals.

## Capabilities

### New Capabilities

- `transfer-totals`: how Flood computes, keeps and resets the downloaded and uploaded totals.

### Modified Capabilities

None.

## Impact

- Changed: `historyService.ts`, the Flood settings schema, and the User Interface tab of the settings.
- No change for users who do not touch the setting.
