# Agent workflow

This guide describes the standard OpenSpec workflow and the boundaries of the nine agent definitions maintained in `opencode/agents/`. Those prompts and the OpenSpec requirements are authoritative; this guide is an overview, not a replacement for them.

Part of the [project documentation](../README.md).

## Standard sequence

1. **`@architect` prepares the change.** It clarifies the request, creates the OpenSpec proposal, design, specs, and tasks, and presents the completed design for one explicit user approval. No delegated agent starts before that approval.
2. **Conditional UI design.** For a change with UI/UX requirements, `@architect` invokes `@ux-designer` before implementation. The designer reviews the requirements and provides design recommendations; it does not edit code.
3. **`@developer` implements in two internal stages.** In the functional stage, it keeps correctness and security active, uses conditional test-first for observable behavior when a practical, high-value deterministic black-box test exists, and reaches green applicable tests/checks. If no meaningful deterministic test applies, it records why and runs applicable checks. Only then does it perform a focused, behavior-preserving clean-code refinement against all 12 criteria, without speculative performance tuning unless a requirement or measured bottleneck justifies it. It reruns applicable tests/checks after refinement and hands off only when the criteria and checks pass. These internal stages do not add or reorder external agents.
4. **`@test-engineer` and `@doc-writer` run after `@developer`.** `@test-engineer` compares existing tests—including developer-authored tests—with the OpenSpec scenarios and adds only missing high-value scenario or edge-case coverage. `@doc-writer` writes only under `docs/**`: a usage guide per touched capability, the curated command reference, and Mermaid flow diagrams, following the content standard in `docs/README.md`. Neither modifies the other's surface (`tests/**` vs `docs/**`). `@doc-writer` runs concurrently with `@test-engineer` after `@developer` in `standard` and `strict`, and serially after `@developer` (before the reviews) in `lite`; `lite` omits only `@test-engineer` and `@security-reviewer`, never `@doc-writer`. For a scenario without a meaningful deterministic test, `@test-engineer` records that status with a rationale rather than forcing a test. `@doc-writer` leaves `## Evidencia` as `Pendiente de verificación independiente.` — `@architect` closes it after `@verifier` returns with the observed result.
5. **Parallel reviews.** After `@doc-writer` finishes (and `@test-engineer`, when it runs, finishes), `@code-reviewer` and `@security-reviewer` review in parallel. Neither can modify files; they return approval or actionable findings. Reviews start only after the documentation phase (and test phase when present) complete.
6. **`@verifier` independently checks the change.** Only after the test-engineer, the doc-writer and both reviewers succeed, the verifier runs the project's permitted test/build/lint/typecheck commands and reports evidence per scenario.
7. **`@architect` validates and closes.** It handles findings through the required correction cycle, checks the final gates, closes `## Evidencia` with the observed `@verifier` result, and is the only agent that archives the OpenSpec change. A failed gate stops archive.

The standard quality sequence is `@developer → [@test-engineer ∥ @doc-writer] → [@code-reviewer + @security-reviewer] → @verifier`. In `lite` it is `@developer → @doc-writer → @code-reviewer → @verifier` (`@test-engineer` and `@security-reviewer` are omitted; documentation is never skipped). `@architect` owns the design approval before it and validation/archive after it. Only acceptance-blocking findings — a `CRITICAL`, or a `WARNING` linked to an acceptance criterion or scenario — consume a round and block archive while open; a `SUGGESTION`, a documentation or ledger bookkeeping correction, or a pre-existing issue outside the change's scope is recorded with its disposition and never consumes a round. The allowance is declared per change in its `.openspec.yaml` (`correction_rounds`, default three) and is a correction allowance, not the orchestrator's agent-retry limit. A declared value that is not a positive integer fails closed before any agent runs.

## Flow diagram

```mermaid
flowchart TD
    A["@architect prepares the change and obtains one approval"] --> B{"UI/UX requirements?"}
    B -->|"yes"| C["@ux-designer"]
    B -->|"no"| D["@developer implements"]
    C --> D
    D --> E{"Pipeline profile"}
    E -->|"lite"| F["@doc-writer"]
    E -->|"standard / strict"| G["[@test-engineer ∥ @doc-writer]"]
    F --> H{"Pre-review phase PASS?"}
    G --> H
    H -->|"no"| I["Correction bundle to @developer"]
    I --> D
    H -->|"yes"| J["Parallel reviews and independent verification"]
    J --> K{"All gates PASS?"}
    K -->|"no"| I
    K -->|"yes"| L["@architect closes Evidencia, validates and archives"]
```


## Orchestrator gates, context bundles, and pipeline profiles

