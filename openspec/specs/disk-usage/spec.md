# disk-usage Specification

## Purpose

Define which mount points Flood reports in disk usage, how an administrator limits them, and how users choose the ones shown in the sidebar.

## Requirements

### Requirement: Reported mount points

On Linux, FreeBSD, macOS and Windows, Flood SHALL report the size, used space and available space of the file systems listed by the operating system. On other platforms, Flood SHALL report none.

#### Scenario: Default configuration

- **WHEN** Flood starts without the `--watch-mount-point` option
- **THEN** every listed mount point is reported, except the ones excluded below

#### Scenario: Virtual file systems on Linux

- **WHEN** a mount point on Linux has the type `devtmpfs`, `squashfs`, `tmpfs` or `overlay`
- **THEN** it is not reported

#### Scenario: Long mount point

- **WHEN** the path of a mount point has 30 characters or more
- **THEN** it is reported only when it is in the `--watch-mount-point` option

#### Scenario: Names with spaces

- **WHEN** a mount point or its device name contains spaces
- **THEN** the full path of the mount point is reported, with its own sizes

### Requirement: Administrators can limit the reported mount points

Flood SHALL accept a `--watch-mount-point` option. When it is set, Flood SHALL only report the mount points whose path is exactly one of its values. File systems excluded because of their type SHALL stay excluded, even when they are in the option.

#### Scenario: Selected mount points

- **WHEN** `/`, `/boot/efi` and `/data` are mounted and the option is set to `/` and `/data`
- **THEN** only `/` and `/data` are reported

#### Scenario: Path that is not a mount point

- **WHEN** a value of the option is not a listed mount point, or has an extra trailing slash
- **THEN** this value matches nothing and Flood starts normally

#### Scenario: Excluded file system

- **WHEN** the option contains a `tmpfs` mount point on Linux
- **THEN** this mount point is not reported

### Requirement: Forms of the option

The `--watch-mount-point` option SHALL accept the same forms as `--allowedpath`.

#### Scenario: Repeated option

- **WHEN** Flood starts with `--watch-mount-point / --watch-mount-point /data`
- **THEN** the option contains `/` and `/data`

#### Scenario: Comma separated list

- **WHEN** Flood starts with `--watch-mount-point /,/data`
- **THEN** the option contains `/` and `/data`

#### Scenario: Environment variable

- **WHEN** `FLOOD_OPTION_WATCH_MOUNT_POINT` is set to `/,/data`
- **THEN** the option contains `/` and `/data`

### Requirement: Disk usage updates

Flood SHALL send the current disk usage to each client that connects to the activity stream. While at least one client is connected, Flood SHALL refresh it every 10 seconds, and SHALL send it again when the number of mount points or the used space of one of them changes.

#### Scenario: Client connects

- **WHEN** a client connects to the activity stream
- **THEN** it receives a `DISK_USAGE_CHANGE` event with the last known disk usage

#### Scenario: Used space changes

- **WHEN** the used space of a reported mount point changes between two refreshes
- **THEN** connected clients receive a new `DISK_USAGE_CHANGE` event

#### Scenario: Disk usage cannot be read

- **WHEN** the system command that lists the mount points fails
- **THEN** Flood logs the error, keeps the last known disk usage and continues to run

### Requirement: Users choose the mount points shown in the sidebar

The disk usage settings SHALL list the reported mount points, and let each user select and order the ones to show. The sidebar SHALL show a mount point only when it is both selected by the user and reported by the server.

#### Scenario: No mount point selected

- **WHEN** a user has not selected any mount point
- **THEN** the sidebar does not show the disk usage section

#### Scenario: Selected mount point

- **WHEN** a user selects a reported mount point
- **THEN** the sidebar shows its path and the percentage used, with the used, free and total sizes in a tooltip

#### Scenario: Selected mount point is no longer reported

- **WHEN** a user selected a mount point that `--watch-mount-point` no longer includes
- **THEN** it is absent from both the sidebar and the settings list
