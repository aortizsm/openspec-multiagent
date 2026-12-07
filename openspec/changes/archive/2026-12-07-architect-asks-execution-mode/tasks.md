# Tasks — architect-asks-execution-mode

Profile: `standard` (`x-pipeline: standard`). Correction allowance: 3.

## 1. Architect prompt: execution-mode question at start of every change [@architect]

- [ ] 1.1 In `opencode/agents/architect.md`, add a paragraph before the discovery/proposal section stating that at the start of every new change the architect asks, through a single OpenCode `question` menu call, whether to use automatic or assisted execution, with selectable options (automatic / assisted) plus a free-form answer always available; the architect does not proceed to discovery or proposal until the user answers. If the user's request already names a mode, the architect honors it without re-asking.
- [ ] 1.2 Copy `opencode/agents/architect.md` byte-identically to `.opencode/agents/architect.md` (the existing byte-identity contract covers both).

Reference wording for 1.1 (adjust only if a validation gate requires it):

> At the start of every new change, before any discovery or proposal, ask the user through a single OpenCode `question` menu call whether to run in **automatic** or **assisted** execution mode, with selectable options and a free-form answer always available. If the user's request already selects a mode, honor it without re-asking. Do not proceed to discovery or proposal until the user answers.

## 2. Spec delta [@architect]

- [x] 2.1 `specs/multiagent-workflow/spec.md` MODIFIED requirement "Two-stage discovery before proposal" written with the full replacement block and scenarios (execution mode unspecified → question via question menu; mode already specified → honor without re-asking; ambiguity pass; scope and context pass; details already clear; material questions through menu; menu does not limit answer; execution mode is not design approval).

## 3. Tests [@developer]

- [ ] 3.1 Update `tests/run.mjs` prompt-contract block: assert the execution-mode question in both architect copies (asks automatic/assisted via question menu before discovery/proposal; honors pre-specified mode without re-asking); keep existing assertions.
- [ ] 3.2 Run `npm test` and `npm run check`; both green.

## 4. Guidance [@architect]

- [ ] 4.1 `AGENTS.md`: record the execution-mode question at start of every change (automatic/assisted via question menu; honor pre-specified mode without re-asking).
- [ ] 4.2 `README.md`: update if it describes the architect's start-of-change behavior.
- [ ] 4.3 `docs/guides/multiagent-workflow.md`: update if it describes the start-of-change execution mode.

## 5. Documentation [@doc-writer]

- [ ] 5.1 `docs/changes/2026-12-07-architect-asks-execution-mode.md` with the six sections, derived from proposal/design/tasks, the diff and the verifier report.
- [ ] 5.2 Add one line to `docs/CHANGELOG.md`.
- [ ] 5.3 Update `docs/guides/multiagent-workflow.md` if needed.

## 6. Validation gate [@architect]

- [ ] 6.1 `openspec validate architect-asks-execution-mode --strict` passes.
- [ ] 6.2 `git diff` stays within the change scope (prompts + mirrors, AGENTS.md, README.md, docs/, tests/run.mjs, openspec change dir).
- [ ] 6.3 `.opencode/agents/architect.md` byte-identical to its source.

## Review Findings

Correction round: 0 / 3 (acceptance-blocking findings only consume a round).

| ID | Source | Severity | Linked criterion/scenario | File/location | Requested correction | Status | Evidence |
|----|--------|----------|---------------------------|---------------|----------------------|--------|----------|
