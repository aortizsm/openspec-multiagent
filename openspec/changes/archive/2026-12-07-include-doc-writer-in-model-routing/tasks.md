# Tasks — include-doc-writer-in-model-routing

Profile: `standard` (`x-pipeline: standard`). Correction allowance: 3.

## 1. Spec delta [@architect]

- [x] 1.1 `specs/agent-model-routing/spec.md` MODIFIED requirement "Non-active per-agent model template": scenario "Recommended mapping covers every bundled agent" now says "all nine subagent IDs" and names `doc-writer` among the MiMo assignments.

## 2. Plugin role list [@developer]

- [x] 2.1 In `opencode/plugins/agent-models/routing.mjs`, add `{ id: "doc-writer", title: "@doc-writer" }` to `BUNDLED_ROLES` (with the other subagent roles, before the reviewer entries or after `verifier` — keep the existing grouping sensible). Do not change anything else in the plugin.

## 3. Example templates [@developer]

- [x] 3.1 `opencode.models.example.jsonc`: add a `doc-writer` entry to the `agents` map with the same model as `test-engineer` (`opencode-go/mimo-v2.6-flash`), matching the file's formatting.
- [x] 3.2 `opencode.routing.example.jsonc`: add the `doc-writer` entry mirroring `test-engineer`'s model, matching the file's structure.
- [x] 3.3 `opencode.clinepass.example.jsonc`: add the `doc-writer` entry mirroring `test-engineer`'s model, matching the file's formatting.

## 4. Parity regression [@developer]

- [x] 4.1 In `tests/agent-model-plugin.test.mjs`, add one regression test that derives the expected role set from `opencode/agents/*.md` and asserts:
  - every agent definition basename has a matching `BUNDLED_ROLES` entry (the bug: an agent without a selector role);
  - every `BUNDLED_ROLES` non-primary role id appears in each example template's agent map (`opencode.models.example.jsonc`, `opencode.routing.example.jsonc`, `opencode.clinepass.example.jsonc`), parsing the JSONC with the project's `readJsonc`.
  Use bounded, descriptive helpers; keep functions ≤ 30 lines. Do not hardcode the role names in the assertion — derive them.

## 5. Validation [@developer]

- [x] 5.1 Run `npm test` and `npm run check`; both green. Explicitly confirm the new parity test fails if `doc-writer` is removed from `BUNDLED_ROLES` (demonstrate once, then restore), and report the raw output — this is what proves the guard works.
  - Evidence: `npm test` exit 0 (agent-model-plugin 50 passed); guard demonstrated (`✗ … doc-writer is missing from BUNDLED_ROLES`), restored, green again; `npm run check` READY.

## 6. Documentation [@doc-writer]

- [x] 6.1 `docs/changes/2026-12-07-include-doc-writer-in-model-routing.md` with the six sections; leave `## Evidencia` as `Pendiente de verificación independiente.`.
- [x] 6.2 Add one line to `docs/CHANGELOG.md`.
- [x] 6.3 Update `docs/guides/agent-model-routing.md` so the role list it documents includes `@doc-writer` and its selector assignment flow.

## 7. Independent verification [@verifier]

- [x] 7.1 Run `npm test`, `npm run check`, and `openspec validate include-doc-writer-in-model-routing --strict`; report per-scenario results for the modified `agent-model-routing` scenario and the parity regression.
  - Evidence: 5 PASS, 0 FAIL, 0 UNVERIFIABLE; `npm test` 308 passed; `npm run check` READY; strict validate exit 0.

## 8. Validation gate and rollout [@architect]

- [x] 8.1 `openspec validate include-doc-writer-in-model-routing --strict` passes.
- [x] 8.2 `git diff` stays within scope (plugin, three examples, tests, docs, change dir).
- [x] 8.3 Reinstall the user-global plugin (`node scripts/install-agent-models.mjs --force --dry-run` first, then `--force`) and verify the installed `~/.config/opencode/plugins/agent-models/routing.mjs` lists `doc-writer`. Never touch `~/.config/opencode/opencode.json`.
  - Evidence: installed 8 files to `~/.config/opencode/plugins/agent-models`, byte-identical to the source; `routing.mjs:28` lists `{ id: "doc-writer", title: "@doc-writer" }`. `~/.config/opencode/opencode.json` untouched.

## Review Findings

Correction round: 0 / 3 (acceptance-blocking findings only consume a round).

| ID | Source | Severity | Linked criterion/scenario | File/location | Requested correction | Status | Evidence |
|----|--------|----------|---------------------------|---------------|----------------------|--------|----------|
| — | @code-reviewer | — | — | — | No findings. APPROVED (modified scenario met, clean code, bidirectional parity test, docs accurate, scope respected). | n/a | `npm test` green incl. agent-model-plugin 50/50; verdict `code-reviewer-verdict.json`. |
| — | @security-reviewer | — | — | — | No findings. PASS (no secrets; no capability widening; config parsing unchanged). | n/a | 12 criteria evaluated; verdict `security-reviewer-verdict.json`. |
| — | @verifier | — | — | — | 5 PASS, 0 FAIL, 0 UNVERIFIABLE. | n/a | `npm test` 308 passed; `npm run check` READY; strict validate exit 0. Canonical spec still "eight" pre-archive (applied at archive). |
