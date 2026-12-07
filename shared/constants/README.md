# Torrent status model

`TorrentProperties.status` is an **array of labels**, not a single state. A torrent can carry several labels at once, for example `['seeding', 'queued', 'inactive', 'complete']`. Each label belongs to a dimension, and adapters must only emit labels defined here. The client relies on these dimensions when it renders the status icon and applies the sidebar filters.

Labels are defined in [`torrentStatusMap.ts`](./torrentStatusMap.ts).

## Dimensions

| Dimension  | Labels                              | Rule                                                                                                                                                                                                                        |
| ---------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase      | `downloading`, `seeding`, `stopped` | At most one. Describes what the torrent is currently doing.                                                                                                                                                                 |
| Queue      | `queued`                            | At most one. The client holds the torrent in a queue instead of letting it transfer. It refines the phase (`downloading` + `queued`, `seeding` + `queued`) and can accompany `checking`; it never replaces the phase label. |
| Activity   | `active`, `inactive`                | Exactly one for every torrent **except** those in a transient local operation (`checking`, `moving`, and the qBittorrent `allocating` state). Derived from the observed transfer rates: `active` if `downRate > 0           |     | upRate > 0`, otherwise `inactive`. |
| Operation  | `checking`, `moving`                | At most one. A local operation (verify, move, allocate), not a transfer phase. It replaces the phase and carries **no** activity label.                                                                                     |
| Completion | `complete`                          | Flag. All data is present; it can accompany any phase or operation.                                                                                                                                                         |
| Health     | `warning`, `error`                  | Flags for client-reported problems; they can accompany any label.                                                                                                                                                           |

`inactive` means “no bytes are moving”, not “paused”: a stopped torrent is `inactive`, and an idle seeding torrent is `inactive` as well.

## Per-client mapping

### Transmission

Activity is derived once from both rates for every state except the checking states.

| `TransmissionTorrentStatus` | Labels                              |
| --------------------------- | ----------------------------------- |
| `TR_STATUS_CHECK`           | `checking`                          |
| `TR_STATUS_CHECK_WAIT`      | `checking`, `queued`                |
| `TR_STATUS_DOWNLOAD`        | `downloading`, `active`/`inactive`  |
| `TR_STATUS_DOWNLOAD_WAIT`   | `downloading`, `queued`, `inactive` |
| `TR_STATUS_SEED`            | `seeding`, `active`/`inactive`      |
| `TR_STATUS_SEED_WAIT`       | `seeding`, `queued`, `inactive`     |
| `TR_STATUS_STOPPED`         | `stopped`, `inactive`               |

`complete` is appended when `totalSize > 0 && haveValid === totalSize`. The `totalSize > 0` guard is required because a magnet link has `haveValid === totalSize === 0` until Transmission fetches its metadata. `warning` / `error` come from the `error` field.

### qBittorrent

| `state`                                 | Labels                                      |
| --------------------------------------- | ------------------------------------------- |
| `error`, `missingFiles`                 | `error`, `inactive`, `stopped`              |
| `uploading`                             | `complete`, `active`, `seeding`             |
| `pausedUP`, `stoppedUP`                 | `complete`, `inactive`, `stopped`           |
| `queuedUP`                              | `complete`, `inactive`, `seeding`, `queued` |
| `stalledUP`                             | `complete`, `inactive`, `seeding`           |
| `forcedUP`                              | `complete`, `active`/`inactive`, `seeding`  |
| `checkingUP`                            | `complete`, `checking`                      |
| `allocating`                            | `downloading`                               |
| `metaDL`, `forcedMetaDL`, `downloading` | `active`, `downloading`                     |
| `forcedDL`                              | `active`/`inactive`, `downloading`          |
| `pausedDL`, `stoppedDL`                 | `inactive`, `stopped`                       |
| `queuedDL`                              | `inactive`, `downloading`, `queued`         |
| `stalledDL`                             | `inactive`, `downloading`                   |
| `checkingDL`                            | `checking`                                  |
| `moving`                                | `moving`                                    |
| `checkingResumeData`, `unknown`         | `checking`                                  |

`warning` is appended when the tracker message is non-empty. `allocating` is reported as `downloading` without an activity label because disk allocation is a local operation.

### Deluge

| `state`                 | Labels                             |
| ----------------------- | ---------------------------------- |
| `Checking`              | `checking`                         |
| `Downloading`, `Queued` | `downloading`, `active`/`inactive` |
| `Seeding`               | `seeding`, `active`/`inactive`     |
| `Paused`                | `stopped`, `active`/`inactive`     |
| any other value         | `error`, `active`/`inactive`       |

`complete` is appended when `progress === 100`. Deluge does not expose a separate queue label: `Queued` is reported as `downloading`.

### rTorrent

| Condition                         | Labels                                     |
| --------------------------------- | ------------------------------------------ |
| `isHashing`                       | `checking`                                 |
| `isComplete && isOpen && state`   | `complete`, `seeding`, `active`/`inactive` |
| `isComplete && isOpen && !state`  | `stopped`, `complete`, `active`/`inactive` |
| `isComplete && !isOpen`           | `stopped`, `complete`, `active`/`inactive` |
| `!isComplete && isOpen && state`  | `downloading`, `active`/`inactive`         |
| `!isComplete && isOpen && !state` | `stopped`, `active`/`inactive`             |
| `!isComplete && !isOpen`          | `stopped`, `active`/`inactive`             |

`error` comes from `d.message`. When `t.error_message`, `t.warning_message`, and `string.length` are available, tracker messages add `warning`: any message for a private torrent, and a message on every enabled non-DHT tracker for a public torrent. Without those commands, a `Tracker:`-prefixed `d.message` is a `warning` and any other non-empty `d.message` is an `error`. rTorrent has no queue and no `moving` state.

## Invariants

1. `active` and `inactive` are mutually exclusive.
2. Transient operations (`checking`, `moving`, and qBittorrent `allocating`) carry no activity label.
3. `queued` never replaces the phase label it refines.
4. `complete` requires known data size on Transmission: a magnet without metadata is not complete.
5. Consumers must not assume a single state or read `status[0]`; labels from different dimensions coexist.
6. Per-label counts overlap by design: `Downloading + Seeding + Complete` can exceed the number of torrents. `Active + Inactive` equals `All` except while torrents are in a transient operation.

## Client behavior

- `torrentStatusEffective` picks one label for the list status icon. Priority: `warning` > `error` > `moving` > `checking` > `queued` > `stopped` > `downloading` > `seeding`.
- `torrentStatusClasses` maps labels to the CSS classes used by the progress bar.
- Sidebar status filters use the server-computed per-label counts. Selecting several labels means “match any” by default and “match all” when the match-all switch is enabled (`TorrentFilterStore.statusFilterMatchAll`).

## Adding or changing a label

1. Define the label and its dimension in this document.
2. Add it to `torrentStatusMap`.
3. Map it in every adapter that can produce an equivalent state, and decide whether it carries an activity label.
4. If it is filterable, add the sidebar entry, icon, and `filter.status.*` string.
5. Update `torrentStatusEffective` if the label should win over others in the list.
6. Add tests for every adapter mapping.
