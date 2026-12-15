# Design

## status

Approved for implementation; quality and archive gates remain pending.

## executive_summary

Reduce the OpenCode architect prompt by removing policy text already supplied by the automatically loaded `AGENTS.md`. Preserve every unique architect responsibility and existing command, security, and workflow boundary; do not change runtime behavior or the quality pipeline.

## artifacts

- `proposal.md` — motivation and scope.
- `design.md` — this implementation approach.
- `tasks.md` — implementation, tests, and validation checklist.
- No spec delta: `.openspec.yaml` sets `skip_specs: true` because this is a behavior-preserving prompt refactor.

## Context

`opencode/agents/architect.md` is 33,654 bytes (502 lines) and `AGENTS.md` is 26,911 bytes (258 lines). Both are loaded into the architect's context and repeat substantial workflow and quality guidance. `AGENTS.md` is automatically loaded by OpenCode and remains the canonical source for shared policies.

The current checkout also contains pre-existing Codex-related changes. They are out of scope and MUST be preserved. The orchestrator computes its diff from `HEAD`, so those changes may affect review and prevent archive scope validation.

## Goals / Non-Goals

**Goals:**

- Reduce the byte size of `opencode/agents/architect.md` by at least 25% from the recorded baseline, without weakening any existing requirements.
- Keep only architect-specific responsibilities and concise references to shared policies already present in `AGENTS.md`.
- Keep `.opencode/agents/architect.md` byte-identical to its source.
- Preserve tests that protect the architect's critical boundaries and source/mirror consistency.

**Non-Goals:**

- Change command ownership, tool permissions, approval flow, quality gates, or archive authority.
- Change Codex prompts, agent definitions, or installation.
- Add agents, model routing, telemetry, or documentation.
- Claim or guarantee a fixed reduction in total model spend; the size target measures input-context reduction only.

## Decisions

### Keep shared policy canonical in AGENTS.md

Remove repeated workflow sequences, clean-code/security tables, documentation rules, and detailed review/correction/archive examples from the architect prompt when their complete requirements already exist in `AGENTS.md`.

Keep concise reminders that direct the architect to follow `AGENTS.md`. Retain unique architect-specific rules, including database review safety, the architect's writable-resource boundary, command delegation policy, OpenSpec preflight, and decision ownership.

**Alternative considered:** move the same shared detail into another always-loaded file. Rejected because it would preserve the duplicated context cost.

### Preserve the prompt mirror and behavioral contracts

Update the source prompt and installed mirror together. Keep or adapt the existing regression assertions to protect unique responsibilities and critical process boundaries; tests must not depend on removed duplicate prose or enforce a brittle exact wording.

**Alternative considered:** remove prompt contract coverage to simplify the diff. Rejected because compacting must not silently drop required behavior.

### Use byte size as a deterministic proxy

Compare the final source prompt against the recorded 33,654-byte baseline and require a reduction of at least 25%. This is a repeatable prompt-size proxy, not a token- or cost-level guarantee.

**Alternative considered:** promise a dollar reduction from the screenshot. Rejected because the screenshot aggregates usage by model and provides no controlled before/after attribution.

## Risks / Trade-offs

- [Over-compression removes a unique safety or workflow constraint] → Preserve unique architect-specific rules and run prompt contract and source/mirror tests.
- [Prompt size falls but actual spend does not] → Treat byte reduction as a proxy only; report the limitation and compare model usage after real workflows if requested.
- [Pre-existing dirty files appear in the change diff] → Record the starting baseline, do not edit or discard those files, and do not archive if the scope gate cannot distinguish them.

## Migration Plan

No user migration is required. The shorter source prompt is distributed through the existing agent installation path; the installed in-repository mirror remains byte-identical.

## Open Questions

None.

## risks

- Preserve all unique architect constraints while removing only duplicated guidance.
- Actual billable usage may not fall in proportion to prompt bytes.
- Pre-existing unrelated diffs may block archive validation.

## next_recommended

Implement the prompt reduction, sync the mirror, update focused contract tests, and run the existing project checks before review.
