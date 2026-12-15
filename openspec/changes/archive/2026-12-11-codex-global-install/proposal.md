# Proposal

## Intent

Install Codex capabilities once per machine so every project can use the OpenSpec multi-agent workflow from Codex, while preserving per-project host choice between OpenCode and Codex.

## Why

Users working in Codex must reinstall Codex agents and the workflow skill inside every project. Installing once in the user home avoids repetition and lets each project choose OpenCode or Codex at initialization, like OpenCode already does.

## What Changes

- Add `npx openspec-multiagent install --host opencode|codex|both` for one-time global installation in the user home.
- `--host opencode` installs agent definitions into `~/.config/opencode/agents/`.
- `--host codex` installs Codex custom agents into `~/.codex/agents/` and the workflow skill into `~/.agents/skills/openspec-multiagent/`.
- `--host both` installs both hosts globally.
- `--dry-run` reports actions without writing; `--force` overwrites existing files.
- Never writes to `CODEX_HOME` or user-global OpenCode configuration beyond agent files.
- `npx openspec-multiagent init` keeps asking per-project which host to use (OpenCode, Codex, or both) when `--host` is not passed.

## Capabilities

### New Capabilities

- `codex-global-install`: One-time per-machine installation of Codex agents and OpenSpec workflow skill; per-project host choice preserved.

### Modified Capabilities

- `setup-wizard`: Target-project initialization keeps its per-project host selection; global installation is a separate command that does not alter per-project behavior.

## Impact

New `scripts/install-global.mjs` (or extension of existing installer), CLI help updates, focused tests, OpenSpec capability specs, and user documentation. OpenCode setup remains unchanged. Codex setup is additive and does not delete per-project or other-host files.