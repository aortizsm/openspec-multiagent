# openspec-multiagent Codex skill

Project-scoped Codex skill that lets the Codex VS Code chat drive the full OpenSpec multi-agent lifecycle.

## What it does

Instructs the primary Codex chat to act as the architect: run discovery, request one explicit natural-language design approval, delegate implementation to the developer agent, run the quality phases (standard/strict or lite), handle correction bundles, and gate the archive.

## Installed location

Project-local: `.agents/skills/openspec-multiagent/`. Copied from `codex/skills/openspec-multiagent/` by the Codex asset installer (`scripts/install-codex.mjs`).

## Specialist agents

Delegates specialist phases to the project Codex agents under `.codex/agents/`:
- `developer` — implementation
- `test-engineer` — tests (standard/strict only)
- `doc-writer` — documentation
- `code-reviewer` — read-only code review
- `security-reviewer` — read-only security review
- `verifier` — read-only independent verification

## Important limitations

- Codex subagents inherit the parent chat's permission mode. Read-only reviewer instructions are instruction-based; they are NOT an independent technical sandbox.
- The Codex VS Code extension must be installed and signed in separately.
- OpenCode-only plugins and MCP installers are not installed for the Codex host.
