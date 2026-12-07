# Tasks

## 1. Collect tracker messages

- [x] 1.1 Add a `trackerMessages` entry to `torrentListMethodCallConfigs` with the `false=` placeholder and a transformer that parses `enabled|type|errorLength|warningLength` records separated by `|||` and `|`, ignoring disabled trackers and DHT, and returns the eligible tracker count plus the count with a non-empty message. Verify with unit tests covering HTTP/UDP records, disabled trackers, DHT, empty messages, and messages whose text contains separator-like characters (the transmitted value is numeric, so the text cannot affect parsing).
- [x] 1.2 Add a helper that builds the torrent list method-call array from `methodList`, replacing the `trackerMessages` placeholder with `cat="$t.multicall=d.hash=,t.is_enabled=,t.type=,string.length=(t.error_message),cat={|},string.length=(t.warning_message),cat={|||}"` only when `t.error_message`, `t.warning_message`, and `string.length` are listed. Verify with unit tests for the supported and unsupported branches.
- [x] 1.3 Use the helper in `fetchAvailableMethodCalls()` and pass the parsed tracker counts plus the command-availability flag into `getTorrentStatusFromProperties()`. Verify with `pnpm run check-types`.

## 2. Status classification

- [x] 2.1 Add a `hasTrackerMessageCommands` parameter to `getTorrentStatusFromProperties()`. When true, a private torrent warns on any tracker message, a public torrent warns only when every eligible tracker has a message and at least one eligible tracker exists, and any non-empty `d.message` is an error; when false, keep the `Tracker:` prefix heuristic. Verify with unit tests for private-any, public-all, public-partial, public-zero-trackers, disabled/DHT exclusion, local hard error with commands, legacy prefix without commands, and empty messages.
- [x] 2.2 Update the rTorrent section of `shared/constants/README.md` to describe the command-dependent, privacy-dependent mapping: tracker messages warn when `t.error_message` / `t.warning_message` are available (any for private, all for public), and the `Tracker:` prefix is the fallback otherwise. Verify the documented status mapping matches the tests.

## 3. Integration verification

- [ ] 3.1 Run `pnpm exec vitest run --project rtorrent`, `pnpm run check-types`, and `pnpm run lint`. Verify all pass.

## Workflow follow-up

- Archive the change after implementation and review are complete.
