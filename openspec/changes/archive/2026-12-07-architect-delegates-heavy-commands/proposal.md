# Proposal

## Intent

Make `@architect` stop paying top-model tokens to run the project's heavy commands: it keeps its own cheap workflow and inspection commands local and delegates the execution of heavy project commands to `@developer` (already routed to a cheaper model) with a single read-only "run and report" instruction.

## Why

The user keeps `@architect` on the most expensive model they can pay for, because that model plans, reviews and drives the loop. But the prompt currently mandates the opposite of a cost boundary: the requirement "El architect ejecuta los comandos propios del proyecto" (added by the archived change `architect-runs-project-commands`) tells the architect to run the project's own commands itself. So every test suite, build, lint and analysis pays top-model tokens on large, noisy command output.

Running a command is neither planning nor implementing, and `@developer` is already routed to a cheaper model. Moving the heavy execution there cuts the cost of the loop while keeping the output the architect needs, and without asking the user to run anything.

## What Changes

- Add a delegation rule to `opencode/agents/architect.md`: the architect runs by itself only its own cheap workflow and inspection commands — the OpenSpec CLI (`openspec validate/list/show/new/archive`), read-only git inspection (`git status/diff/log/show`) and trivial file inspection (`ls`, `pwd`, `cat`, `head`, `tail`, `wc`, `echo`) — and delegates the project's heavy commands (test suites, builds, linters, type-checkers, analysis tooling and project scripts, whether named or not) to `@developer` in one read-only instruction that must return the raw output and change no file.
- Keep the anti-delegation-to-the-user rule and the "no categorical inability" rule unchanged: a command goes to the architect or to `@developer`, never to the user.
- Keep read-only database reviews with the architect: they are small-output evidence gathering governed by their own binding and credential rules, so delegating them would move credentials and safety rules for no real saving.
- Add the matching contract to `opencode/agents/developer.md`: when `@architect` asks it to run a command and report the output, it runs exactly that command, reports the raw output verbatim, and changes no file.
- Modify the `architect-shell-editing` requirement "El architect ejecuta los comandos propios del proyecto" so it states the local/delegated split; the prohibition on a closed read-only allowlist and the non-mutating rules stay.
- Mirror `.opencode/agents/architect.md` and `.opencode/agents/developer.md`, update `AGENTS.md`, `README.md`, `docs/guides/agent-workflow.md`, the change note and the changelog, and update the prompt-contract regressions in `tests/run.mjs`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `architect-shell-editing`: the command-execution requirement changes from "the architect runs all the project's own commands itself" to "the architect runs its own cheap workflow and inspection commands locally and delegates heavy project commands to `@developer`"; the read-only database review rule, the no-user-delegation rule, the closed-allowlist prohibition and the non-mutating rules are preserved.

## Impact

- `opencode/agents/architect.md` and its mirror `.opencode/agents/architect.md` (must stay byte-identical).
- `opencode/agents/developer.md` and its mirror `.opencode/agents/developer.md`.
- `openspec/specs/architect-shell-editing/spec.md` via the change delta.
- `AGENTS.md`, `README.md`, `docs/guides/agent-workflow.md`, `docs/changes/2026-12-07-architect-delegates-heavy-commands.md`, `docs/CHANGELOG.md`.
- `tests/run.mjs` — prompt-contract regressions for both prompts and both copies.
- No permission change (`shell: "*"` is already allowed at the tool layer) and no runtime or orchestrator code change. Model routing is untouched: the user confirms `@developer` already runs on a cheaper model.
