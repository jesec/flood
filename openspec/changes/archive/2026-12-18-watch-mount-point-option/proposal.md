# Proposal

## Why

Flood can limit disk usage to a list of mount points: `watchMountPoints` is in the config schema and the disk usage filter reads it. But `config.ts` never sets it, so there is no way to turn it on ([#712](https://github.com/jesec/flood/issues/712)).

## What Changes

- Add a `--watchmountpoint` option. Like `--allowedpath`, it can be repeated, take a comma separated list, or come from an environment variable (`FLOOD_OPTION_WATCHMOUNTPOINT`).
- Parse both options with the same small helper. `--allowedpath` behaves as before.
- Without the option, every mount point is reported as before.
- Specify the whole disk usage behavior, including the parts that already existed.

## Capabilities

### New Capabilities

- `disk-usage`: which mount points Flood reports, how the report is limited and refreshed, and what users see.

### Modified Capabilities

None.

## Impact

- Changed: `config.ts`, and a comment in `shared/schema/Config.ts`.
- No change to the API, the user settings or the client.
