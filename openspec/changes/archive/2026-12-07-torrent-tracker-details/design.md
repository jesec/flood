# Design

## Context

See `proposal.md` for motivation. Today `TorrentTracker` is `{url, type}` in `shared/types/TorrentTracker.ts`, `GET /api/torrents/{hash}/trackers` returns whatever the gateway produced with an undocumented `z.unknown()` response, and `TorrentTrackers.tsx` fetches once on mount and renders URL and type only. Each gateway already receives richer data from its client: qBittorrent tracker objects (`status`, `tier`, `num_seeds`, `num_leeches`, `num_downloaded`, `msg`), Transmission `trackerStats` (`tier`, `seederCount`, `leecherCount`, `downloadCount`, `nextAnnounceTime`, `lastAnnounceResult`, `lastAnnounceSucceeded`, `announceState`), Neptune `{url, message, tier}`, Deluge tracker statuses (`tier`, `message`), and rTorrent (`url`, `type`, `isEnabled` only).

## Goals / Non-Goals

**Goals:**

- One additive tracker payload shape that every client can fill to the extent its API allows.
- Consistent status vocabulary in the UI across clients.
- Trackers tab that requests tracker details when opened and degrades to the current two-column view for URL-only clients.
- Documented API response for the trackers endpoint.

**Non-Goals:**

- Per-tracker actions (reannounce, remove, set) — those endpoints already exist and are unchanged.
- Tracker history, sorting, or filtering inside the tab.
- Richer rTorrent tracker data: its `t.multicall` configuration only exposes URL/type/enabled.
- qBittorrent next-announce time: its tracker API does not report one.

## Decisions

**Additive optional fields on `TorrentTracker`.** Add `tier`, `status`, `seeds`, `leechers`, `downloads`, `nextAnnounce`, `message` as optional properties plus a new `TorrentTrackerStatus` enum. Alternative considered: a discriminated union per client — rejected because it leaks client-specific shapes into the shared API and makes the UI branch on client identity, while every consumer only needs to know whether a field is present.

**Normalize tracker status in each adapter, not in the client.** Transmission's `lastAnnounceSucceeded`/`announceState` and qBittorrent's numeric status mean different things. Mapping them to `NOT_CONTACTED | WORKING | UPDATING | ERROR` at the adapter boundary keeps the UI client-agnostic. Transmission mapping: announcing now (`announceState === 3`) → `UPDATING`, else last announce succeeded → `WORKING`, else has not announced → `NOT_CONTACTED`, else → `ERROR`. qBittorrent maps its four non-disabled states one-to-one. Deluge and Neptune have no usable status, so they omit it.

**Put mapping in each client's `util/torrentPropertiesUtil.ts`.** Existing gateways already import URL-type helpers from these files and have Vitest coverage there. Extract `processTorrentTrackers`/`getTorrentTrackerFrom*` helpers so the mapping can be unit-tested without a live client. Gateways keep the same `getTorrentTrackers` signature.

**Conditional columns derived from the returned data.** The tab computes which optional columns exist once per fetch (`trackers.some((t) => t.field !== undefined)`). No new setting or feature flag, and rTorrent keeps exactly today's two columns. This avoids empty columns for clients that only partially populate details.

**Document the response with Zod rather than leaving `z.unknown()`.** Add `torrentTrackerSchema` in `shared/schema/api/torrents.ts` using `z.enum(TorrentTrackerType)` / `z.enum(TorrentTrackerStatus)` and optional fields (zod 4 `z.enum(TSEnum)` style already used in `shared/schema/Auth.ts`), and reference it for the 200 response so OpenAPI lists the fields.

**Fetch when the Trackers tab opens; do not poll.** The tab already calls `fetchTorrentTrackers` from its `useEffect` on mount, which requests `GET /api/torrents/{hash}/trackers`. Keep that single request-on-open behavior: the user needs the tracker message when inspecting the tab, and reopening it refreshes the data. Alternative considered: polling like `TorrentPeers` — rejected because tracker messages change at announce cadence and every poll adds a signed-in request for each open modal. Messages stay out of the torrent list and activity stream, so they are only fetched on demand.

**Formatting.** `nextAnnounce` is unix seconds; render it with the existing `formatDate` helper and omit the cell when the value is absent or non-positive. `downloads` is a count, not a size, so render it as a plain number. The message column wraps long text using the same `overflow-wrap` approach as the URL column.

## Risks / Trade-offs

- Transmission status is derived from announce scheduling and the last announce result, so a tracker that has succeeded once and is now waiting shows `WORKING` even if the next announce later fails — acceptable; the message column carries the failure text. Mitigation: unit tests for each branch.
- Messages reflect the request made when the tab was opened; a tracker that fails afterwards keeps showing the previous message until the tab is reopened. Mitigation: reopening the tab fetches fresh data.
- Wide tables on small screens — the modal body already scrolls; the message column wraps instead of forcing the table wider.
- Adapter payload differences could tempt clients to default missing numbers to `0`; the spec forbids this, and tests assert fields are omitted.

## Migration Plan

None. All new API fields are optional, nothing is persisted, and older clients ignore them. Rollback is a revert of the release; no data migration is involved.
