# Design

## Context

See `proposal.md` for motivation. Current constraints that shape the approach:

- The root `package.json` is both the development manifest and the published manifest; `package.yml` packs the repository root.
- `dist/index.js` is a single self-contained bundle produced by `scripts/build.mjs`, and `config.ts` / `server/bin/web-server.ts` import `package.json`, so name and version are baked in at build time.
- The same tarball feeds the pkg binary build, which extracts it, copies the repository `pnpm-lock.yaml`, runs `pnpm install --frozen-lockfile`, then `pnpm run pkg`.
- The release and rolling workflows publish the tarball artifact with `pnpm publish <tarball>`; the release container installs it with `npm i -g`.

## Goals / Non-Goals

**Goals:**

- Keep the published package dependency-free and install-silent while the repository manifest declares real dependency classes.
- Make packing independent of the repository layout.
- Keep the binary and container pipelines building from the same artifact that is published.

**Non-Goals:**

- Changing what is bundled into `dist/index.js` or how assets are embedded.
- Changing versioning, tags, or release channels.
- Introducing a second dependency graph or a second lockfile.

## Decisions

### D1: Derive the published manifest from the project manifest

The assembly script picks a fixed set of identity and entry-point fields (`name`, `version`, `description`, `type`, `keywords`, `license`, `repository`, `bugs`, `bin`, `engines`) and writes them into the staging manifest. A checked-in copy of those fields drifts as soon as the project manifest changes and needs a validation layer to stay correct; an allowlist fails closed instead, so dependency, script, build, and future project fields never publish by accident.

Alternatives: a checked-in publish manifest (rejected: duplicates ten fields and needs validation to stay in sync); copying the project manifest and deleting known-unsafe fields (rejected: fails open, so a new field publishes by default).

### D2: Assemble a staging directory and pack from it

`scripts/prepare-npm-package.mjs` copies `dist/` and the distribution documents into `artifacts/npm-package/`, writes the derived publish manifest there, and the workflow runs `npm pack` inside that directory. Packing from a staging directory means the tarball contents are exactly the assembled files, with no reliance on npm's `files` filtering.

Alternative: rewrite the root manifest in `prepack` and pack the root. Rejected because it mutates the working tree during packing and would race with the build that also reads the manifest.

### D3: The root manifest stays the single manifest

Dependency versions, scripts, `pkg` targets, and the lockfile live in the root manifest only, so Renovate, pnpm, and the build operate on one graph. Because the publish manifest is derived at pack time, there is nothing to keep in sync; the field allowlist is the only place that decides what is published.

### D4: Restore the repository manifest in the binary pipeline

After extracting the tarball, `build-binary.yml` overwrites `package/package.json` with the repository manifest, keeping only `name` and `version` from the published manifest. The pkg build then gets the dependency set that matches the lockfile, the `pkg` targets, and the `pkg` script, while `dist/` still comes from the exact tarball that is published. The manifest is written through a temporary file because the shell would otherwise truncate the file jq is still reading.

Alternative: build binaries from a source checkout. Rejected because it duplicates the build, needs the same name/version overrides, and no longer guarantees the binary and the npm package share one build output.

### D5: Restore the root dependency split after the open Renovate PR merges

Moving bundled packages back to `dependencies` regenerates `pnpm-lock.yaml`'s importer sections, which conflicts with the open `#1483` lockfile update. The publishing pipeline is independent of that split, so it lands first; the manifest restructure and the Renovate grouping land afterwards.

### D6: Renovate groups by dependency class and ecosystem

`packageRules` gain groups for runtime and development dependencies crossed with ecosystem (server, client, storybook, lingui, lint and TypeScript, build, test, packaging). Dependency class tells whether an update ships; ecosystem makes a failing update attributable. Rules are appended after the existing npm groups because later rules override `groupName` for a matching update.

Alternatives: one PR per package (too many concurrent PRs for the configured limits); keeping the two giant groups (the problem this change solves).

## Risks / Trade-offs

- **A publish field is missing from the allowlist** → the field is silently omitted from the registry manifest; the allowlist is one short, reviewed list, and the packed-tarball check catches missing install metadata such as `bin`.
- **Packing the wrong directory** (for example, publishing from the project root by mistake) → the root manifest becomes `private` in D5, and CI asserts the packed manifest has no dependency fields.
- **Binary pipeline divergence** if the repository manifest stops matching the lockfile → the pipeline still runs `pnpm install --frozen-lockfile`, which fails loudly.
- **Two-phase landing** leaves a short window where the root manifest still has everything in `devDependencies`; the publish pipeline works in both states, only the Renovate split is deferred.

## Migration Plan

1. Land the publish manifest, assembly script, and the two workflow changes. The npm tarball keeps the same contents it has today.
2. After `#1483` merges, move bundled packages to `dependencies`, set the root manifest private, regenerate the lockfile, and update the Renovate rules.
3. Verify the next release and rolling build install without dependencies and that pkg binaries still build and run; roll back by reverting the workflow changes, which does not affect the dependency split.
