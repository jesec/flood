# Proposal

## Why

Flood currently infers a tracker problem on rTorrent from the prefix of `d.message` (`Tracker: [...]`). That string mixes download-level errors with tracker announce results, so a healthy torrent with one failing backup tracker is reported as `warning`, and a real download error is indistinguishable from a tracker error without string parsing. rTorrent 0.16.29 added `t.error_message` and `t.warning_message`, which expose tracker messages directly.

## What Changes

- Detect `t.error_message` / `t.warning_message` per rTorrent instance through `system.listMethods`.
- When available, fetch enabled, non-DHT tracker error and warning messages together with the torrent list using a nested `t.multicall`.
- Branch status classification on command availability: when the commands exist, tracker messages are soft errors (`warning`) and any non-empty `d.message` is a hard error (`error`); when they do not exist, keep the legacy `d.message` prefix heuristic (`Tracker:` → `warning`, otherwise `error`).
- Decide the soft error from the torrent's privacy: a private torrent warns when any enabled non-DHT tracker reports a message; a public torrent warns only when every enabled non-DHT tracker reports a message.
- Keep `d.message` as the source of `error` for download-level failures.
- Update the rTorrent status documentation and unit tests.

## Capabilities

### New Capabilities

- `torrent-tracker-health`: how tracker messages influence rTorrent torrent status.

### Modified Capabilities

None.

## Impact

- `server/services/rTorrent/clientGatewayService.ts`: method availability detection, torrent list method calls, tracker message assembly.
- `server/services/rTorrent/constants/methodCallConfigs/torrentList.ts`: tracker message field and parsing.
- `server/services/rTorrent/util/torrentPropertiesUtil.ts`: status derivation from tracker and download messages.
- `server/services/rTorrent/util/torrentPropertiesUtil.test.ts`: regression coverage.
- `shared/constants/README.md`: rTorrent status documentation.
- rTorrent < 0.16.29 keeps the existing prefix-based behavior; no client API or settings changes.
