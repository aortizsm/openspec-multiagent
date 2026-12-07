# Design

## status

Design ready for user approval.

## executive_summary

Move the cost of running the project's heavy commands off the architect's top model and onto `@developer`, which is already routed to a cheaper model. The architect keeps local only its own cheap workflow and inspection commands (OpenSpec CLI, read-only git, trivial file inspection) and delegates test suites, builds, linters, analysis tooling and project scripts to `@developer` in a single read-only "run and report" instruction. The change edits both agent prompts and their local mirrors, modifies one `architect-shell-editing` requirement, updates the guidance and tests, and adds no permission or runtime change.

## artifacts

- `proposal.md` — intent, motivation, scope, capability delta and impact.
- `specs/architect-shell-editing/spec.md` — delta modifying the command-execution requirement.
- `design.md` — decisions, boundary, risks and migration.
- `tasks.md` — implementation and validation checklist with owners.

## Context

`@architect` drives the loop and is deliberately run on the user's most expensive model. The current `architect-shell-editing` requirement — "El architect ejecuta los comandos propios del proyecto" — was added by the archived change `architect-runs-project-commands` to stop the architect handing runnable commands back to the user. That fix over-corrected for cost: it made the architect run every project command itself, so heavy command output (test suites, builds, linters, analysis) is now processed by the expensive model.

Three facts bound the problem:

- `@developer` is already routed to a cheaper model (user-confirmed), so moving execution there is a genuine saving.
- Running a command is neither planning nor implementing: it is execution the architect needs but does not have to watch on its own model.
- The prior problem was delegation **to the user**; delegating **to a subagent** is a different act and does not reintroduce it.

The relevant existing boundary lives in `opencode/agents/architect.md` (the execution paragraph), is mirrored byte-identically in `.opencode/agents/architect.md`, and is asserted by `tests/run.mjs` (the "project command execution" contract block).

## Goals / Non-Goals

**Goals:**

- Cut the top-model tokens the architect spends on heavy command execution by delegating it to `@developer`.
- Keep the architect's own cheap workflow and inspection commands local, so the loop stays fast.
- Keep the anti-delegation-to-the-user rule, the no-categorical-inability rule, the closed-allowlist prohibition and the non-mutating rules intact.
- Keep read-only database reviews with the architect.
- Keep the source prompt and its local mirror byte-identical, and keep the contract tests honest.

**Non-Goals:**

- Change tool-layer permissions (`shell: "*"` is already allowed) or model routing (`@developer` is already cheaper).
- Move the architect's OpenSpec CLI or trivial inspection off its own model.
- Delegate database reviews, or move credential handling and query binding to `@developer`.
- Let `@developer` mutate the repository during a delegated run.
- Re-architect the orchestrator; this is a prompt and guidance change.

## Decisions

1. **Split by cost, not by role.** The architect runs what is small, fast and part of its own loop (OpenSpec CLI, `git status/diff/log/show`, `ls`/`pwd`/`cat`/`head`/`tail`/`wc`/`echo`), and delegates what is heavy (test suites, builds, linters, type-checkers, analysis tooling, project scripts). This is the boundary the user chose ("solo los pesados") and it is the one that actually reduces cost, because only large/long command output is expensive.

2. **Describe the delegated set by property, never close it.** The prompt names categories (tests, builds, linters, analysis, scripts) but ends with "whether named here or not", so it does not become the closed allowlist the previous change deliberately removed. The requirement keeps its "no closed allowlist" scenario.

3. **Delegation target is `@developer`, with a read-only run-and-report contract.** The architect sends one instruction: run exactly this command, report the raw output verbatim, change no file, and do not continue the work the command reveals. `@developer` is the subagent the user named and keeps YAGNI true — no new agent. The contract is stated in the architect prompt (what to ask) and in the developer prompt (how to obey), so both ends agree.

4. **The database review stays local.** A read-only table review is small-output evidence gathering governed by binding rules and credential protection, so the saving is marginal and the risk of relocating credentials and binding to `@developer` is high. The architect keeps running it under the existing `architect-database-review` rules; the requirement states this explicitly so a future edit does not "consistently" delegate it.

5. **Delegation replaces user-delegation, not the other way round.** The anti-delegation-to-the-user rule and the no-categorical-inability rule are unchanged; only the choice between "run it" and "delegate to `@developer`" is new. This keeps the fix that `architect-runs-project-commands` made while removing its cost.

6. **Keep the requirement name, change its body.** The delta uses MODIFIED with the exact existing header and a full replacement block. Renaming the requirement would need RENAMED + MODIFIED and adds archive-time risk for no behavioural gain.

7. **Both copies and both contract sides are covered.** `opencode/agents/*.md` is the source and `.opencode/agents/*.md` the local mirror; the change edits both and the tests assert both, matching the existing byte-identity contract.

## risks

- [Delegating a command could hide a failure from the architect] → The instruction requires the raw output verbatim, so the architect reads the real result, not a summary; the architect still owns the decision the output drives.
- [The developer could "helpfully" fix what the command shows] → The instruction forbids any file change and continuation; the developer prompt states the same, and the contract test asserts it.
- [A property-based rule could drift into a closed allowlist] → The prompt ends the delegated set with "whether named here or not"; the requirement keeps its no-closed-allowlist scenario.
- [The two prompt copies could drift] → The change edits both and the existing byte-identity test plus the new contract assertions cover both.
- [Extra subagent round-trips could add latency for trivial commands] → Only heavy commands are delegated; the cheap, frequent workflow and inspection commands stay local, so the round-trip is paid only where the saving is largest.
- [Prompt-contract tests assert wording and can be brittle] → The repository already uses bounded-regex prompt contracts; the new assertions target the behaviour statements, not full sentences.
- [Other projects keep the old prompt until reinstall] → The source and the local mirror change, but the user-level install only updates on reinstall; the change note states the `--force`/`reinstall` step, matching the precedent.

## Migration Plan

No data or runtime migration. The corrected prompts take effect in this repository immediately (OpenCode reads the project-local definitions). Other projects pick them up when the user-level agents are reinstalled with `scripts/install-agents.mjs --force` (or `npm run reinstall`); until then their architects keep the old text. The change note documents that step and does not rewrite other projects' agent directories.

## next_recommended

Obtain user approval, then edit both architect and developer prompts with their mirrors, keep the `architect-shell-editing` delta as written, update `AGENTS.md`, `README.md` and the guide, add the `tests/run.mjs` contract updates and the change note, and run `npm test`, `npm run check` and `openspec validate architect-delegates-heavy-commands --strict`.
