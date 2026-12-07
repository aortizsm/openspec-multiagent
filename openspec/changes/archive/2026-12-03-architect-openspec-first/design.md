# Design

## status

Planning complete — artifacts ready; awaiting the single design approval before delegation.

## executive_summary

Harden the architect's OpenSpec-first behavior from prompt prose into a verifiable contract: a new `architect-openspec-first` capability spec, targeted edits inside the existing `A) Preflight` and `## OpenSpec Guidance` sections of the architect prompt (both copies, byte-identical), one new `AGENTS.md` section, and a contract-regression group in `tests/run.mjs`. No permission changes, no runtime/orchestrator code changes.

## artifacts

- `openspec/changes/architect-openspec-first/proposal.md` (created)
- `openspec/changes/architect-openspec-first/specs/architect-openspec-first/spec.md` (created — delta, 4 ADDED requirements)
- `openspec/changes/architect-openspec-first/design.md` (this file)
- `openspec/changes/architect-openspec-first/tasks.md`
- Implementation targets: `opencode/agents/architect.md`, `.opencode/agents/architect.md`, `AGENTS.md`, `tests/run.mjs`, `docs/changes/2026-12-03-architect-openspec-first.md`, `docs/CHANGELOG.md`, `docs/guides/agent-workflow.md`

## Context

See `proposal.md` — Why. Current state and constraints that shape the approach:

- `opencode/agents/architect.md` already contains `A) Preflight` ("Run once, before anything else") and `## OpenSpec Guidance` (skills + CLI-first table). The gap is the ordering mandate, the CLI-as-state-source rule, and enforcement — not the concept.
- `tests/run.mjs` protects prompt structure: `EXPECTED_HEADINGS` (each heading exactly once), `UNIQUE_SECTIONS`, byte-identity between source and installed copies, and phrase-based contract regressions (pattern established by `architect-question-menu`, `architect-edit-boundary`).
- The `agent-definition-integrity` spec forbids duplicate sections in agent files: the hardening must go **inside** existing sections, never as new headings that could later be duplicated.
- The `openspec-explore` skill explicitly allows direct file reads ("You may read files, search code... run read-only commands"), so a blanket "never read files" rule would contradict the loaded skill. The rule must scope CLI-first to **state reporting**, not content work.
- `AGENTS.md` documents workflow conventions in Spanish; OpenSpec specs stay in English (AGENTS.md "Idioma" + `project-documentation` spec).

## Goals / Non-Goals

**Goals:**
- The three ordering rules (preflight-first, skill-before-guiding, CLI-as-state-source) become spec requirements with scenarios a reviewer or test can check.
- A contract regression in `tests/run.mjs` fails if the hardened prompt text disappears from either copy.
- `AGENTS.md` states the rule so any session (not only the architect prompt) sees it.

**Non-Goals:**
- No orchestrator (`scripts/orchestrate.mjs`) or runtime changes: preflight is an interactive-session behavior; the orchestrator's `designGate` already validates artifacts after the fact.
- No changes to other agents' prompts or permissions.
- No tooling that mechanically blocks raw reads (prompt+test enforcement is the repo's established pattern; a filesystem-permission gate would be overengineering — YAGNI).
- Not resolving the pre-existing language inconsistency of `agent-menu-instructions` / `agent-definition-integrity` (Spanish specs vs. the English convention) — out of scope.

## Decisions

- **D1 — New capability `architect-openspec-first` instead of modifying `multiagent-workflow`.** The repo pattern for architect behavioral rules is a narrow capability (`architect-shell-editing`, `architect-database-review`, `agent-menu-instructions`); `multiagent-workflow` is a 42-requirement catch-all. Alternative considered: add requirements to `multiagent-workflow` — rejected because it dilutes ownership and the narrow capability can absorb future OpenSpec-usage rules.
- **D2 — Spec delta written in English.** AGENTS.md and the `project-documentation` spec mandate English for OpenSpec specs. Alternative considered: Spanish, matching the two most recent similar specs — rejected because those deviate from the archived MUST; the deviation is noted as a known inconsistency, not replicated.
- **D3 — Hardening inside existing sections, no new headings.** Edits land in `A) Preflight` (ordering + failure behavior) and `## OpenSpec Guidance` (skill declaration + CLI-as-state-source). This preserves `EXPECTED_HEADINGS`/`UNIQUE_SECTIONS` contracts and the one-definition-per-file rule. Alternative considered: a new `## OpenSpec-first` heading — rejected: it would require updating the heading contract tests and creates a duplication target.
- **D4 — Contract tests assert short, stable markers, not full sentences.** Markers are distinctive phrases of the hardened text (for example the preflight-before-inspection clause, the skill-declaration clause, the CLI-state-source clause) asserted in **both** prompt copies, following the existing phrase-regression pattern. Full-sentence assertions would be brittle against harmless rewording.
- **D5 — CLI-first scoped to state reporting.** The spec explicitly preserves direct file reads for code inspection and artifact content work, so the rule cannot conflict with the `openspec-explore` skill's permissions. Alternative considered: "always use CLI, never raw reads" — rejected as unworkable and contradictory with loaded skills.
- **D6 — Documentation follows `project-documentation`.** One entry in `docs/changes/`, one CHANGELOG line, and a touch to `docs/guides/agent-workflow.md` (the `@architect` responsibilities row), executed by `@developer` in the same diff.

## risks

- [Contract tests become brittle if prompt wording is later refined] → Markers are short and semantically load-bearing (D4); a rewording that keeps the rule keeps the markers.
- [Rule contradicts explore-skill file-read permissions] → D5 scopes CLI-first to state reporting; the spec contains an explicit scenario allowing direct content reads.
- [Preflight "once per session" is ambiguous after compaction/resume] → The prompt already ties re-reading context to resumed sessions (Memory section); the hardened text keeps "once per session, and again when resuming a compacted or older session" semantics unchanged from current preflight wording.
- [Behavioral compliance still depends on the model following the prompt] → Accepted: this repo has no runtime enforcement channel for interactive sessions; the spec + tests raise detection, matching the enforcement level of every prior architect-rule change.

## Migration Plan

No deployment or data migration. Rollback is a single `git revert` of the change diff; the installed prompt copy reverts with it (byte-identity test guards the pair).

## next_recommended

Present this design for the single approval gate (question menu). On approval, delegate `tasks.md` to `@developer` via the `openspec-apply-change` skill, then run the quality sequence `@test-engineer → [@code-reviewer + @security-reviewer] → @verifier`, and archive.
