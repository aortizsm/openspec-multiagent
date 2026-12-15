# Design

## status

Approved for implementation; quality and archive gates remain pending.

## executive_summary

Add one optional command-runner agent for short, read-only shell work that @architect would otherwise perform. Keep tests, builds, linters, project scripts, database reviews, preflight, and OpenSpec change creation/archive with their existing owners; return a brief command report and a reference to complete runtime output.

## artifacts

- `proposal.md` — intent, motivation, scope, and affected capabilities.
- `specs/delegated-command-execution/spec.md` — new on-demand command-runner contract.
- Delta specs for architect command ownership, OpenCode role-model selection, Codex workflow support, and Codex distribution.
- `design.md` — this implementation approach.
- `tasks.md` — implementation, tests, documentation, validation, and baseline constraints.

## Context

See `proposal.md` and the change specs for the accepted behavior. The current workflow already assigns heavy project commands to @developer with verbatim output and final quality checks to @verifier; read-only database reviews remain with @architect. The command-runner therefore covers only eligible routine shell commands and must not become a pipeline phase.

The current checkout contains pre-existing uncommitted Codex work and the archived `reduce-architect-context-duplication` change. They are baseline, not part of this change. Only files explicitly in this change's tasks may be edited; preserve all other staged, modified, and untracked content.

## Goals / Non-Goals

**Goals:**

- Keep @architect responsible for design, command selection, acceptance decisions, and interpreting the concise runner report.
- Route eligible read-only Git/OpenSpec/file-inspection commands to one on-demand @command-runner.
- Keep the runner out of the required agent DAG and avoid duplicating commands owned by developer, test-engineer, or verifier.
- Keep full stdout/stderr retrievable in a per-change runtime log that is not tracked in Git.
- Make the role selectable for a lower-cost model in OpenCode and configurable in Codex without changing the user's active architect model.
- Expose the same capability in OpenCode and Codex, with an accurate disclosure of Codex's inherited permission boundary.

**Non-Goals:**

- Route tests, builds, linters, type checks, analysis tools, or project scripts to @command-runner; those remain with @developer and required quality agents.
- Delegate read-only database reviews, OpenSpec preflight, change creation, or archive.
- Add the runner to `lite`, `standard`, or `strict` pipeline phases.
- Change existing quality-agent ordering, raw-output requirements for @developer, or verifier obligations.
- Guarantee a reduction in total billable spend; the runner itself has a cost and savings depend on assigning it a lower-cost model.

## Decisions

### Keep command eligibility narrow and explicit

OpenCode @command-runner uses a deny-by-default shell policy with allows only for routine read-only inspection: selected Git read commands, read-only OpenSpec queries, and basic repository search/listing commands. It cannot run tests/builds/scripts, database clients, arbitrary executable commands, or OpenSpec mutations. It has no source edit permission; its only permitted file output is the runtime log location.

The architect prompt and `AGENTS.md` route eligible routine commands to @command-runner. They preserve direct architect ownership of preflight, database reviews, `openspec new change`, and `openspec archive`; heavy project commands remain delegated to @developer exactly once with verbatim output. Existing `@verifier` checks remain unchanged.

**Alternative considered:** route every shell command through the runner. Rejected because developer-level policy reserves heavy project commands for @developer, database reviews for @architect, and OpenSpec lifecycle mutations for @architect.

### Keep the runner on demand, not in the pipeline

The architect invokes the runner only when it needs an eligible ad hoc command outside an existing agent task. The runner is not added to the quality DAG and cannot repeat the verifier's or developer's checks.

**Alternative considered:** add a runner phase to every profile. Rejected because it would incur cost on changes that need no routine command and would duplicate existing gates.

### Return a summary and a retrievable runtime log

The runner returns the exact command, working directory, exit status, elapsed time, a short outcome summary, and the full-log reference. Complete stdout/stderr goes to `.opencode/run/<change>/commands/<invocation>.log`, which is ignored by Git; full output is returned to @architect only when requested or needed to explain a failure. The project setup/install path must ensure this runtime directory is ignored without overwriting existing `.gitignore` content. Logs and summaries must not expose credentials or unrelated sensitive values.

**Alternative considered:** put the entire command output in the runner response. Rejected because that recreates the architect-context cost this change targets.

### Preserve per-host authority and model configuration

OpenCode definitions use an explicit command allowlist and restrict file output to runtime logs. The `/agent-models` role selector includes `command-runner`; the inactive model example maps it to the existing low-cost example model, while active project configuration remains untouched.

The Codex custom-agent TOML leaves the model user-configurable; documentation explains that a role with no model override inherits the parent model and that users must assign a lower-cost model to realize savings. Codex permission boundaries remain instruction-based because subagents inherit parent authority; no independent sandbox is claimed.

**Alternative considered:** hardcode a model in active configuration or modify the user's current `.opencode/opencode.jsonc`. Rejected because model availability and affordability are user-specific and the current file contains pre-existing user changes.

### Keep command output logs local and ignored

Use the existing per-change `.opencode/run/` runtime convention and ensure setup adds its ignore pattern idempotently without replacing user-authored `.gitignore` content. The runner must not create source/config changes beyond this runtime output.

**Alternative considered:** no durable log. Rejected because the user selected full output retrieval on demand.

## Risks / Trade-offs

- [Codex cannot technically sandbox this subagent independently] → State the inherited-permission limitation in its TOML/skill and docs; instruct it to run only approved commands and never modify project files.
- [The architect can technically bypass prompt-level delegation because its existing shell permission must support project-specific database review clients] → Add a regression contract for delegation and keep the runner's own OpenCode permissions deny-by-default; preserve direct DB-review behavior.
- [A command emits credentials or sensitive values] → Exclude database and environment-dump commands, require sensitive-output redaction, and avoid returning full logs unless requested.
- [Runtime logs appear in Git status] → Ensure `.opencode/run/` is ignored during project setup, preserve existing ignore-file content, and test dry-run/idempotent setup behavior.
- [Runner uses the same costly model as @architect] → Make the role assignable/configurable and document how to select a lower-cost model; do not claim cost savings without that assignment.
- [The user changes an already-dirty file] → Treat the recorded pre-existing worktree as baseline and edit only the exact files listed in the change tasks.

## Migration Plan

New agent definitions are discovered by existing OpenCode/Codex installation flows. Existing installations update through their normal agent reinstall/force path; no active project model assignment is overwritten. The existing quality profiles and command owners remain unchanged.

## Open Questions

None. The non-heavy command boundary, runtime-log behavior, host scope, and model configurability are established in the change specs.

## risks

- Codex's command restrictions are instructional, not a technical sandbox.
- Logs can contain sensitive output; the runner must avoid or redact secrets.
- Adding an on-demand agent may reduce @architect context use but may not reduce total cost.
- The pre-existing dirty worktree may complicate diff-scope review; do not alter the recorded baseline.

## next_recommended

Present this completed design and request final approval before delegating implementation.
