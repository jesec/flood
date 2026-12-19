# Proposal

## Why

Flood splits each line of the `df` output on spaces. A mount point such as `/mnt/my disk` is reported as `/mnt/my`, so `--watch-mount-point` cannot match it. A device name with a space, such as `//nas/my movies`, shifts every column and gives wrong sizes and a wrong path.

## What Changes

- Read the numeric columns of `df` and keep everything after them as the mount point.
- Use the same function for Linux, FreeBSD and macOS.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `disk-usage`: mount points and device names can contain spaces.

## Impact

- Changed: `server/util/diskUsageUtil.ts`. New: `server/util/diskUsageUtil.test.ts`.
- A user who selected a mount point under its cut path has to select it again in the settings.
- Windows is not affected, because mount points are drive letters.
