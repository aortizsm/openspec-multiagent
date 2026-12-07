# Design

## status

Design ready for user approval.

## executive_summary

Make `@architect` ask the user whether to run in automatic or assisted execution mode at the start of every new change, as the `multiagent-workflow` spec already requires but the installed agent prompt does not implement. The architect will present a single OpenCode `question` menu with selectable options (automatic / assisted, plus free-form answer) before any discovery or proposal, and will honor a pre-selected mode without re-asking. The spec scenario is made more explicit, and both copies of the architect prompt are kept byte-identical.

## artifacts

- `proposal.md` — intent, motivation, scope, capability delta and impact.
- `specs/multiagent-workflow/spec.md` — delta modifying the "Two-stage discovery before proposal" requirement to make the execution-mode question explicit.
- `design.md` — decisions, boundary, risks and migration.
- `tasks.md` — implementation and validation checklist with owners.

## Context

The `multiagent-workflow` spec already requires the architect to ask whether to use automatic or assisted execution at the start of each new change (scenario "Execution mode is unspecified"). The installed `opencode/agents/architect.md` never asks this question; it proceeds straight into discovery and proposal as if automatic mode were always selected. This means the user never gets the choice the spec promises, and assisted mode (waiting for user clarification at agent handoffs with material doubt) is effectively unavailable.

## Goals / Non-Goals

**Goals:**

- The architect asks, through a single OpenCode `question` menu call, whether to use automatic or assisted execution before any discovery or proposal.
- The menu offers selectable options (automatic / assisted) plus a free-form answer.
- If the user's request already names a mode, the architect honors it without re-asking.
- The source prompt and its local mirror stay byte-identical.
- The spec scenario is made more explicit about the menu options.

**Non-Goals:**

- Change tool-layer permissions or model routing.
- Let the architect skip the proposal/design or design-approval steps.
- Add intermediate approvals beyond the existing design approval.

## Decisions

1. **The defect is in the architect prompt, not the spec.** The spec already requires the question; the prompt never implements it. Fixing the prompt is the smallest correct change.
2. **The question is asked once, before discovery/proposal.** This matches the spec scenario "Execution mode is unspecified" and does not add intermediate approvals beyond the existing design approval.
3. **The menu offers automatic / assisted + free-form.** This matches the existing project convention (question tool with selectable options, free-form always available).
4. **Both prompt copies are covered.** `opencode/agents/architect.md` is the source; `.opencode/agents/architect.md` is the mirror; tests assert both.

## risks

- [The architect could still skip the question if the prompt is not edited correctly] → The contract test asserts the question is present in both copies.
- [The two prompt copies could drift] → The change edits both; the existing byte-identity test covers both.
- [Asking the mode adds a round-trip before every change] → It is one question at the start of each change, as the spec requires; it does not add intermediate approvals during the loop.

## Migration Plan

No data or runtime migration. The corrected prompt takes effect in this repository immediately (OpenCode reads the project-local definition). Other projects pick it up when the user-level agents are reinstalled with `scripts/install-agents.mjs --force` (or `npm run reinstall`); until then their architects keep the old text.

## next_recommended

Obtain user approval, then edit both architect prompts with their mirrors, update the spec delta as written, update `AGENTS.md`, `README.md` and the guide if needed, add the `tests/run.mjs` contract updates, and run `npm test`, `npm run check` and `openspec validate architect-asks-execution-mode --strict`.
