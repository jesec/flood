# Proposal

## Why

Until 4.7, dropping a torrent file on the torrent list added it right away. Since 4.8, it opens the "Add Torrents" window, which gives more control but needs one more step for each drop. Users who always keep the default choices have no way to skip it ([#1123](https://github.com/jesec/flood/issues/1123)).

## What Changes

- Add a user setting, off by default, to add dropped torrent files without opening the window.
- Specify what happens when torrent files are dropped on the torrent list, including the behavior that already existed.

## Capabilities

### New Capabilities

- `torrent-file-drop`: what Flood does with torrent files dropped on the torrent list or opened from the operating system.

### Modified Capabilities

None.

## Impact

- New setting `UIAddDroppedTorrentsDirectly`, shown in the "User Interface" settings.
- Changed: `TorrentListDropzone.tsx`, `MiscUISettingsList.tsx`, the settings schema and type, and `en.json`.
- No change to the API.