`scripts/orchestrate.mjs` runs the sequence automatically. Each agent gate is incremental and auditable: per-invocation telemetry in `.run.json`, a SHA-256 fingerprint (base_ref + diff + docs/specs + agent definition + model + bundle version) that skips a `PASS` gate whose inputs are unchanged, a diff artifact at `.opencode/run/<change>/change.diff`, and a ledger gate that blocks archive on any open `CRITICAL`/`WARNING` row in `tasks.md`. A transport failure (exit≠0, no verdict artifact) retries once; a verdict `FAIL` never blind-retries and routes its findings to `@developer`. `[code-reviewer ∥ security-reviewer ∥ verifier]` run in parallel and a sibling failure never kills the others.

Before each agent runs, the orchestrator writes a role-scoped context bundle (≤ 60 KB) to `.opencode/run/<change>/<agent>-bundle.md` and passes its path in the invocation message (`Context bundle: <path>. Read it first.`); the agent reads that bundle instead of re-reading the repository, and writes its verdict JSON to `.opencode/run/<change>/<agent>-verdict.json`. `@repo-scout` output is cached per HEAD under `.opencode/cache/scout-<HEAD>.md`.

The pipeline profile is declared per change in its `.openspec.yaml` (`x-pipeline`, default `standard`; risk globs in `x-risk_globs`). `lite` runs `@developer → @doc-writer → @code-reviewer (unified clean-code + security) → @verifier`; `lite` omits `@test-engineer` and `@security-reviewer`, never `@doc-writer`. `standard` and `strict` run `@developer → [@test-engineer ∥ @doc-writer] → [@code-reviewer ∥ @security-reviewer ∥ @verifier]` (gap-filler vs full coverage). A risk-path diff escalates `standard` to `strict` and hard-errors `lite`. Every profile satisfies the same quality gates: the same `@verifier` scenarios and commands, the ledger gate, `openspec validate --strict`, and current `PASS` fingerprints.

## Agent responsibilities and boundaries

### Core workflow

| Agent | Phase and trigger | Responsibilities and output | Does not |
|---|---|---|---|
| **`@architect`** | Leads every change; starts after the request and obtains the one design approval before delegating. | Defines the OpenSpec artifacts and acceptance criteria, delegates each phase with context, consolidates review findings, enforces validation gates, and reports the outcome. It runs by itself only its cheap loop commands — the OpenSpec CLI (`openspec validate/list/show/new/archive`), read-only git inspection (`git status/diff/log/show`) and trivial file inspection (`ls`, `pwd`, `cat`, `head`, `tail`, `wc`, `echo`) — and delegates the project's heavy commands (test suites, builds, linters, type-checkers, analysis tooling and project scripts, whether named or not) to `@developer` in a single read-only run-and-report instruction: run exactly that command, report the raw output verbatim, change no file, and do not continue the work the command reveals. It never delegates a command to the user, and keeps read-only database reviews on its own model under the `architect-database-review` rules. It uses OpenSpec first in every session: runs the preflight before any inspection, search or delegation, loads and declares the matching OpenSpec skill before guiding specification or design, and reports spec and change state only from the OpenSpec CLI (`openspec list`, `openspec list --specs`, `openspec show`, `openspec status`, `openspec validate`), while keeping direct file reads for code inspection and artifact content work. It edits only the process record: `openspec/**`, `AGENTS.md`, `opencode/agents/*`, `.opencode/agents/*`, `README.md` and `docs/**`; shell is an execution channel, never an editing route. Every question to the user goes through the OpenCode `question` menu — selectable options where they exist, free-form answer always available — asked together in one call, never as numbered text in chat; subagents route questions through the architect. This changes only the question channel: one design approval, no intermediate approvals. | Implement source changes. Tests, application source and scripts/** go to @developer via a tasks.md row. It alone archives, and only after the required quality, verification, and validation gates pass. |
| **`@developer`** | Implementation, after design approval and any conditional UI-design phase. | Implements the approved tasks, uses conditional RED/GREEN test-first for observable behavior where a practical high-value deterministic black-box test exists, runs applicable checks, and reports completion or the reason a test was not appropriate. | Add brittle tests of internals or exact prompt wording, or skip applicable checks. |
| **`@test-engineer`** | Sequential test phase after implementation and before both parallel reviews. | Inspects existing tests against every OpenSpec scenario, reuses adequate developer-authored tests, writes only missing high-value scenario/edge-case coverage, runs the permitted test commands after adding or changing a test, and reports the observed result; reports each scenario as adequately covered, covered by a useful new test, or not meaningfully testable with a rationale. | Duplicate adequate tests, force low-value tests, modify the implementation, or change the workflow order. |
| **`@doc-writer`** | Documentation phase after `@developer` in every profile (`lite`, `standard`, `strict`). Concurrent with `@test-engineer` in `standard`/`strict`; serial before reviews in `lite` — `lite` omits only `@test-engineer` and `@security-reviewer`, never `@doc-writer`. | Writes only under `docs/**`: a usage guide per touched capability (five-part standard in `docs/README.md`), the curated command reference via `docs:commands`, and Mermaid flow diagrams. Leaves `## Evidencia` as `Pendiente de verificación independiente.`; never claims a verification result. | Edit implementation source, tests, agent definitions, `openspec/`, configuration, or anything outside `docs/**`; claim PASS/FAIL/UNVERIFIABLE. |
| **`@code-reviewer`** | First parallel review, after `@test-engineer` succeeds. | Reviews the diff against the change, correctness, maintainability, and high-ROI test coverage; returns approval or severity-tagged, actionable change requests. It may run permitted test commands as a review sanity check. | Modify files, make implementation decisions outside the approved scope, or archive the change. |
| **`@security-reviewer`** | Runs in parallel with `@code-reviewer` after `@test-engineer` succeeds. | Evaluates the diff against the repository's 12 security criteria and returns approval or severity-tagged findings with locations. | Modify code, perform implementation, or archive the change. |
| **`@verifier`** | Independent verification after the test-engineer and both parallel reviews succeed. | Runs declared, permitted project checks and returns PASS/FAIL/UNVERIFIABLE evidence for each spec scenario and requirement. | Edit or create files, install dependencies, mutate shared state, or approve/archive on behalf of the architect. |

