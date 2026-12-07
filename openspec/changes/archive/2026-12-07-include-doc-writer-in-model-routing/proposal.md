# Proposal

## Intent

Make `@doc-writer` selectable in the `/agent-models` TUI selector by adding it to every place that enumerates the toolkit's agent roles, and add a regression test so a future agent can never again be added without its model-routing entry.

## Why

The user cannot choose a model for `@doc-writer` from `/agent-models`. The `@doc-writer` agent was introduced (changes `docs-writer-agent` / `doc-writer-always-in-flow`) but the model-routing surfaces that enumerate agent roles were never updated, so the role is invisible to the selector and to the example templates:

- `opencode/plugins/agent-models/routing.mjs` → `BUNDLED_ROLES` lists 9 roles and omits `doc-writer`, so the selector never offers it. This is the direct cause. The user-global installed copy (`~/.config/opencode/plugins/agent-models/routing.mjs`), which OpenCode loads, has the same omission.
- `opencode.models.example.jsonc` maps 8 subagents and omits `doc-writer`, contradicting the `agent-model-routing` requirement that the template carry "explicit provider/model assignments for **all** bundled subagents" and its scenario "Recommended mapping covers every bundled agent".
- `opencode.routing.example.jsonc` and `opencode.clinepass.example.jsonc` map 8 subagents and omit `doc-writer`.
- `openspec/specs/agent-model-routing/spec.md` scenario says "all **eight** subagent IDs are mapped" while `opencode/agents/` now has ten definitions (nine subagents plus the primary architect).

Verified: `opencode/agents/` holds ten `.md` files; `BUNDLED_ROLES` holds nine entries; `grep doc-writer` finds it in none of the plugin or example files.

## What Changes

- `opencode/plugins/agent-models/routing.mjs` → add `{ id: "doc-writer", title: "@doc-writer" }` to `BUNDLED_ROLES`, placed with the other subagent roles.
- `opencode.models.example.jsonc` → map `doc-writer` to the same model as `test-engineer` (`opencode-go/mimo-v2.6-flash`), since the two run in parallel in the pipeline.
- `opencode.routing.example.jsonc` and `opencode.clinepass.example.jsonc` → add the `doc-writer` entry the same way, mirroring `test-engineer`'s model in each file.
- `tests/agent-model-plugin.test.mjs` → add a parity regression: every `opencode/agents/*.md` definition has a `BUNDLED_ROLES` entry, and every bundled subagent role appears in each example template's agent map. This is the guard against the recurring drift.
- `openspec/specs/agent-model-routing/spec.md` → MODIFIED requirement "Non-active per-agent model template": the "Recommended mapping covers every bundled agent" scenario changes from "eight" to "nine" subagent IDs and names `doc-writer` among the MiMo assignments.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-model-routing`: the "Non-active per-agent model template" requirement's mapping scenario is updated from eight to nine bundled subagents so it matches the agent definitions (adds `doc-writer`).

## Impact

- `opencode/plugins/agent-models/routing.mjs`, `opencode.models.example.jsonc`, `opencode.routing.example.jsonc`, `opencode.clinepass.example.jsonc`, `tests/agent-model-plugin.test.mjs`.
- `openspec/specs/agent-model-routing/spec.md` via the change delta.
- `docs/guides/agent-model-routing.md` and a `docs/changes/` entry (the selector's role list is user-visible).
- Taking effect in other projects requires reinstalling the user-global plugin (`scripts/install-agent-models.mjs --force`); this does not touch `~/.config/opencode/opencode.json`.
- No permission, runtime-orchestrator or agent-prompt change. No model is assigned to `doc-writer` in this project's own `.opencode/opencode.jsonc` (the user will choose it from the menu).
