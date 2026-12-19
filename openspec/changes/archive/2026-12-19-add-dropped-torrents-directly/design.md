# Design

## Context

`TorrentListDropzone` receives files in two ways: dropped on the list, or opened from the operating system when Flood is installed as an app. Both open the "Add Torrents" window.

## Goals / Non-Goals

**Goals:**

- Let users add dropped files in one step, with the same defaults as the window.

**Non-Goals:**

- Changing the default behavior.
- Skipping the window for links, or for files opened from the operating system. A double click on a file is easier to do by mistake than a drop on the list.

## Decisions

### Let the server choose the destination

The client sends no destination. The server then uses the last destination chosen without a tag, or the default directory of the torrent client. The window is prefilled with the same values.

### Reuse the last "Start Torrent" choice

`startTorrentsOnLoad` already stores the last choice made in the window, so no other setting is needed.

## Risks / Trade-offs

- A file that is not a valid torrent is sent to the server, and the user sees the usual error message.
