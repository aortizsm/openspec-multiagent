# Proposal

## Intent

Reduce repeated project-authored instruction context loaded by the OpenCode `@architect`, while preserving its responsibilities, permissions, and quality gates.

## Why

The architect prompt and automatically loaded `AGENTS.md` repeat substantial workflow, review, documentation, and gate guidance. Removing only that duplication is a low-risk first step toward lowering architect input-token use; this change does not claim a specific reduction in total model spend.

## What Changes

- Keep `AGENTS.md` as the canonical source for shared workflow and quality policies.
- Shorten `opencode/agents/architect.md` by removing only rules and examples already present in `AGENTS.md`.
- Retain architect-specific responsibilities and constraints, including shell/edit boundaries, OpenSpec preflight, and read-only database review.
- Keep `.opencode/agents/architect.md` byte-identical to its source and preserve contract coverage for critical rules.
- Do not change command ownership, agent responsibilities, Codex guidance, or the quality pipeline.
- Require at least a 25% reduction in the architect prompt's byte size from its recorded baseline, without weakening existing requirements.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a behavior-preserving prompt refactor; the change opts out of spec deltas with `skip_specs: true`.

## Impact

- `opencode/agents/architect.md` and its installed mirror `.opencode/agents/architect.md`.
- Prompt contract and source/mirror consistency tests.
- No application source, project scripts, model assignments, user configuration, Codex files, or human-facing documentation.
- The pre-existing dirty worktree remains untouched and may prevent the archive diff-scope gate from passing.
