# Design

## status

Planning complete — artifacts ready; awaiting the single design approval before delegation.

## executive_summary

Add a `@doc-writer` agent that owns `docs/**` and runs concurrently with `@test-engineer` in the `standard` and `strict` profiles, backed by a documentation content standard (usage guide with Mermaid flow diagram, curated command reference, common errors), two npm scripts (`docs:commands`, `docs:audit`) and the orchestrator changes that compose the new concurrent phase. The change also backfills the seven user-facing capability guides and moves the change-entry `## Evidencia` section to `@architect` after verification.

## artifacts

- `openspec/changes/docs-writer-agent/proposal.md` (created)
- `openspec/changes/docs-writer-agent/specs/documentation-writer/spec.md` (created — new capability, 7 ADDED requirements)
- `openspec/changes/docs-writer-agent/specs/project-documentation/spec.md` (created — 2 MODIFIED, 1 ADDED)
- `openspec/changes/docs-writer-agent/specs/multiagent-workflow/spec.md` (created — 1 MODIFIED)
- `openspec/changes/docs-writer-agent/specs/parallel-reviews/spec.md` (created — 1 MODIFIED)
- `openspec/changes/docs-writer-agent/design.md` (this file)
- `openspec/changes/docs-writer-agent/tasks.md`
- Implementation targets: `opencode/agents/doc-writer.md`, `.opencode/agents/doc-writer.md`, `opencode/agents/architect.md` (+ installed copy), `AGENTS.md`, `scripts/orchestrate.mjs`, `scripts/lib.mjs`, `scripts/docs-commands.mjs` (new), `scripts/docs-audit.mjs` (new), `package.json`, `tests/run.mjs`, `tests/orchestrator-gates.test.mjs`, `tests/pipeline-profiles.test.mjs`, `tests/context-bundles.test.mjs`, `docs/README.md`, `docs/reference/commands.md` (new), `docs/guides/*.md` (7 new), `docs/guides/agent-workflow.md`, `docs/CHANGELOG.md`, `docs/changes/2026-12-03-docs-writer-agent.md` (new), `README.md`

## Context

- `project-documentation` already requires a guide per capability and a docs task per change, but only 3 of 25 capabilities have a guide; the requirement has no producer and no measurement.
- The orchestrator composes each profile from an explicit `PROFILE_DAGS` table (`scripts/orchestrate.mjs:164-168`), so a new phase is a table change plus a runner, not a rewrite.
- Implementation rollback works by committing `rollback: impl checkpoint before <agent>` and hard-resetting to it (`scripts/rollback.mjs:74-104`). Two agents writing concurrently cannot share that mechanism: a reset for one would erase the sibling's files.
- `scripts/install-agents.mjs` copies every `.md` in `opencode/agents/`, so a new agent needs no install-list change; `tests/run.mjs` asserts byte identity for the architect pair and the `agent-definition-integrity` rules apply to every agent.
- Nine scripts support `--help` (`init`, `install-agents`, `install-context7`, `install-engram`, `reinstall`, `reset`, `setup`, `orchestrate`, `install-agent-models`); the README has a hand-written npm-scripts table that already drifted from `package.json`.
- gentle-ai has no documentation phase; it delegates only across disjoint write surfaces and scales review cost by risk. This change follows that rule: `docs/**` and `tests/**` are disjoint, and documentation never adds wall-clock time.

## Goals / Non-Goals

**Goals:**
- A finished feature leaves a usable guide, a command reference and a flow diagram behind, produced without extending the critical path.
- The documentation owner is explicit (`@doc-writer`), and `@developer` stops carrying a task it drops under pressure.
- Documentation debt is visible (`npm run docs:audit`) instead of silent.
- The change entry never claims a verification result that has not happened.

**Non-Goals:**
- No guide backfill for the 15 non-user-facing capabilities — the audit lists them and they get a guide when touched.
- No documentation of code comments or internal helpers; the audience is a user of the toolkit.
- No Context7 or external documentation service.
- No change to `lite` profile behaviour, to existing agent permissions, or to how reviews work.
- No new template file: the content standard lives once, in `docs/README.md`, and the agent prompt references it.

## Decisions

