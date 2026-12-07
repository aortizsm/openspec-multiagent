# Design

## status

Design ready for user approval.

## executive_summary

Add `@doc-writer` to every surface that enumerates the toolkit's agent roles so `/agent-models` can assign it a model: the plugin's `BUNDLED_ROLES`, the three example configurations, and the `agent-model-routing` spec scenario that counts them. A parity regression test ties `BUNDLED_ROLES` and the example templates back to `opencode/agents/*.md`, so the next agent added cannot silently miss its model-routing entry. No permission, orchestrator or agent-prompt change.

## artifacts

- `proposal.md` — intent, drift evidence, scope and impact.
- `specs/agent-model-routing/spec.md` — delta modifying the "Non-active per-agent model template" requirement (eight → nine subagents).
- `design.md` — decisions, verification strategy and risks.
- `tasks.md` — implementation and validation checklist with owners.

## Context

`@doc-writer` was added as an agent definition (`opencode/agents/doc-writer.md`) by the `docs-writer-agent` / `doc-writer-always-in-flow` work, but the model-routing surfaces that enumerate agent roles were not updated. So the role is missing from:

- `opencode/plugins/agent-models/routing.mjs` `BUNDLED_ROLES` (9 of 10 agents) — the selector iterates this list, so `@doc-writer` is never offered (the user's reported symptom). The user-global copy that OpenCode loads has the same list.
- `opencode.models.example.jsonc` (8 subagents) — the spec's template, which MUST map "all bundled subagents".
- `opencode.routing.example.jsonc` and `opencode.clinepass.example.jsonc` (8 subagents).
- The spec scenario "Recommended mapping covers every bundled agent" ("all eight subagent IDs").

The defect class is drift: a new agent definition without its model-routing entries. A regression test that derives the expected role set from `opencode/agents/*.md` closes it durably.

## Goals / Non-Goals

**Goals:**

- `/agent-models` offers `@doc-writer` and stores its assignment like any other role.
- Every example template maps every bundled subagent, matching the spec.
- A test fails if an agent definition lacks a `BUNDLED_ROLES` entry or a bundled role is missing from an example template.

**Non-Goals:**

- Assign a default model to `doc-writer` in this project's own `.opencode/opencode.jsonc` (the user will pick it from the selector).
- Change how models are stored, resolved or validated; change permissions; change agent prompts; change the orchestrator.
- Rework the selector UI.

## Decisions

1. **Source of truth for the expected roles is `opencode/agents/*.md`.** The parity test derives the role set from the agent definitions on disk and compares it to `BUNDLED_ROLES` and to each example template's agent map. This is what makes the guard catch the actual defect class, instead of a second hand-maintained list.

2. **`doc-writer` mirrors `test-engineer`'s model in each example.** The two run concurrently in the same pipeline stage, so giving them the same model is the least surprising default and keeps each example internally consistent.

3. **Fix all three examples, not just the spec-named template.** The spec only names `opencode.models.example.jsonc`, but the other two examples describe the same role set and had the same drift; leaving them wrong would keep a second, silently inconsistent list.

4. **Update the spec scenario rather than add a new requirement.** The scenario already asserts the template covers every bundled agent; the only thing wrong is its stale count and list. A MODIFIED requirement keeps the spec honest with the smallest change.

5. **The selector list, not the model binding, is the bug.** Package configuration, project config writing and model resolution (`project-config.mjs`, `model-reference.mjs`) already iterate the role list generically; adding the role id is sufficient and no special-casing is needed.

## risks

- [Adding a role could break selector tests that assume nine roles] → the tests compare against `BUNDLED_ROLES.length` and derive options from it, so they follow the list; the full suite must stay green.
- [The examples are JSONC with comments and could break if edited carelessly] → the developer validates the files parse (the plugin test reads them) and keeps the existing formatting.
- [The user-global plugin keeps the old list after the source fix] → the change documents and performs the reinstall (`scripts/install-agent-models.mjs --force`), which writes under `~/.config/opencode/plugins/` and never touches `~/.config/opencode/opencode.json`.
- [A parity test could be brittle if it hardcodes the role names] → it derives them from `opencode/agents/*.md`, so it asserts the invariant, not a snapshot.

## Migration Plan

No data migration. The source fix takes effect in this repository immediately (a project-local plugin would be read if present; here the selector is the user-global plugin). Other projects and this machine pick it up when the user-global plugin is reinstalled with `scripts/install-agent-models.mjs --force`. The user then opens `/agent-models` and assigns `@doc-writer` a model, which is stored in the active project's config.

## next_recommended

Obtain approval, then have `@developer` add the role to `BUNDLED_ROLES`, add `doc-writer` to the three example templates and the parity test, run `npm test` and `npm run check`, then run the standard quality phase, verify, archive, and reinstall the user-global plugin.
