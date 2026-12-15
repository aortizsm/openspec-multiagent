# Design

## status

Approved for implementation; quality and archive gates remain pending.

## executive_summary

Make installation choices for OpenCode and Codex clear from one prominent section in the setup guide. Distinguish toolkit prerequisites, per-project initialization, and user-global agent installation with exact commands, destinations, and effects.

## artifacts

- `proposal.md` — motivation and documentation scope.
- `design.md` — this approach to the installation decision section.
- `tasks.md` — doc-writer work, validation, and closure checklist.
- No spec delta: `.openspec.yaml` sets `skip_specs: true` because installation behavior does not change.

## Context

See `proposal.md` for why the current installation instructions need clarification. Existing docs already describe the underlying operations: `npm run setup`, `npx openspec-multiagent init --host <host>`, and `npx openspec-multiagent install --host <host>`. The change will explain their different scope without modifying scripts or installation behavior.

## Goals / Non-Goals

**Goals:**

- Provide a side-by-side decision section in `docs/guides/setup-wizard.md` that tells a user which command to run for OpenCode or Codex.
- State whether each operation prepares the toolkit, configures one project, or installs agents globally; show exact destination paths and side effects.
- Link to the deeper Codex project/global guides and correct stale references to six agents.
- Keep the docs in Spanish and consistent with the existing command help and scripts.

**Non-Goals:**

- Change `setup`, `init`, or `install` implementation, flags, defaults, or project/global behavior.
- Modify user configuration, agent model assignment, CODEX_HOME, or the quality pipeline.
- Add new guides or change OpenSpec capability requirements.

## Decisions

### Put the decision matrix in the existing setup-wizard guide

Add one prominent section near the start of `setup-wizard.md` with a three-row distinction:

| User goal | Command | Scope |
|---|---|---|
| Prepare this toolkit repository | `npm run setup` | Toolkit prerequisites; not a target project installation |
| Set up one target project | `npx openspec-multiagent init --host opencode` or `--host codex` | Project-local OpenSpec and selected-host files |
| Install reusable agent definitions for the user | `npx openspec-multiagent install --host opencode`, `codex`, or `both` | User-global agent/skill directories; does not initialize any project |

**Alternative considered:** create another standalone guide. Rejected because `setup-wizard.md` is already the documented entry point and the new page would add navigation without new behavior.

### Show host destinations and non-effects explicitly

For OpenCode, distinguish project `.opencode/agents/` from user-global `~/.config/opencode/agents/`. For Codex, distinguish project `.codex/agents/` plus `.agents/skills/openspec-multiagent/` from global `~/.codex/agents/` plus `~/.agents/skills/openspec-multiagent/`. State that global `install` does not initialize a project, `init` does not install Codex VS Code, existing files require `--force` to overwrite, and dry-run does not write.

**Alternative considered:** rely only on the separate Codex guides. Rejected because users first need to choose between project initialization and global agent installation.

### Keep the work documentation-only

Update the setup guide and the related Codex guides only where a cross-link or stale count is necessary; add a change entry and changelog line. Do not edit scripts, tests, model settings, permissions, or source specs.

**Alternative considered:** add a behavior requirement or installer change. Rejected because the installed behavior already meets the desired flow; the gap is how it is explained.

## Risks / Trade-offs

- [Docs repeat or contradict command help] → Derive command names, paths, counts, and flags directly from current scripts and `--help`; keep one canonical decision table and link to detail guides.
- [Global and project paths are confused again] → Label each table row by scope and list concrete destination paths for both hosts.
- [Codex agent count drifts] → State seven in every touched location and verify against `codex/agents/*.toml`.
- [Pre-existing local work is accidentally overwritten] → This checkout is clean on `main`; doc-writer edits only the listed docs and preserves unrelated content.

## Migration Plan

No user migration is needed. Existing commands and install destinations remain unchanged; only the instructions and cross-links become clearer.

## Open Questions

None.

## risks

- Incorrect path or command claims could mislead setup; compare every command and destination to the current script help.
- The existing Codex-specific guide may contain stale “six agents” wording; update all touched references to seven.

## next_recommended

Present the complete documentation design for approval, then delegate the listed documentation edits to @doc-writer.
