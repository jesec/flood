# Tasks

## 1. Collect tracker messages

- [x] 1.1 Add a `trackerMessages` entry to `torrentListMethodCallConfigs` whose transformer parses `enabled|type|errorLength|warningLength` records separated by `|||` and `|`, ignoring disabled trackers and DHT, and returns the eligible tracker count plus the count with a non-empty message. Return `undefined` for the `false=` sentinel response so the status logic can distinguish unavailable commands from zero trackers. Verify with unit tests covering HTTP/UDP records, disabled trackers, DHT, empty messages, no trackers, and the `false=` response.
- [x] 1.2 Declare the nested `cat="$t.multicall=d.hash=,t.is_enabled=,t.type=,string.length=(t.error_message),cat={|},string.length=(t.warning_message),cat={|||}"` call with `requiredMethods`, and make `getMethodCalls()` fall back to `false=` when any required method is missing. Use `getMethodCalls(torrentListMethodCallConfigs, methodList)` in `fetchAvailableMethodCalls()`. Verify with unit tests for the available and missing-command branches.
- [x] 1.3 Rely on the parsed `trackerMessages` value in `getTorrentStatusFromProperties()` instead of a separate capability flag. Verify with `pnpm run check-types`.

## 2. Status classification

- [x] 2.1 Make `getTorrentStatusFromProperties()` branch on whether `trackerMessages` is present. With a summary, a private torrent warns on any tracker message, a public torrent warns only when every eligible tracker has a message and at least one eligible tracker exists, and any non-empty `d.message` is an error; without a summary, keep the `Tracker:` prefix heuristic. Verify with unit tests for private-any, public-all, public-partial, public-zero-trackers, disabled/DHT exclusion, local hard error with commands, legacy prefix without commands, and empty messages.
- [x] 2.2 Update the rTorrent section of `shared/constants/README.md` to describe the command-dependent, privacy-dependent mapping: tracker messages warn when `t.error_message` / `t.warning_message` are available (any for private, all for public), and the `Tracker:` prefix is the fallback otherwise. Verify the documented status mapping matches the tests.

## 3. Integration verification

- [x] 3.1 Run `pnpm exec vitest run --project rtorrent`, `pnpm run check-types`, and `pnpm run lint`. Verify all pass.

## Workflow follow-up

- Archive the change after implementation and review are complete.
