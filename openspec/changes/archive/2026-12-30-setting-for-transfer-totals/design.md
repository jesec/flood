# Design

## Context

`historyService` stores the sum of the previous sessions for each user, and adds it to the totals reported by the torrent client.

## Decisions

- The setting only changes the totals sent to the browser. Previous sessions are still recorded when it is off, because they cannot be recovered later.
- The setting is read on each poll of the torrent client, so a change is visible at the next update without a restart.
- The reset button is hidden when the setting is off. The totals shown are then those of the torrent client, which Flood cannot reset.
