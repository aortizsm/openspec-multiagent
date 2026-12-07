# Proposal

## Intent

Make `@architect` ask the user whether to use automatic or assisted execution at the start of every new change, as the `multiagent-workflow` spec already requires but the installed agent prompt does not implement.

## Why

The `multiagent-workflow` spec (`Requirement: Two-stage discovery before proposal`, scenario "Execution mode is unspecified") states that at the start of each new change the architect MUST ask whether to use automatic or assisted execution. The installed `opencode/agents/architect.md` never asks this question: it proceeds straight into discovery and proposal as if automatic mode were always selected. This means the user never gets the choice the spec promises, and assisted mode (waiting for user clarification at agent handoffs with material doubt) is effectively unavailable.

## What Changes

- Add a question at the start of every new change in `opencode/agents/architect.md`: before any discovery or proposal, ask via the OpenCode `question` tool whether to run in **automatic** or **assisted** execution mode, with a free-form answer always available.
- Keep the existing behavior when the user's request already names a mode (honor it without re-asking).
- Mirror the source prompt to `.opencode/agents/architect.md` (byte-identical, as required by the existing contract).
- Update `AGENTS.md`, `README.md`, `docs/guides/multiagent-workflow.md` if they describe the architect's start-of-change behavior.
- Update `tests/run.mjs` prompt-contract regressions for both architect copies.
- Modify the `multiagent-workflow` spec scenario "Execution mode is unspecified" to be more explicit about the menu options (automatic / assisted / free-form).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `multiagent-workflow`: the start-of-change execution-mode question is made explicit in the spec scenario and implemented in the architect prompt.

## Impact

- `opencode/agents/architect.md` and its mirror `.opencode/agents/architect.md` (must stay byte-identical).
- `openspec/specs/multiagent-workflow/spec.md` via the change delta.
- `AGENTS.md`, `README.md`, `docs/guides/multiagent-workflow.md` if they describe the start-of-change behavior.
- `tests/run.mjs` — prompt-contract regressions for both architect copies.
- No permission, runtime, or model-routing change.
