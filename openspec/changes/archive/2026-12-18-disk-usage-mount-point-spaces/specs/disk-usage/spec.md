# Spec Delta

## MODIFIED Requirements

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
