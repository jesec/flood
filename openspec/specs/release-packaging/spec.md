# release-packaging Specification

## Purpose

Defines the contract of the published npm package — what it contains, how it installs, and how it is assembled from the build output — so that installing Flood stays self-contained while the repository manifest remains free to describe build and tooling dependencies.

## Requirements

### Requirement: The published package installs without downloading dependencies

The manifest inside the published tarball SHALL NOT declare `dependencies`, `optionalDependencies`, or `peerDependencies`, and SHALL NOT declare lifecycle scripts, so that installing Flood never resolves or downloads another package.

#### Scenario: Global install resolves nothing else

- **WHEN** a user installs a published Flood tarball with `npm install --global`
- **THEN** npm fetches no package other than Flood itself

#### Scenario: Inspecting the published manifest

- **WHEN** the `package.json` inside a published tarball is read
- **THEN** the runtime, optional, and peer dependency fields are absent and no install lifecycle script is declared

### Requirement: The published package carries the build output and distribution documents

The tarball SHALL contain the built `dist/` directory and the distribution documents (`README.md`, `LICENSE`, `CHANGELOG.md`, `SECURITY.md`), and SHALL NOT contain the project source tree, the repository manifest, or `node_modules`.

#### Scenario: Tarball contents

- **WHEN** a published tarball is listed
- **THEN** it contains `package/dist/**` and the four distribution documents, and no project source file

#### Scenario: The executable entry point resolves

- **WHEN** the package is installed globally
- **THEN** the `flood` command runs the bundled `dist/index.js`

### Requirement: The published manifest is derived from the project manifest

The published manifest SHALL be derived from the project manifest by copying only identity and entry-point fields: `name`, `version`, `description`, `type`, `keywords`, `license`, `repository`, `bugs`, `bin`, and `engines`. Dependency, script, build, and lockfile fields SHALL NOT be copied, and a field the project manifest gains later SHALL NOT be published until it is added to that set.

#### Scenario: Versioned release

- **WHEN** the project manifest reports version `4.17.1`
- **THEN** the published tarball's manifest reports version `4.17.1`

#### Scenario: Rolling build override

- **WHEN** the release pipeline overrides the project name and version before building
- **THEN** the published tarball's manifest reports that overridden name and version

#### Scenario: A field outside the publish set is not copied

- **WHEN** the project manifest carries a script, a dependency, or any field outside the publish set
- **THEN** the published manifest does not contain that field

### Requirement: Standalone binaries are built from the published build output

The standalone binary pipeline SHALL take the built `dist/` output from the published tarball and its dependency set, scripts, and pkg targets from the repository manifest, so a binary matches the npm package it was cut from.

#### Scenario: Binary build from a published tarball

- **WHEN** the release pipeline extracts a published tarball and builds executables
- **THEN** the build installs the repository dependency set at the locked versions and the resulting executable runs `flood --help`
