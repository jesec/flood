# Design

## Context

In the preferences of qBittorrent, `dl_limit` and `up_limit` are always the normal limits. `transfer/info` returns the limits in effect, and `transfer/setDownloadLimit` and `transfer/setUploadLimit` change them.

## Goals / Non-Goals

**Goals:**

- Show and change the limits that qBittorrent really applies.

**Non-Goals:**

- Turning alternative limits on or off from Flood.
- Updating the limits in an open page when qBittorrent changes mode. Flood reads client settings when the page loads.

## Decisions

### Use the transfer methods

qBittorrent chooses which limits to read or change, so Flood does not need to know the mode. The alternative was to turn off alternative limits on each change, but this would change the mode without asking the user.

## Risks / Trade-offs

- A change made while alternative limits are on is stored in the alternative limits, and the normal limits stay as they were.
