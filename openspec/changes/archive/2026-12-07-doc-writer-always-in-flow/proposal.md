# Proposal

## Intent

Make `@doc-writer` part of every change that alters behavior or usage — invoked by `@architect`, in parallel with `@test-engineer` when tests run, and never disabled by a pipeline profile — and give it the exact guides it must update, with a declared coverage that the orchestrator can reject.

## Why

Two concrete holes remain after `docs-writer-agent`. The `lite` profile does not invoke `@doc-writer` at all, while `project-documentation` forbids archiving a behavior change without an updated guide: either the gate is violated or `lite` becomes illegal. And an adjustment without a spec delta (a flag, a default, a message) reaches `@doc-writer` with no capability identity and only the *names* of the existing guides, so the guide silently stays stale while the verdict still says `PASS`. Measured today: the bundle for a change carries spec scenarios, design decisions, the guide file list and the standard — no "these are the guides to update", no guide content, no coverage.

## What Changes

- `@doc-writer` is part of the flow in every profile. `lite` keeps skipping `@test-engineer` and `@security-reviewer`, and still runs `@doc-writer` before the reviews; `standard`/`strict` keep `[test-engineer ∥ doc-writer]`. The architect invokes it for every change that alters behavior or usage, and records the decision when a change has no observable effect.
- The `doc-writer` context bundle gains an explicit `touched capabilities` list derived from the change's delta specs, the **content** of each matching existing guide (inside the 60 KB budget), and an update-in-place instruction.
- The agent prompt states the rule: if `docs/guides/<capability>.md` exists, update it in place and keep its sections; if not, create it with the five-part standard; never rename; prune sections that describe removed behavior. Root `README.md` stays `@developer`'s surface and is documented as such.
- The agent verdict gains a `coverage` list (`capability`, `guide`, `action: updated|created|not-applicable`, `reason`). The orchestrator fails `@doc-writer` when a touched capability has no coverage entry, so a partial update cannot pass as `PASS`.
- Spec changes: `documentation-writer` replaces "Documentation runs in parallel with tests" with a requirement that documentation is part of every behavior change, and adds "receives the guides to update" plus "declares documentation coverage"; `multiagent-workflow` replaces "Profile-specific DAG composition" with a composition that includes `doc-writer` in `lite`; `parallel-reviews` extends its ordering requirement so reviews wait for documentation even when tests do not run.
- `AGENTS.md`, `README.md`, `opencode/agents/architect.md` (both copies) and `docs/guides/agent-workflow.md` document the always-on rule.

## Capabilities

### New Capabilities

None. This change refines behavior already owned by existing capabilities.

### Modified Capabilities

- `documentation-writer`: `@doc-writer` runs in every profile, receives the guides to update, and declares coverage; the profile can no longer disable documentation.
- `multiagent-workflow`: the per-profile DAG composition includes `doc-writer` in `lite`, `standard` and `strict`.
- `parallel-reviews`: reviews wait for documentation as well as tests; with no tests in `lite`, documentation alone gates the review phase.

## Impact

- `scripts/orchestrate.mjs` (lite DAG, `doc-writer` coverage check on the verdict), `scripts/lib.mjs` (`touchedCapabilities`, bundle content, guide content inside the budget), `opencode/agents/doc-writer.md` (+ installed copy), `opencode/agents/architect.md` (+ installed copy), `AGENTS.md`, `README.md`, `docs/README.md`, `docs/guides/agent-workflow.md`, `docs/guides/multiagent-workflow.md`, `docs/changes/`, `docs/CHANGELOG.md`.
- Tests: `tests/pipeline-profiles.test.mjs` (lite includes doc-writer), `tests/context-bundles.test.mjs` (touched capabilities, guide content, budget), `tests/orchestrator-gates.test.mjs` (missing coverage fails the gate), `tests/run.mjs` (prompt contract, update-in-place rule).
- No permission changes to existing agents; no new agent; no new npm script.

**BREAKING**: `lite` runs one more agent and can no longer archive a behavior change without documentation — the intended correction. Projects pick it up on the next agent reinstall.
