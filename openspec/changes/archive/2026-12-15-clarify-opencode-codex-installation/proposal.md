# Proposal

## Intent

Make installation instructions for OpenCode and Codex unambiguous by showing, side by side, how to prepare the toolkit, initialize one project, and install agents globally.

## Why

The guides describe `setup`, project `init`, and global `install` in separate places, which can make users confuse their scopes and destinations. A single clear installation section will show the exact command and resulting files for each host and correct the stale Codex agent count.

## What Changes

- Add a prominent OpenCode/Codex installation decision section to `docs/guides/setup-wizard.md`.
- Distinguish `npm run setup` (toolkit prerequisites), `npx openspec-multiagent init --host <host>` (one project), and `npx openspec-multiagent install --host <host>` (user-global agent installation).
- Show exact OpenCode and Codex destination paths, the effect of `--dry-run` and `--force`, and which configuration is not modified.
- Link to the detailed Codex project/global guides and correct stale references to six Codex agents.
- Add a Spanish change entry and changelog line; do not change installer behavior or configuration.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a documentation-only clarification with no spec-level behavior change; `.openspec.yaml` sets `skip_specs: true`.

## Impact

- `docs/guides/setup-wizard.md`, related OpenCode/Codex installation guides, `docs/CHANGELOG.md`, and a new `docs/changes/` entry.
- No application source, scripts, model assignments, permissions, OpenSpec requirements, or installation behavior.
