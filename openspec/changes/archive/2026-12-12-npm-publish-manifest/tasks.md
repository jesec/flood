# Tasks

## 1. Publish manifest and assembly

- [x] 1.1 Add `scripts/prepare-npm-package.mjs` that derives the publish manifest by picking `name`, `version`, `description`, `type`, `keywords`, `license`, `repository`, `bugs`, `bin`, and `engines` from the root manifest, and assembles `artifacts/npm-package/` from `dist/` and the four distribution documents; verify by running it after `pnpm run build` and reading back `artifacts/npm-package/package.json`.
- [x] 1.2 Add `artifacts/` to `.gitignore` and to the ESLint global ignores, so the assembled tree is never linted.

## 2. Workflows

- [x] 2.1 In `.github/workflows/package.yml`, replace the root packing step with the assembly script, pack `artifacts/npm-package`, drop the "Remove prepare script" step, and add a step that fails when the packed manifest declares `dependencies`, `optionalDependencies`, or `peerDependencies`; verify locally with `npm pack` plus `tar -xOf … package/package.json`.
- [x] 2.2 In `.github/workflows/build-binary.yml`, restore the repository manifest into `package/package.json` after extraction (writing through a temporary file) with `name` and `version` taken from the extracted publish manifest, keeping the lockfile copy and `pnpm install --frozen-lockfile`; verify the jq step against a locally packed tarball.
- [x] 2.3 Inspect the packed tarball: `dist/` and the four documents present, no source tree, no `node_modules`, no `scripts`; verify `npm install --global` of the tarball leaves `npm ls --global` showing only Flood and that `flood --help` runs.

## 3. Root manifest and dependency split (blocked on jesec/flood#1483 merging)

- [ ] 3.1 Move the packages bundled into `dist/index.js` from `devDependencies` to `dependencies`, set the root `private` flag, and remove its `files` and `prepack` entries.
- [ ] 3.2 Regenerate `pnpm-lock.yaml` and confirm `pnpm install --frozen-lockfile` passes.
- [ ] 3.3 Re-run the local pack and the binary-manifest restoration check against the new root manifest.

## 4. Renovate grouping

- [ ] 4.1 Add `packageRules` for runtime and development dependencies crossed with ecosystem, appended after the existing npm groups, and disable no rule; validate the config with `pnpm exec renovate-config-validator .github/renovate.json` if the validator is available.
- [ ] 4.2 After the split lands, rebase or replace `#1483` and confirm Renovate opens one PR per group instead of one for every npm update.

## 5. Validation

- [x] 5.1 Run `pnpm run check-source-formatting`, `pnpm run lint`, `pnpm run check-types`, and `pnpm run build`.
- [x] 5.2 Run `openspec validate npm-publish-manifest --strict`.
