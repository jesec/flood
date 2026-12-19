# Design

## Context

Linux and FreeBSD print the device, three sizes, a percentage and the mount point. macOS prints three more columns about inodes before the mount point. Device names and mount points can both contain spaces.

## Goals / Non-Goals

**Goals:**

- Report the full path and the right sizes when a name contains spaces.

**Non-Goals:**

- Changing which mount points are listed, or the Windows implementation.

## Decisions

One regular expression matches three numbers and a percentage, then an optional group for the three macOS columns, then the mount point. A mount point always starts with `/` and the macOS columns never do, so the optional group cannot match part of a mount point. Lines that do not match, such as the header, are skipped.

The alternative is `df --output`, which only exists in GNU coreutils.

## Risks / Trade-offs

- The macOS and FreeBSD formats are covered by unit tests with sample output, not by a run on these systems.
