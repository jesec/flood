# Tasks

## 1. Load method selection

- [x] 1.1 In `addTorrentsByFile()`, prefer `load.start_edited` / `load.edited` for completed torrents over JSON-RPC, with the current methods as fallback through `getPreferredMethod()`.
- [x] 1.2 Without JSON-RPC, use `load.raw_start_edited` / `load.raw_edited` for completed torrents when `system.listMethods` includes them, and `load.raw_start` / `load.raw` otherwise.

## 2. Tests

- [x] 2.1 Add unit tests for the selected method with and without JSON-RPC, started or not, completed or not, and with or without the `_edited` methods. Verify that they fail without the change.
- [x] 2.2 Verify that resume data already present in a torrent file is replaced when it is added as completed.

## 3. Integration verification

- [x] 3.1 On rTorrent 0.16.30 and 0.9.8, add completed torrents whose files have the right size but the wrong content, and verify that they are complete without a hash check: single file, multi-file, base path, started later, and added by URL. Verify that a torrent created by Flood is complete.
- [x] 3.2 On both versions, verify that torrents not added as completed are still checked, and that a missing file, a file with the wrong size and a symbolic link are not accepted blindly.
- [x] 3.3 Run `pnpm exec vitest run --project rtorrent`, `pnpm run check-types`, and `pnpm run lint`. Verify all pass.
