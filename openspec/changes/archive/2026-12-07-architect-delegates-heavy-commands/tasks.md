# Tasks — architect-delegates-heavy-commands

Profile: `standard` (declared in `.openspec.yaml` as `x-pipeline: standard`). Correction allowance: `correction_rounds: 3`.

## 1. Architect prompt: local workflow vs delegated heavy commands [@architect]

- [x] 1.1 In `opencode/agents/architect.md`, replace the execution paragraph (`You can execute shell commands directly: ...`) with the split below (keep the rest of the file untouched):
  - Run locally only cheap loop/inspection commands: OpenSpec CLI (`openspec validate/list/show/new/archive`), read-only git (`git status/diff/log/show`), trivial file inspection (`ls`, `pwd`, `cat`, `head`, `tail`, `wc`, `echo`).
  - Delegate heavy project commands to `@developer` in a single read-only instruction: test suites, builds, linters, type-checkers, analysis tools and project scripts (`npm run <script>`, `make`, `composer`, `pytest`, and any command with significant runtime or output), "whether named here or not".
  - The delegated instruction MUST ask for: run exactly that command, report the raw output verbatim, change no file, do not continue the work the command reveals.
  - Keep the existing rules verbatim: `can execute shell commands directly`, `never ask the user to run a command`, `general inability to execute commands`, concrete blocker + smallest next step, non-mutating mode (`--dry-run`), "report what it would change and do not run it unless the user then asks", "Commands the user explicitly asks for run as asked".
  - Keep read-only database reviews local (architect queries the configured client itself under the database-review rules).
- [x] 1.2 Copy `opencode/agents/architect.md` byte-identically to `.opencode/agents/architect.md` (the existing byte-identity contract covers both).

Reference wording for 1.1 (adjust only if a validation gate requires it):

> You can execute shell commands directly: `shell: "*"` is broad at the tool layer. Run by yourself only the cheap commands of your own loop — the OpenSpec CLI (`openspec validate/list/show/new/archive`), read-only git inspection (`git status/diff/log/show`) and trivial file inspection (`ls`, `pwd`, `cat`, `head`, `tail`, `wc`, `echo`). Delegate the project's heavy commands to `@developer` in a single read-only instruction: test suites, builds, linters, type-checkers, analysis tools and project scripts (`npm run <script>`, `make`, `composer`, `pytest`, and any command with significant runtime or output), whether named here or not. Ask it to run exactly that command, report the raw output verbatim, change no file, and not continue the work the command reveals; use the reported output as if you had run the command. Never ask the user to run a command you can run or delegate, and never claim a general inability to execute commands; if a command fails or a tool is missing, report the concrete blocker and the smallest next step. Read-only database reviews stay with you: query the configured client yourself under the database-review rules above. For your own inspection or analysis, use the command's non-mutating mode (`--dry-run` or read-only flags). If a command cannot run without mutating the project and the user did not ask for it, report what it would change and do not run it unless the user then asks. Commands the user explicitly asks for run as asked.

## 2. Developer prompt: run-and-report contract [@architect]

- [x] 2.1 In `opencode/agents/developer.md`, add a short section (before "Implementation stages") stating: when `@architect` asks it to run a command and report the output — not to implement anything — it runs exactly that command, reports the raw output verbatim, changes no file, and does not fix, refactor or continue the work the command reveals.
- [x] 2.2 Copy `opencode/agents/developer.md` byte-identically to `.opencode/agents/developer.md`.

## 3. Spec delta [@architect]

- [x] 3.1 `specs/architect-shell-editing/spec.md` MODIFIED requirement "El architect ejecuta los comandos propios del proyecto" written with the full replacement block and scenarios (heavy delegation, local workflow, delegate is read-only, database review not delegated, never delegate to the user, no closed allowlist, command unavailable, non-mutating inspection, no mutation without user request, editing boundary preserved).

## 4. Tests [@developer]

- [x] 4.1 Update `tests/run.mjs` prompt-contract block: assert the delegation rule in both architect copies (delegates heavy project commands to `@developer` with a read-only run-and-report instruction; the local workflow/inspection boundary; "whether named here or not"); keep the anti-user-delegation and no-categorical-inability assertions; drop or replace the now-inaccurate `project's own tooling` assertion; assert the developer run-and-report contract in both developer copies; keep the byte-identity test.
- [x] 4.2 Run `npm test` and `npm run check`; both green.

## 5. Guidance [@architect]

- [x] 5.1 `AGENTS.md`: record the architect command boundary — local OpenSpec CLI, read-only git and trivial inspection; heavy project commands delegated to `@developer` with a read-only run-and-report instruction; never delegated to the user.
- [x] 5.2 `README.md`: update the `@architect` role row and the shell note to match the boundary.

## 6. Documentation [@doc-writer]

- [x] 6.1 `docs/changes/2026-12-07-architect-delegates-heavy-commands.md` with the six sections, derived from proposal/design/tasks, the diff and the verifier report.
- [x] 6.2 Add one line to `docs/CHANGELOG.md`.
- [x] 6.3 Update `docs/guides/agent-workflow.md` (architect row and any shell paragraph) to the new boundary.

## 7. Validation gate [@architect]

- [x] 7.1 `openspec validate architect-delegates-heavy-commands --strict` passes.
- [x] 7.2 `git diff` stays within the change scope (prompts + mirrors, AGENTS.md, README.md, docs/, tests/run.mjs, openspec change dir).
- [x] 7.3 `.opencode/agents/architect.md` and `.opencode/agents/developer.md` byte-identical to their sources.

## Review Findings

Correction round: 0 / 3 (acceptance-blocking findings only consume a round).

| ID | Source | Severity | Linked criterion/scenario | File/location | Requested correction | Status | Evidence |
|----|--------|----------|---------------------------|---------------|----------------------|--------|----------|
| DOC-001 | @doc-writer | SUGGESTION | none (documentation accuracy) | `README.md:35` | The "Modes" line still described the old model ("executes the project's own commands itself"). Update it to the local-vs-delegated boundary. | resolved | `README.md:35` rewritten by @architect to "executes only its cheap loop commands itself (the OpenSpec CLI, read-only git inspection and trivial file inspection), delegating the project's heavy commands to `@developer`". `@doc-writer` did not edit it (outside `docs/**`); it is the architect's writable surface. |
| DOC-002 | @architect | SUGGESTION | none (documentation accuracy) | `docs/changes/2026-12-07-architect-delegates-heavy-commands.md` → "Cómo se usa" | The migration hint suggested a plain `npm run install-agents`, which skips existing user-level agent files, implying other projects would pick up the corrected prompts. | resolved | @doc-writer corrected the section: a plain `npm run install-agents` **omits** existing files; user-level agents only refresh with `node scripts/install-agents.mjs --force` or `npm run reinstall`. Behaviour-preserving docs fix; no acceptance criterion/scenario linked; no correction round consumed. |
| — | @code-reviewer | — | — | — | No findings. APPROVED (all 10 scenarios, clean code, tests, docs accuracy, mirror byte-identity). | n/a | Session `ses_daf3991a5fferJXhScqPXu5a78`. |
| — | @security-reviewer | — | — | — | No findings. PASS (no capability widening; read-only contract is a net risk reduction). | n/a | Verdict `.opencode/run/architect-delegates-heavy-commands/security-reviewer-verdict.json`. |
| — | @verifier | — | — | — | 10 PASS, 0 FAIL, 0 UNVERIFIABLE. | n/a | `npm test` 296 passed; `npm run check` READY; `openspec validate --strict` exit 0; mirrors byte-identical. |
