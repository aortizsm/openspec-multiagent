# Proposal

## Intent

Reduce the expensive OpenCode `@architect` model's exposure to routine command execution by delegating eligible ad hoc, read-only commands to one reusable command-runner agent, available in OpenCode and Codex.

## Why

The architect currently receives command output directly for its routine shell work. A narrowly scoped on-demand runner can return a short result and keep full output in a retrievable runtime log, while leaving expensive project checks and the established quality pipeline with their existing owners.

## What Changes

- Add one on-demand command-runner agent for non-heavy, read-only commands; do not add it as a required phase in any quality profile.
- Have the architect provide the exact command, working directory, purpose, and expected signal. The runner executes only that command, performs no repairs or source edits, and returns a concise result with a log reference.
- Retain full stdout/stderr in an ignored per-change runtime log for retrieval only when the architect needs evidence.
- Ensure project setup ignores the runtime-log directory without overwriting existing `.gitignore` content.
- Keep heavy project commands (tests, builds, linters, type checks, analysis, and project scripts) delegated to `@developer` with raw output verbatim. Keep read-only database reviews, preflight, OpenSpec change creation, and archive under their existing architect ownership.
- Install the agent for both OpenCode and Codex. OpenCode shell permissions restrict the command-runner to eligible commands; Codex instructions disclose that subagents inherit the parent permission mode and are not independently sandboxed.
- Make the new role available for per-agent model selection/configuration, with a low-cost mapping only in the inactive example; do not change the user's active architect model or project assignment.
- Keep the current developer, test-engineer, doc-writer, reviewer, verifier, and quality-gate responsibilities unchanged.

## Capabilities

### New Capabilities

- `delegated-command-execution`: On-demand execution of architect-prepared, eligible read-only commands with concise reporting and retrievable output.

### Modified Capabilities

- `architect-shell-editing`: Route routine eligible shell commands through the command-runner while retaining existing developer, database-review, preflight, and OpenSpec lifecycle boundaries.
- `agent-model-routing`: Include the command-runner in OpenCode's bundled role selector and model template.
- `codex-vscode-support`: Let Codex chat delegate eligible ad hoc commands to the new role and disclose its inherited-permission boundary.
- `codex-global-install`: Include the new Codex role in project and global agent installations.

## Impact

- OpenCode and Codex agent definitions and setup, architect guidance, model-role selection, runtime logs, tests, and Spanish human documentation.
- No changes to the quality pipeline DAG or standard project-command ownership.
- The existing modified and untracked work in the current checkout must be preserved; only files explicitly in this change's scope may be changed or added.
