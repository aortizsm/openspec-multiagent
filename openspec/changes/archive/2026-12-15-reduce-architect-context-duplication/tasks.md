# Tasks

## 1. Compact the OpenCode architect prompt

- [x] 1.1 Compare `opencode/agents/architect.md` with canonical `AGENTS.md`; remove only duplicated workflow, quality, documentation, and review guidance, preserving all unique architect duties and constraints. Verify the source is at most 75% of its recorded 33,654-byte baseline.
- [x] 1.2 Synchronize `.opencode/agents/architect.md` byte-for-byte with the shortened source and verify the existing source/mirror consistency check passes.

## 2. Preserve contract coverage

- [x] 2.1 Update prompt contract tests to assert critical architect boundaries and process requirements remain discoverable without requiring duplicate prose; verify the focused contract tests pass.
- [x] 2.2 Run `npm test` and report its exact outcome; make no unrelated changes to pre-existing local files.

## 3. Validate scope and close

- [x] 3.1 Verify the architect prompt meets the 25% byte-size reduction target, source and mirror match, and the new diff is limited to the approved prompt/test/OpenSpec scope relative to the recorded pre-existing baseline.
- [x] 3.2 Run `openspec validate reduce-architect-context-duplication --strict` and report whether the existing dirty-worktree baseline prevents the archive scope gate.

## Documentation decision

This prompt-only refactor preserves observable workflow behavior; no human-facing documentation entry is required.

## Pre-existing worktree baseline

The following local work predates this change and MUST NOT be edited, reverted, staged, or treated as implementation of this change:

- Modified: `.opencode/opencode.jsonc`, `docs/CHANGELOG.md`, `docs/README.md`, `docs/changes/2026-12-07-architect-asks-execution-mode.md`, `docs/guides/multiagent-workflow.md`, `docs/guides/setup-wizard.md`, `docs/reference/commands.md`, `openspec/specs/multiagent-workflow/spec.md`, `openspec/specs/setup-wizard/spec.md`, `package.json`, `scripts/init.mjs`, `scripts/install-notify.mjs`.
- Untracked: `.agents/`, `.codex/`, `codex/`, `docs/changes/2026-12-10-codex-vscode-support.md`, `docs/changes/2026-12-11-codex-global-install.md`, `docs/guides/codex-global-install.md`, `docs/guides/codex-vscode-support.md`, `openspec/changes/archive/2026-12-10-codex-vscode-support/`, `openspec/changes/archive/2026-12-11-codex-global-install/`, `openspec/specs/codex-global-install/`, `openspec/specs/codex-vscode-support/`, `scripts/install-codex.mjs`, `scripts/install-global.mjs`, `tests/codex-support.test.mjs`.

## Review Findings

Correction round: 1/3. CR-001 is acceptance-linked and resolved. TE-001, TE-CR-001-01, and TE-EXEC-01 are non-blocking and resolved with execution/inspection evidence.

| ID | Source | Severity | Acceptance link | Location | Requested action | Status | Closure evidence |
|---|---|---|---|---|---|---|---|
| TE-001 | @test-engineer | SUGGESTION | Byte-size target test (task 2.1) | `tests/run.mjs:928` | Run `node tests/run.mjs` to validate the added regression test | resolved | @developer executed exactly `node tests/run.mjs`; raw output reports `Results: 157 passed, 0 failed, 0 skipped`. |
| CR-001 | @code-reviewer | WARNING | Yes — preserve unique delegation guidance while removing only duplicated text | `opencode/agents/architect.md` D) and `.opencode/agents/architect.md` | Restore a concise delegation checklist and per-agent handoff guidance for @developer, @test-engineer, and @ux-designer, or add equivalent canonical content to `AGENTS.md`; remove the inaccurate reference to a nonexistent AGENTS delegation section | resolved | Section D rewritten in both prompt copies (byte-identical mirror): compact delegation checklist with change name/summary/tech stack/existing patterns/constraints/scope/artifacts/acceptance fields, concise handoffs for @developer, @test-engineer and @ux-designer, general rules to read artifacts, cite paths, include constraints and acceptance criteria, and never delegate with only a change name; the inaccurate AGENTS.md delegation reference removed. `AGENTS.md` untouched. Size 22,832 bytes <= 25,240 (<= 75% of the 33,654-byte baseline). `node tests/run.mjs`: 159 passed, 0 failed, 0 skipped (2 new CR-001 regression tests). `npm test`: exit 0. |
| TE-CR-001-01 | @test-engineer | SUGGESTION | Delegation checklist/handoff coverage (tasks 2.1 and 3.1) | `tests/run.mjs:1325` | Confirm restored checklist fields and handoffs are covered | resolved | `@test-engineer` confirmed both prompt copies contain all 8 checklist fields, three role handoffs, anti-short-delegation rule, and no stale AGENTS pointer; tests at lines 1325 and 1329 exercise both copies. |
| TE-EXEC-01 | @test-engineer, @code-reviewer | SUGGESTION | Test execution evidence (task 2.2) | `tests/run.mjs:1` | Execute `node tests/run.mjs` and `npm test` to confirm the added regression tests and full suite | resolved | @developer ran `node tests/run.mjs` (159 passed, 0 failed) and later ran exactly `npm test` (367 passed, 0 failed); @verifier's own node/npm invocations were blocked by its shell sandbox, reported as a justified environmental UNVERIFIABLE. |

## Workflow follow-up

- Archive only after all required quality and verification gates pass and the diff-scope gate can distinguish this change from the pre-existing baseline.