### Conditional UI phase

| Agent | Phase and trigger | Responsibilities and output | Does not |
|---|---|---|---|
| **`@ux-designer`** | Before implementation only when the change has UI/UX requirements. | Reviews UX completeness, consistency, and accessibility; provides ASCII wireframes, design tokens, component specifications, and/or review findings as relevant. | Edit code or run unrestricted shell commands; it is not a mandatory stage for non-UI changes. |

### Optional support agents

These read-only agents can be called when useful. They are not required pipeline stages and do not replace any quality gate.

| Agent | Phase and trigger | Responsibilities and output | Does not |
|---|---|---|---|
| **`@repo-scout`** | Optional discovery when the repository or its conventions are unfamiliar. | Reports the detected stack, repository conventions, commands, structure, and relevant open questions from repository evidence. | Modify files, install dependencies, use network access, or recommend speculative changes. |
| **`@diff-summarizer`** | Optional orientation when a change set or diff is large or hard to scan. | Reads the actual diff and returns a terse per-file/group summary with risk hotspots or signs of incompleteness. | Modify files, propose fixes, or conduct a style review. |

## Findings and corrections

After a quality phase, `@architect` sends one consolidated, traceable correction bundle to `@developer` and maintains the findings ledger in the change's `tasks.md`. Each correction round repeats `@test-engineer`, then both parallel reviewers; the verifier runs only after all quality agents succeed. A verifier failure is included in a later correction bundle when a round remains. When the declared allowance is spent with acceptance-blocking findings still open, stop, show the ledger to the user, and do not archive. Stop the same way, whatever the allowance, when a resolved finding returns without new evidence or when the developer and a reviewer cannot agree on the same finding. After a behaviour-preserving correction (comments, documentation or ledger evidence), have the finding's source agent confirm closure and re-run the affected checks instead of restarting the full sequence; a correction that changes behaviour, tests or specifications restarts the entire sequence.

## Source of truth

The installed prompts in `opencode/agents/`, the current OpenSpec change, `AGENTS.md`, and the applicable OpenSpec specs define exact permissions and gates. When this overview and those sources differ, follow the authoritative prompt and spec. The broader project documentation is Spanish by default; this guide is in English at the user's explicit request for this individual document.

## Optional per-project model routing

### Interactive model selector

`npx openspec-multiagent init` installs the TUI plugin once under the user's global OpenCode plugin directory: `$XDG_CONFIG_HOME/opencode/plugins/agent-models/`, or the default OpenCode config directory (`~/.config/opencode` on macOS/Linux, `%APPDATA%/opencode` on Windows). Re-running initialization skips an existing global copy. OpenCode discovers this plugin across projects, so initialization does not create a project-local `.opencode/plugins/agent-models/` copy. This toolkit checkout also uses the global selector and does not include a project-local copy.

The standalone installer uses the same destination. Run these commands from any project to preview, install, or explicitly refresh the global copy:

