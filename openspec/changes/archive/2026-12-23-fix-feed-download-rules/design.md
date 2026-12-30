# Design

## Context

There is no request to modify a rule: the client adds the new version and removes the old one.

## Goals / Non-Goals

**Goals:**

- Never lose a rule because its new version is refused.
- Apply the option that the user sees in the form.

**Non-Goals:**

- Adding a request to modify a rule.

## Decisions

### Add the new version, then remove the old one

For a short time both versions exist. Items that were already added are skipped, so this does not add them again.

### Remove empty tags in the form

The windows to add torrents already do this. The server keeps refusing empty tags.

## Risks / Trade-offs

- If the old version cannot be removed, both versions stay in the list, and the user can remove one.
