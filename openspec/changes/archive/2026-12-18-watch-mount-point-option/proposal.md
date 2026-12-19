# Proposal

## Why

Flood can limit disk usage to a list of mount points: `watchMountPoints` is in the config schema and the disk usage filter reads it. But `config.ts` never sets it, so there is no way to turn it on ([#712](https://github.com/jesec/flood/issues/712)).

## What Changes

- Add a `--watch-mount-point` option. Like `--allowedpath`, it can be repeated, take a comma separated list, or come from an environment variable (`FLOOD_OPTION_WATCH_MOUNT_POINT`).
- Parse both options with the same small helper. `--allowedpath` behaves as before.
- Report long mount points when they are in the option. They are still hidden otherwise.
- Without the option, every mount point is reported as before.
- Specify the whole disk usage behavior, including the parts that already existed.

## Capabilities

### New Capabilities

- `disk-usage`: which mount points Flood reports, how the report is limited and refreshed, and what users see.

### Modified Capabilities

None.

## Impact

- Changed: `config.ts`, `server/models/DiskUsage.ts`, the sidebar style for long paths, and a comment in `shared/schema/Config.ts`.
- New: `server/models/DiskUsage.test.ts`. `vitest.config.mts` now includes the tests of `server/models`.
- No change to the API or the user settings.