```bash
npx --yes --package=github:aortizsm/openspec-multiagent openspec-multiagent-install-agent-models --dry-run
npx --yes --package=github:aortizsm/openspec-multiagent openspec-multiagent-install-agent-models
npx --yes --package=github:aortizsm/openspec-multiagent openspec-multiagent-install-agent-models --force
```

The installer does not edit the user's global `opencode.json` or `cli.json`, and intentionally leaves older project-local copies untouched. Removing the duplicate from this toolkit checkout does not remove copies in other target projects; those remain user-managed. If `.opencode/plugins/agent-models/` in a target project is known to be a toolkit-managed copy, inspect it and remove it manually only after confirming it contains no custom files or edits:

```bash
# From the target project, only after confirming this copy has no custom files or edits:
rm -rf .opencode/plugins/agent-models
```

Never remove an uncertain or customized directory.

In any project, run `/agent-models` in OpenCode to view the bundled roles and their current assignments, including configured model IDs that are not currently available.

The selector refreshes OpenCode's model catalog for the active project location and offers only models available to `/models`. For a subagent, it also offers the model's available variants and `Default (no variant)`. `@architect` offers models without variants because the root project `model` setting does not persist one.

For safety, project config is limited to 1 MiB and 64 nesting levels; catalogs are limited to 2,000 models and each model to 256 variants. Exceeding a limit displays an error and leaves the assignment unchanged.

Subagent assignments are written to `agents.<id>.model`. Existing OpenCode model selectors in string or object form are displayed; a replacement is saved as a validated `provider/model[#variant]` string. Selecting `@architect` requires explicit confirmation and sets the project root `model`, which applies to all primary agents in newly created sessions; an already-open session keeps its selected model. The globally installed selector reads the model catalog at the active project location and writes only that project's effective recognized configuration, preserving unrelated JSONC settings/comments. If no recognized config exists, it creates `.opencode/opencode.jsonc`. Assignments are never stored in user-level configuration, so projects remain independent. Escape or cancel at any point before saving leaves configuration unchanged. An empty or unavailable catalog, invalid config, or write failure is reported without a success message or partial config write.

If multiple recognized configs exist, the selector updates the project file OpenCode merges last: `.opencode/` configs override project-root configs; within `.opencode/`, `opencode.jsonc` follows `opencode.json`, while at project root `opencode.json` follows `opencode.jsonc`.

The GitHub package source works without publishing or changing the package's `private` setting. Existing global plugin copies are skipped unless `--force` is supplied; `--dry-run` shows the global target without writing.

Race-resistant plugin installation and model persistence use Linux `/proc/self/fd` descriptor-relative operations. On platforms without this facility, installation fails without copying the global plugin, and selection fails without changing project configuration.

The repository-root file `opencode.models.example.jsonc` is a copyable example, not an active OpenCode config. OpenCode discovers project configuration under `opencode.json`/`opencode.jsonc` or `.opencode/opencode.json`/`.opencode/opencode.jsonc`; it does not load the example filename. From the repository root, copy it into the target project using either supported path:

```bash
cp opencode.models.example.jsonc /path/to/target-project/opencode.jsonc
# Or:
mkdir -p /path/to/target-project/.opencode
cp opencode.models.example.jsonc /path/to/target-project/.opencode/opencode.jsonc
```

The template's root `model` is the default for new primary sessions. It uses `opencode-go/mimo-v2.6-flash`, so a new primary `@architect` session starts with MiMo unless the session already has a model selected. Root defaults do not replace a model already selected for an existing session.

The eight subagent overrides are:

| Agent IDs | Model |
|---|---|
| `developer`, `test-engineer`, `verifier`, `ux-designer`, `repo-scout`, `diff-summarizer` | `opencode-go/mimo-v2.6-flash` |
| `code-reviewer`, `security-reviewer` | `opencode-go/glm-5.3-flash` |

The `agents.<id>.model` entries add model overrides to the installed agents. They do not replace globally installed prompt text or permissions. The `@architect` role is the primary session, not a subagent entry; set or select its model with the root default/session selection.

Connect provider access separately in OpenCode with `/connect`, choose OpenCode Go, and use `/models` to confirm the model IDs are available. The example contains no provider credentials. OpenCode Go usage limits are tracked per model, and included limits vary by model rather than forming a shared global cap. Enabling Extra Usage may permit additional pay-as-you-go charges after included limits are reached; this template imposes no global spending cap. Check the [current Go usage and billing terms](https://opencode.ai/docs/console/go/) before enabling Extra Usage.

For configuration discovery and model merging, see OpenCode's [configuration](https://opencode.ai/docs/config/), [agents](https://opencode.ai/docs/agents/), [models](https://opencode.ai/docs/models/), and [provider connection](https://opencode.ai/docs/providers/) documentation.
