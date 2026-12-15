# Tasks

## 1. Verify installation facts

- [x] 1.1 Verify the exact `setup`, project `init`, and global `install` commands and destinations against the current scripts/help; report factual source paths to @doc-writer without editing source, scripts, or docs.

## 2. Write the installation documentation

- [x] 2.1 Add a prominent comparison section to `docs/guides/setup-wizard.md` that distinguishes toolkit setup, per-project initialization, and global agent installation; verify commands, destinations, host behavior, and non-effects against task 1.1 evidence.
- [x] 2.2 Clarify OpenCode and Codex project/global paths, `--dry-run`/`--force`, and the separate Codex VS Code extension requirement; update related Codex links and stale “six agents” references to “seven”; verify with `codex/agents/*.toml`.
- [x] 2.3 Add a Spanish `docs/changes/` entry and `docs/CHANGELOG.md` link for this documentation clarification; verify the entry has all six required sections and no unsupported claims.

## 3. Validate the documentation change

- [x] 3.1 Run `npm test` and applicable documentation checks after the doc-writer edits; report exact outcomes and make no application or installer behavior changes. Verified by `@developer`: `npm test` all 10 suites passed, 0 failures.
- [x] 3.2 Run `openspec validate clarify-opencode-codex-installation --strict` and verify the diff contains only the approved documentation and OpenSpec artifacts. `openspec validate clarify-opencode-codex-installation --strict` passed; docs-only diff remains in the approved scope.

## Documentation decision

This change clarifies existing installation behavior and changes no code, configuration, or usage contract; no spec delta is appropriate (`skip_specs: true`).
Historical `docs/changes/` and `CHANGELOG.md` entries keep the agent count accurate for their release date; update only current installation guides to the current count of seven.

## Review Findings

Correction round: 1/3. TE-002 is an acceptance-linked WARNING and is resolved; TE-001 and TE-003 are non-blocking and resolved.

| ID | Source | Severity | Acceptance link | Location | Requested correction | Status | Closure evidence |
|---|---|---|---|---|---|---|---|
| TE-001 | @test-engineer | SUGGESTION | No — documentation-only clarification has no deterministic behavior to test | Docs tests | Do not add low-value documentation text tests | resolved | Existing docs validation and Codex setup behavior tests cover structural/observable behavior; this change changes no code or configuration. |
| TE-002 | @test-engineer | WARNING | Yes — current installation guide must state the current agent count | `docs/guides/codex-vscode-support.md:55,144`; `docs/guides/codex-global-install.md:129` | Update all three current-guide references from six to seven agents; preserve historical release counts in `docs/changes/` and `CHANGELOG.md` | resolved | @doc-writer updated the direct-install heading and both Mermaid labels to seven; verified `codex/agents/` contains exactly seven `.toml` files. Historical release entries remain unchanged as intended. |
| TE-003 | @test-engineer | SUGGESTION | No — existing tests already cover the installer behavior described | `tests/codex-support.test.mjs` | Reuse existing installer behavior tests; do not duplicate them | resolved | Existing suite covers 7 agents, dry-run, invalid host, `--force`, host separation, global install scope, and Codex extension notice. |

## Workflow follow-up

- Archive after documentation review, independent verification, and strict OpenSpec validation pass.
