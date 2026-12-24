# Design

## Context

- `server/util/diskUsageUtil.ts` lists the mount points with `df` (`wmic` on Windows) and already filters them with `config.watchMountPoints`.
- `server/models/DiskUsage.ts` refreshes the list and sends it to the clients.
- Each user chooses which of the reported mount points appear in the sidebar, with the `mountPoints` setting. It is empty by default.

## Goals / Non-Goals

**Goals:**

- Make the existing filter usable from the command line and the environment.

**Non-Goals:**

- A configuration file, as proposed in #717.
- Selecting mount points for users. The option limits what they can choose from, and they still choose what is shown.
- Changing how mount points are listed. The other limits below already existed and stay as they are.

## Decisions

### Same format as `--allowedpath`

Both options are lists of paths, so they accept the same forms and share one helper. yargs gives an array for a repeated option, and a string for a single option or an environment variable. Only the string is split on commas.

### Exact match

The filter compares the option with the mount point reported by the system, character for character. `/boot/efi/` does not match `/boot/efi`, and a directory inside a mount point does not match it. This is how the existing filter works, and it needs no path resolution.

### Long mount points

Flood hides mount points of 30 characters or more, because they are unlikely to be useful when everything is listed. A mount point in the option was chosen on purpose, so this limit does not apply to it. The sidebar wraps long paths, so that they do not overflow.

## Risks / Trade-offs

- A mistyped path is ignored without a warning, because a mount point may also be mounted later, while Flood is running.
- Mount points that contain a space are cut at the space when the output of `df` is read, so the option cannot match their full path.
- A comma always separates two paths in a single value. Repeat the option for a path that contains a comma.
