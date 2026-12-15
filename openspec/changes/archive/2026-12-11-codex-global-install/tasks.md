# Tasks

## 1. Global install command

- [x] 1.1 Create `scripts/install-global.mjs` that installs Codex agents into `~/.codex/agents/` and skill into `~/.agents/skills/openspec-multiagent/`, with `--host opencode|codex|both`, `--dry-run`, `--force`, existing-file preservation, and no `CODEX_HOME` writes.
- [x] 1.2 Update CLI help and `package.json` if needed so `npx openspec-multiagent install --host <host>` works.
- [x] 1.3 Verify invalid `--host` fails before writes and non-interactive behavior is safe.

## 2. Tests and documentation

- [x] 2.1 Add focused tests for global install behavior, dry-run, host validation, existing-file preservation, and OpenCode/Codex target paths.
- [ ] 2.2 Have `@doc-writer` document global install command and update any capability index; verify accuracy.

## 3. Verification

- [ ] 3.1 Run `openspec validate codex-global-install --strict` and focused/full project tests; record that live Codex VS Code interaction is unavailable unless an IDE session is provided.

## Review Findings

Correction round: 0/3

| ID | Source agent(s) | Severity | Acceptance criterion/scenario | File/location | Requested correction | Status | Closure evidence or rationale |
|---|---|---|---|---|---|---|---|

## Workflow follow-up

- Archive only after all required quality agents and the independent verifier pass, all blocking findings are closed, and strict OpenSpec validation succeeds.