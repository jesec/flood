# Proposal

## Why

Flood's `dist/index.js` is a self-contained bundle, so `npm install` must not pull any dependencies. To keep that guarantee the project moved every package into the root `devDependencies`, which erased the distinction between what ships in the bundle and what is build tooling. Renovate now sees no production dependencies: its production group never matches, and [#1483](https://github.com/jesec/flood/pull/1483) mixes 69 minor/patch updates across fastify, react, vite, eslint, storybook, and lingui into a single PR, so one failure blocks every runtime update.

The root manifest is also the published manifest: the tarball is produced by packing the project root, which couples the npm artifact to the repository layout and to the pkg build.

## What Changes

- Derive the published manifest from the project manifest by picking only identity and entry-point fields, so dependency, script, and build fields never reach the registry even when the project manifest gains new fields.
- Add `scripts/prepare-npm-package.mjs`, which derives the publish manifest and assembles `artifacts/npm-package/` from the built `dist/` output and the distribution documents.
- `package.yml` packs the staging directory instead of the project root, and fails the build if the packed manifest declares dependencies.
- `build-binary.yml` restores the repository build manifest after extracting the tarball, so pkg builds keep their dependencies, scripts, and `pkg` targets while the published manifest stays dependency-free.
- Move the packages that are bundled into the shipped output back to `dependencies` in the root `package.json`, mark the root manifest private, drop its root-only `files` and `prepack` entries, and regenerate `pnpm-lock.yaml`.
- Group Renovate updates by dependency class (runtime vs. development tooling) and by ecosystem, so a runtime regression and a storybook bump never share a PR.
- Out of scope: versioning and release channels, what is bundled into `dist/index.js`, and the binary, container, and Debian packaging paths.

## Capabilities

### New Capabilities

- `release-packaging`: contract of the published npm package (contents, install-time behavior) and how it is assembled from the build output.

### Modified Capabilities

None.

## Impact

- New: `scripts/prepare-npm-package.mjs`.
- Changed: `.github/workflows/package.yml`, `.github/workflows/build-binary.yml`, `.gitignore`.
- Follow-up, blocked on the open Renovate PR: root `package.json`, `pnpm-lock.yaml`, `.github/renovate.json`.
- Consumers of the tarball: the npm registry, `distribution/containers/Dockerfile.release` (`npm i -g`), `Dockerfile.distroless`, and the pkg binary build.
