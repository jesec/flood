# Tasks

## 1. Option

- [x] 1.1 Add `--watch-mount-point` to `config.ts` and pass it to `watchMountPoints`.
- [x] 1.2 Share the list parsing with `--allowedpath`.
- [x] 1.3 Report long mount points that are in the option, and wrap them in the sidebar.
- [x] 1.4 Test that long mount points are hidden by default and reported when they are in the option.

## 2. Verification

- [x] 2.1 On a production build, read the mount points from the `DISK_USAGE_CHANGE` event without the option, and with the option repeated, comma separated, and set from the environment.
- [x] 2.2 Verify an unknown path, a trailing slash, a `tmpfs` mount point, a long mount point, and a failing `df`.
- [x] 2.3 Verify that `--allowedpath` still works repeated and comma separated.
- [x] 2.4 Run `pnpm run check-types`, `pnpm run lint`, `pnpm run check-source-formatting` and the `app` tests.
