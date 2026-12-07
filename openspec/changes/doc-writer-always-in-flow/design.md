# Design

## status

Planning complete — artifacts ready; awaiting the single design approval before delegation.

## executive_summary

Make documentation a mandatory, architect-invoked phase in every profile (including `lite`), resolve the exact guides a change touches into the `doc-writer` bundle with their current content, require the agent to update in place or create under the five-part standard, and make its verdict declare coverage that the orchestrator rejects when a touched capability is missing.

## artifacts

- `openspec/changes/doc-writer-always-in-flow/proposal.md` (created)
- `openspec/changes/doc-writer-always-in-flow/specs/documentation-writer/spec.md` (created — 3 ADDED, 1 REMOVED with migration)
- `openspec/changes/doc-writer-always-in-flow/specs/multiagent-workflow/spec.md` (created — 1 ADDED, 1 REMOVED with migration)
- `openspec/changes/doc-writer-always-in-flow/specs/parallel-reviews/spec.md` (created — 1 MODIFIED + 1 new scenario)
- `openspec/changes/doc-writer-always-in-flow/design.md` (this file)
- `openspec/changes/doc-writer-always-in-flow/tasks.md`
- Implementation targets: `scripts/lib.mjs`, `scripts/orchestrate.mjs`, `opencode/agents/doc-writer.md` (+ installed copy), `opencode/agents/architect.md` (+ installed copy), `AGENTS.md`, `README.md`, `docs/README.md`, `docs/guides/agent-workflow.md`, `docs/guides/multiagent-workflow.md`, `tests/pipeline-profiles.test.mjs`, `tests/context-bundles.test.mjs`, `tests/orchestrator-gates.test.mjs`, `tests/run.mjs`, `docs/changes/2026-12-06-doc-writer-always-in-flow.md`, `docs/CHANGELOG.md`

## Context

- `PROFILE_DAGS` in `scripts/orchestrate.mjs` (~line 165) composes `lite` as `sequential: ['developer']`, `parallel: ['code-reviewer', 'verifier']`; `doc-writer` only appears in the `standard`/`strict` concurrent group.
- `buildDocWriterBundle` (`scripts/lib.mjs:1476-1502`) emits spec scenarios, design decisions, the **file names** of the guides, the standard pointer, the scout cache and the diff; it never names the touched capabilities nor includes guide content.
- Verdict parsing is lenient (`readAgentVerdict` JSON-parses and reads `verdict`/`findings`), so an extra `coverage` field is additive and safe.
- Spec validation refuses a MODIFIED block that drops existing scenarios, so a requirement whose semantics invert must be replaced (REMOVED + ADDED) instead of edited.
- `project-documentation` forbids archiving a behavior change without an updated guide; that gate is what makes the current `lite` composition inconsistent.

## Goals / Non-Goals

**Goals:**
- A behavior change cannot be archived without documentation, in any profile.
- An adjustment to an existing capability lands on the right guide, updated in place.
- A partial documentation update is visible as a gate failure, not a silent `PASS`.

**Non-Goals:**
- No new agent, no new npm script, no permission change.
- No documentation for changes with no observable effect (recorded decision instead).
- No static-site generation and no diagram-format change.
- No rewrite of the 17 capabilities still without a guide; the audit keeps that debt visible.

## Decisions

- **D1 — Documentation is architect-invoked and profile-independent; `lite` runs it serially.** `lite` becomes `developer → doc-writer → code-reviewer → verifier`, because there is no `test-engineer` to pair with and a one-member "concurrent" group would add machinery for nothing. `standard`/`strict` keep `[test-engineer ∥ doc-writer]`.
- **D2 — `touchedCapabilities(changeName)` is the single source of "what does this change touch".** It reads the directories under `openspec/changes/<change>/specs/` and returns their capability paths; the bundle and the coverage gate both consume it. A change with `skip_specs: true` has no delta, so the list is empty and coverage is not enforced — documented, and compensated by the architect's recorded decision plus `docs:audit`.
- **D3 — The bundle resolves guides, not names.** For each touched capability it includes the content of `docs/guides/<capability>.md` when present, plus one instruction line naming the file and the action to take. Guide content is added after scenarios and design but before the diff, so budget pressure trims the diff (already summarized) rather than the guide being updated.
- **D4 — Coverage is enforced by the orchestrator, not only by the reviewer.** After a `PASS` from `doc-writer` with a non-empty touched list, every touched capability must appear in `verdict.coverage`; a missing entry turns the gate into `FAIL` with a `DOC-COVERAGE` finding. This is the mechanism that makes a half update visible.
- **D5 — The prompt carries the in-place rule.** Update `docs/guides/<capability>.md` when it exists and keep its sections; create it with the five-part standard when it does not; never rename; prune text describing removed flags, commands or behavior; root `README.md` belongs to `@developer`.
- **D6 — Inverted requirements are replaced, not edited.** `documentation-writer`'s "Documentation runs in parallel with tests" and `multiagent-workflow`'s "Profile-specific DAG composition" are REMOVED with an explicit reason and migration, and re-added under names that describe the new semantics. Scenario names that assert the old behavior cannot survive under MODIFIED without lying.
- **D7 — `lite` explicitly documents the extra cost.** The profile stays "lite" for tests and security review; documentation is not a review cost and is not skipped. `AGENTS.md`, `README.md` and the guides state this so nobody expects a documentation-free run.

## risks

- [`lite` becomes slower and more expensive] → accepted: one agent, no test phase, and the alternative is an unenforceable archive gate. Stated in the profile docs.
- [A `skip_specs` change bypasses the coverage check] → documented; the architect records the documentation decision in `tasks.md`, and `docs:audit` keeps missing guides visible.
- [Replacing two requirements makes the archive diff noisy] → the delta states the reason and the migration; `@code-reviewer` verifies the net spec text after sync.
- [Guide content crowds the diff out of the bundle] → ordering puts guide content before the diff, and the diff already degrades to a summary plus file list.
- [The coverage list becomes a formality] → the orchestrator compares it against `touchedCapabilities`, so an entry cannot be invented for a capability the change does not touch without failing.

## Migration Plan

No data migration. `lite` runs one more agent from the next change onward; projects pick it up with `npm run install-agents` or `npm run reinstall`. Rollback is a `git revert` of the change diff; the installed agent copies revert with it and the byte-identity test guards the pairs. The spec replacement is net-neutral after archive: the old requirement is removed and the new one added in the same sync.

## next_recommended

Present this design for the single approval gate (question menu). On approval, delegate `tasks.md` to `@developer`, run the quality sequence `@test-engineer → [@code-reviewer ∥ @security-reviewer] → @verifier`, have `@doc-writer` update the affected guides, close `## Evidencia` as `@architect`, and archive.
