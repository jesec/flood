# Proposal

## Why

- A download rule without tags cannot be saved: the form sends an empty tag, which the server refuses since 4.12.2. When a rule is edited, the old version is removed first, so the rule is lost.
- The "Use as Base Path" option of a rule is saved but never used, and it is shown as off when the rule is edited.

## What Changes

- Save rules without tags.
- Remove the old version of an edited rule only once the new one is saved.
- Use the base path option when a rule adds torrents, and show its saved value.
- Hide this option for clients that do not support it, like the windows to add torrents.

## Capabilities

### New Capabilities

- `feed-download-rules`: how download rules are saved, edited and applied to feed items.

### Modified Capabilities

None.

## Impact

- Changed: `DownloadRulesTab.tsx`, `DownloadRuleForm.tsx`, `FilesystemBrowserTextbox.tsx`, `feedService.ts` and `feedUtil.ts`.
- No change to the API. Rules already saved with the base path option start to use it for new torrents.
