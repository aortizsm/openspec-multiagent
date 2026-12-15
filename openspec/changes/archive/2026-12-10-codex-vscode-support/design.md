# Design

## status

Ready for user approval. No implementation or quality agents have started.

## executive_summary

Add a per-project host choice to `init` and preserve OpenCode as the backward-compatible default. For Codex, install OpenSpec skills, a workflow skill, and project-scoped custom agents so the Codex VS Code chat can drive the same quality lifecycle using native subagents.

## artifacts

- `proposal.md`
- `specs/codex-vscode-support/spec.md`
- `specs/setup-wizard/spec.md`
- `specs/multiagent-workflow/spec.md`
- `design.md`
- `tasks.md`

## risks

- Codex reviewers inherit the parent chat's permission mode; their read-only boundary is instructional rather than an independent sandbox.
- The Codex path does not provide equivalents for OpenCode-only plugins and optional MCP installers.
- Codex IDE integration must be validated against its project-skill and custom-agent discovery behavior; an interactive VS Code session may not be available in CI.

## next_recommended

Request approval for this design. After approval, delegate the implementation through the Codex support change tasks, then run the required documentation, review, security, and verification gates.

## Context

See `proposal.md` for motivation and scope. The target-project initializer in `scripts/init.mjs` currently runs `openspec init --tools opencode`, copies OpenCode agent files, and installs OpenCode-specific global plugins and MCP configuration. `scripts/orchestrate.mjs` launches agents through `opencode run`; it remains specific to OpenCode.

The current OpenSpec CLI exposes `codex` as a supported `--tools` value. Codex VS Code supports project instructions, project-scoped custom agent definitions, skills, and subagent delegation. Codex subagents inherit the parent's permission mode; custom instructions do not establish an independent read-only sandbox.

The worktree already contains unrelated edits in `.opencode/opencode.jsonc` and `docs/changes/2026-12-07-architect-asks-execution-mode.md`. They predate this change and must remain untouched and be identified as baseline edits during review.

## Goals / Non-Goals

**Goals:**

- Let interactive project initialization select OpenCode or Codex and let scripts select it explicitly with `--host`.
- Preserve OpenCode behavior and default non-interactive runs to OpenCode.
- Make the OpenSpec multi-agent workflow available from the Codex VS Code chat through project-local skill and agent files.
- Keep Codex setup project-scoped, additive, and non-destructive.
- Preserve the existing approval and quality lifecycle while adapting questions to normal chat interaction.

**Non-Goals:**

- Port `scripts/orchestrate.mjs` to Codex CLI or implement a second external runner; Codex chat is the selected entry point.
- Install the Codex VS Code extension, change `CODEX_HOME`, or write user-global Codex configuration.
- Recreate OpenCode's model selector, progress-notification plugin, or OpenCode-targeted MCP integrations for Codex.
- Change the existing OpenCode host setup or remove files belonging to a previously initialized host.

## Decisions

### D1. Host selection belongs to target-project initialization

Add `--host opencode|codex` to `npx openspec-multiagent init`. An interactive run without the flag offers the two choices. A non-interactive run without it keeps OpenCode as the default so existing scripts remain compatible. Reject an invalid host before writing files.

**Alternative considered:** selecting a host during toolkit-repository setup. Rejected because `init` runs in the target project and different projects on one machine can use different hosts.

### D2. Codex setup uses native project-scoped surfaces

For the Codex choice, initialize OpenSpec with its Codex tool integration, install specialist definitions under `.codex/agents/`, and install the workflow skill under `.agents/skills/openspec-multiagent/`. Keep source files in a dedicated `codex/` tree. Do not modify `AGENTS.md`, Codex home, or other user-global files; do not overwrite or delete existing host files. The user installs and signs into the VS Code extension separately.

The installer skips OpenCode-only plugin and MCP setup for the Codex choice. The existing OpenCode branch continues to use its current setup.

**Alternative considered:** adapting every OpenCode plugin and MCP installer to Codex. Rejected for this change because those helpers are not required to run the core workflow and would expand the compatibility surface substantially.

### D3. The Codex chat is the workflow driver

The installed skill instructs the primary Codex chat to act as the architect: complete discovery and design, ask for the existing single explicit design approval, then delegate specialist phases to project custom agents in the specified order. Codex prompts use clear conversational choices instead of the OpenCode-only `question` tool. The existing Node orchestrator remains OpenCode-specific.

**Alternative considered:** starting the Codex workflow through a terminal command and separate `codex exec` processes. Rejected because the user selected the VS Code chat as the entry point.

### D4. Preserve the review boundary honestly

Codex custom-agent instructions mark reviewers and verifier as read-only, but the setup guide and agent instructions explicitly state that Codex subagents inherit the parent's permission mode and do not receive a separate read-only sandbox. OpenCode keeps its current technical permission configuration.

**Alternative considered:** claim parity with OpenCode per-agent permissions. Rejected because the Codex permission model does not support that distinction for subagents in this workflow.

### D5. Keep host installation additive

Selecting a host adds its files and does not remove files for the other host. Re-running initialization can add the other host without destroying existing setup. Existing target files are preserved and reported rather than silently overwritten.

**Alternative considered:** make host choices mutually exclusive by deleting the previous host's files. Rejected because the installer cannot safely distinguish toolkit-managed files from user edits.

### D6. Keep Codex role sources separately verifiable

Codex TOML agent definitions and the Codex workflow skill are maintained as host-specific source files. Checks verify that the required role set is present and that the installer copies those sources without drift; OpenCode's existing source-of-truth contract remains unchanged.

**Alternative considered:** generate Codex TOML from OpenCode Markdown frontmatter. Rejected because the platforms have different agent schemas and permission semantics, so a generator would add translation logic without eliminating platform-specific prompt content.

## Risks / Trade-offs

- **Reviewers can technically write in Codex →** State the limitation in setup documentation; instruct reviewers not to edit; users select an appropriate parent permission mode. Do not claim independent sandbox enforcement.
- **A user's Codex extension may not be installed →** The initializer does not install editor extensions; it reports the prerequisite and the Codex setup guide gives the extension-install step.
- **Codex agent or skill files may conflict with user files →** Use project-local files, preserve existing files, and report skipped conflicts; never modify global Codex files.
- **Codex's skill and agent formats may evolve →** Keep the integration small and validate generated/installable files with project checks; use the official Codex layout.
- **Some existing setup helpers are unavailable in Codex →** Document those as OpenCode-only; they are outside the core Codex workflow contract.
- **CI cannot exercise the VS Code chat UI →** Verify host selection, file installation, and workflow assets automatically; report live IDE interaction as unavailable unless an IDE integration environment is provided.

## Migration Plan

Existing commands without `--host` retain OpenCode behavior. Users can choose Codex interactively or pass `--host codex`; this adds project-local files and does not alter prior OpenCode setup. To revert, users can remove the Codex files created by this setup after checking that they contain no personal edits; the installer does not automatically delete them.

## Open Questions

None. The remaining editor-runtime limitation is documented and accepted in the specification.