- **D1 — `@doc-writer` writes only `docs/**`, and `@developer` keeps code, tests and `scripts/**`.** Ownership follows the existing architect boundary for the process record and makes the write surfaces disjoint, which is what makes parallelism safe. Alternative considered: keep docs in `@developer`'s diff — rejected because the measured failure is exactly that this task evaporates under implementation pressure.
- **D2 — The parallel phase is `[test-engineer ∥ doc-writer]` between `developer` and the reviews.** It reuses the existing no-kill parallel runner and adds no waiting. Alternative considered: doc-writer after `@verifier` — rejected: it would serialize documentation behind verification and, worse, delay the entry until the end of the run.
- **D3 — One group checkpoint instead of per-agent checkpoints in the concurrent phase.** The orchestrator takes a single `rollback: impl checkpoint before docs-and-tests` commit before starting the group; if either agent fails, it resets to that commit after consolidating findings, and the group re-runs after the developer fixes. Per-agent hard resets are impossible while both write. Documented in `auto-rollback` terms: the group is the unit.
- **D4 — A documentation `FAIL` is a normal gate failure.** It blocks the reviews and routes findings to the correction bundle, exactly like `@test-engineer`. No special "docs are advisory" path: the archive gate already treats missing docs as blocking. Alternative considered: warn-only — rejected because it recreates today's silent debt.
- **D5 — The content standard lives in `docs/README.md`; the agent prompt references it.** Five required parts: what it does, commands and options with runnable examples, how to verify, common errors and fixes, Mermaid flow diagram. Single source, no template file to drift. Mermaid is the diagram convention for `docs/`; ASCII stays inside agent prompts, where it is safe to edit.
- **D6 — `docs:commands` generates inside managed markers.** `scripts/docs-commands.mjs` reads `package.json` scripts and the `--help` output of scripts that advertise it (detected statically by the `--help` substring, never by executing a script that lacks it), and rewrites only the block between `<!-- docs:commands:start -->` and `<!-- docs:commands:end -->`. Curated examples live outside the markers and survive regeneration. The generator writes the file only with `--write`; default prints to stdout so `npm test` can assert it without mutating the tree.
- **D7 — `docs:audit` is informational.** `scripts/docs-audit.mjs` prints capabilities without guides and exits 0; a test asserts that behaviour, not an empty list. A global "every capability has a guide" test would fail today and turn the suite red for debt this change does not clear.
- **D8 — `## Evidencia` belongs to `@architect`.** `@doc-writer` writes the other five sections and leaves `Pendiente de verificación independiente.` in `## Evidencia`; `@architect` replaces it with the observed `@verifier` result before archive. This fixes the flaw seen in `architect-openspec-first`, where the entry asserted a green suite that was failing.
- **D9 — Bootstrap order dogfoods the agent.** Tasks create `opencode/agents/doc-writer.md`, sync the installed copy and install it, and afterwards `@architect` invokes `@doc-writer` for the seven backfilled guides and this change's entry — instead of having `@developer` write docs.
- **D10 — `@doc-writer` context bundle.** `buildDocWriterBundle` carries the change's touched capabilities and their spec scenarios, `design.md` decisions, the diff (or summary plus file list over budget), the existing guides of touched capabilities, and the content standard pointer; at most 60 KB like every other role bundle. `readPreviousFindings` and the required-gates list gain `doc-writer`.

- **D11 — The documentation tree is a wiki, rendered in the repo.** `docs/README.md` becomes the home (what the project is, where to start, the generated capability index, the command reference, the change history, and the contributor standard), and `npm run docs:index` regenerates the index block from the guides' `#` heading plus their one-line purpose, exactly like the command reference. No static-site generator: GitHub renders the tree, the Mermaid diagrams and the relative links, so a published site stays a separate decision. Alternative considered: mkdocs or Pages — rejected for now as a new dependency and a deploy pipeline for a benefit the in-repo tree already gives.

## risks

- [Concurrent writes collide if an agent escapes its surface] → the prompt restricts writes to `docs/**`, `@code-reviewer` inspects the diff, and a contract test asserts the restriction phrase is present.
- [Group-level rollback loses per-agent granularity] → accepted in D3; both surfaces are additive and re-runnable, and the alternative (per-agent hard reset) is unsafe.
- [Documentation becomes a rubber stamp that blocks nothing] → D4 makes a `FAIL` block the reviews; the guide content standard is reviewed by `@code-reviewer`.
- [Generated command reference drifts or duplicates the README table] → the generator owns the block and the README table links to `docs/reference/commands.md` instead of duplicating it.
- [Pipeline cost grows] → the phase is parallel, `lite` skips it, and the agent has a narrow bundle; the added token cost buys the missing artifact rather than a longer critical path.
- [Backfill quality varies] → the seven guides are written by the same agent that will maintain them, under the same standard, with `@code-reviewer` checking accuracy against the diff.

## Migration Plan

No data migration. Rollback is a `git revert` of the change diff; the installed `@doc-writer.md` copy reverts with it and the byte-identity test guards the pair. Projects pick up the new agent with `npm run install-agents` or `npm run reinstall`; the orchestrator only uses it when the change's profile is `standard` or `strict`.

## next_recommended

Present this design for the single approval gate (question menu). On approval, delegate `tasks.md` to `@developer` via the `openspec-apply-change` skill, run the quality sequence `@test-engineer → [@code-reviewer ∥ @security-reviewer] → @verifier`, close `## Evidencia` as `@architect`, and archive.
