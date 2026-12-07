# Design

## Context

See `proposal.md` for motivation and `specs/torrent-tracker-health/spec.md` for the behavior contract.

Current rTorrent integration:

- `fetchAvailableMethodCalls()` reads `system.listMethods` and replaces unsupported methods with the `false=` sentinel. `getMethodCalls()` only checks the method name before the first `=`, so methods nested inside `cat="$t.multicall=..."` are not checked automatically. A config can now declare `requiredMethods` to make that dependency explicit.
- `fetchTorrentList()` sends one `d.multicall2` request whose arguments are the `torrentListMethodCallConfigs` entries in declaration order; responses are matched positionally by `processMethodCallResponse()`.
- Existing nested multicalls (`trackerURIs`, `seedsTotal`) use `cat="$t.multicall=d.hash=,...,cat={|||}"` and parse the `|||`-separated result.
- rTorrent 0.16.29 registers `t.error_message` and `t.warning_message`. Later rTorrent versions (`33dbc718`) stop writing tracker errors to `d.message` while another enabled non-DHT tracker is working, so `d.message` alone can no longer signal every tracker problem.

## Goals / Non-Goals

**Goals:**

- Use per-tracker messages when rTorrent supports them, without an extra RPC per torrent.
- Keep the existing request shape and positional response mapping intact.
- Preserve behavior on older rTorrent versions.

**Non-Goals:**

- Changing the client-facing torrent API or UI components.
- Adding tracker messages to the tracker list returned by `getTorrentTrackers`.
- Replicating rTorrent's "suppress tracker errors while another tracker works" rule for private torrents; only public torrents require every tracker to report a message.

## Decisions

### Detect support from `system.listMethods`

Require `t.error_message`, `t.warning_message`, and `string.length`; the first two were introduced together, and `string.length` predates them. Version parsing is rejected because Flood already uses the command list for capability detection and because custom builds may expose commands independent of the version string.

### Add a conditional `trackerMessages` field to the torrent list request

Declare a `trackerMessages` config with the nested call and `requiredMethods: ['cat', 't.multicall', 't.is_enabled', 't.type', 'string.length', 't.error_message', 't.warning_message']`:

```
cat="$t.multicall=d.hash=,t.is_enabled=,t.type=,string.length=(t.error_message),cat={|},string.length=(t.warning_message),cat={|||}"
```

`getMethodCalls()` replaces the entry with `false=` when any required method is missing from `system.listMethods`, so the position stays reserved in the `d.multicall2` argument list and old rTorrent never receives an unknown command.

`|||` separates trackers and `|` separates the two numeric lengths within one tracker. The separator literals come from `cat=` calls appended to the multicall, the same mechanism the existing nested multicalls use. Only lengths are transferred, never the message text, so arbitrary tracker content cannot collide with the separators.

This keeps one request per refresh and avoids per-torrent `t.multicall` calls. Always including the nested multicall would make the entire torrent list request fail on rTorrent versions that lack the commands, so the config declares its dependencies instead of relying on the top-level `cat` check.

### Parse the multicall into per-tracker message counts

Split records on `|||`, then split each record into the enabled flag, tracker type, and the error/warning message lengths separated by `|`. Ignore disabled trackers and tracker type `3` (DHT). Keep the total number of eligible trackers and how many of them report a non-empty message. Existing `TorrentTrackerType` values already match rTorrent's `t.type` values (`HTTP=1`, `UDP=2`, `DHT=3`).

Using `string.length` keeps message content out of the response entirely, so quotes, newlines, `|`, or `|||` inside a tracker message cannot break the parser. `string.length` predates `t.error_message`, so requiring it does not narrow the supported rTorrent versions.

`transformValue` returns `undefined` for the `false=` sentinel response and a count summary for a string response, including the empty string produced when the torrent has no trackers. This makes command availability part of the parsed value instead of a separate flag.

The total count is needed because public torrents only warn when every eligible tracker has a message. Counting disabled or DHT trackers would make that condition unreachable or meaningless.

A message containing a literal `|||` would be split incorrectly. The existing tracker URI and seed-count multicalls accept the same limitation, and rTorrent tracker messages do not normally contain triple pipes.

### Classify status by parsed tracker counts and privacy

`getTorrentStatusFromProperties()` branches on whether `trackerMessages` is present instead of taking a separate capability flag.

When `trackerMessages` is a summary (the commands were available):

- Private torrent with at least one non-empty tracker message → `warning` (soft error).
- Public torrent with at least one eligible tracker and a non-empty message on every eligible tracker → `warning`.
- Any non-empty `d.message` → `error` (hard error).
- Tracker messages are never a source of `error`, and the `Tracker:` prefix is not inspected.

The private/public split reflects tracker topology. A private torrent depends on its tracker, so any reported problem matters. A public torrent commonly lists dead backup trackers, and rTorrent's `33dbc718` stops writing tracker errors to `d.message` while another tracker works. Requiring every public tracker to report a message approximates "no tracker is working" without repeating that rTorrent-side decision for one failed backup. qBittorrent and Neptune warn on any per-tracker message, but they do not distinguish private from public torrents.

When `trackerMessages` is `undefined` (the commands were unavailable):

- Non-empty `d.message` starting with `Tracker:` → `warning`.
- Any other non-empty `d.message` → `error`.
- No tracker message is collected, so there is no second warning source.

This preserves the current prefix heuristic only where it is still the only signal, and avoids guessing from `d.message` on instances that expose tracker messages explicitly. The same parsed value that says whether the nested multicall ran also selects the classification mode, so the request shape and the classification mode cannot drift apart.

## Risks / Trade-offs

- A stale per-tracker error keeps a private torrent in `warning` until that tracker succeeds or is disabled → acceptable because `warning` is non-fatal and reflects rTorrent's reported state.
- A public torrent with one failed tracker no longer warns; it only warns when every enabled non-DHT tracker reports a message → intentional, matching rTorrent's own suppression of tracker errors while another tracker works.
- rTorrent versions that already expose the commands but still copy tracker errors into `d.message` (0.16.29 before `33dbc718`) can report both `warning` and `error` for the same tracker failure → `warning` wins the effective status icon, and upgrading to a build with the suppression commit removes the duplicate; no version-specific special case is added.
- Incorrect parsing if a tracker message contains `|||` → same accepted limitation as existing nested multicalls; the separator choice is local to the new field.
- Without the commands, rTorrent keeps the `Tracker:` prefix heuristic → behavior is unchanged, so no migration is required.

## Migration Plan

No data or API migration. The feature is detected at connection startup and degrades to the existing behavior automatically. Rollback is a code revert; torrents reconnect on the next service bootstrap.
