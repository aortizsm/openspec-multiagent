# Design

## status

Ready for user approval. No implementation or quality agents have started.

## executive_summary

Add a one-time global install command (`npx openspec-multiagent install --host opencode|codex|both`) so Codex agents and the OpenSpec workflow skill are available from any project, while per-project `init` keeps letting users choose OpenCode or Codex.

## artifacts

- `proposal.md`
- `specs/codex-global-install/spec.md`
- `specs/setup-wizard/spec.md`
- `design.md`
- `tasks.md`

## risks

- Global Codex agents live under `~/.codex/agents/`; this is a new location compared with per-project `.codex/agents/` and must not delete per-project agents.
- Global skill under `~/.agents/skills/` must be discoverable by Codex in every project.
- Installer must remain dry-run safe and non-overwriting by default.

## next_recommended

Request approval for this design. After approval, delegate implementation: create `scripts/install-global.mjs`, update `scripts/init.mjs` help if needed, add focused tests, update docs, run strict validation and quality gates before archive.

## Context

See `proposal.md` for motivation and scope. The existing per-project Codex installer at `scripts/install-codex.mjs` (from the archived `codex-vscode-support` change) copies TOML agents into target `.codex/agents/` and skill files into target `.agents/skills/openspec-multiagent/`. OpenCode's agent installation uses `scripts/install-agents.mjs` into `$XDG_CONFIG_HOME/opencode/agents`.

This change is additive: per-project `init --host codex` remains unchanged; global install is a separate command.

## Goals / Non-Goals

**Goals:**
- Let users install Codex agents and the workflow skill once per machine via `install --host codex`.
- Let users install OpenCode agents globally via `install --host opencode`.
- Let users install both via `install --host both`.
- Preserve per-project host selection in `init`.
- Never write to `CODEX_HOME` outside intended user-level locations.

**Non-Goals:**
- Change OpenCode host setup or its global model selector.
- Install the Codex VS Code extension or sign in on behalf of the user.
- Change OpenSpec default behavior for projects not using Codex global installation.
- Modify `scripts/orchestrate.mjs`; it remains OpenCode-specific.

## Decisions

### D1. Separate install command from init

Global installation is a separate command (`install`) rather than a flag on `init`, because `init` configures a single project while `install` configures the user home once.

**Alternative considered:** Add `--global-agents` to `init`. Rejected because `init` runs per-project and mixing global install with project setup would be confusing.

### D2. Global agent/skill locations follow conventions

Install Codex custom-agent TOMLs under `~/.codex/agents/` and the workflow skill under `~/.agents/skills/openspec-multiagent/`. Install OpenCode agents under `~/.config/opencode/agents/`. Do not touch `CODEX_HOME` or other user-global configuration.

### D3. Keep host installation additive

Global installation adds files and does not delete per-project agents or other-host files.

## Risks / Trade-offs

- **Global agents may shadow per-project agents** → Document precedence clearly; users can remove global copies if they prefer project-local ones.
- **Codex skill discoverability** → Codex discovers `.agents/skills/` from home; the skill path must match Codex conventions.
- **CI cannot exercise live Codex chat** → Verify installation, file paths, and dry-run automatically; report live IDE interaction as unavailable unless an IDE integration environment is provided.

## Migration Plan

Existing `init --host codex` without `install` retains per-project behavior. Users can run `install --host codex` once per machine to enable global Codex support; later project initializations still work per-project.

## Open Questions

None.