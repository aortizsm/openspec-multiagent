# Proposal

## Intent

Let a project choose OpenCode or Codex during initialization, and use the complete OpenSpec multi-agent workflow from the Codex VS Code extension while preserving the existing OpenCode setup.

## Why

The toolkit currently installs OpenCode-specific agent definitions, skills, plugins, and configuration. Users who work in Codex VS Code cannot select that host or use the workflow natively, despite OpenSpec and Codex supporting project-local skills and agents.

## What Changes

- Add a host choice to target-project initialization, with an explicit CLI option and a backward-compatible OpenCode default for non-interactive use.
- Add a Codex project setup that installs OpenSpec's Codex skills, the multi-agent workflow skill, and Codex-native specialist agent definitions without modifying global Codex configuration.
- Make the Codex workflow usable from the VS Code chat and retain its design approval, implementation, test/documentation, review, verification, correction, and archive stages.
- Keep OpenCode setup and its host-specific plugins unchanged. Codex reviewers follow read-only instructions but inherit the parent chat's permission mode; this is documented as a weaker technical boundary than OpenCode's per-agent restrictions.
- Document the host selection, Codex workflow entry point, limitations, and OpenCode-only integrations.

## Capabilities

### New Capabilities

- `codex-vscode-support`: Project-local Codex VS Code setup and use of the multi-agent OpenSpec workflow.

### Modified Capabilities

- `setup-wizard`: Ask for a host when interactively initializing a target project and route setup accordingly.
- `multiagent-workflow`: Support the workflow from Codex chat with native subagents and host-appropriate user interaction.

## Impact

The target-project initializer and agent installation/check scripts; new Codex agent and skill source files; tests for host selection and installation; OpenSpec capability specs; and user documentation. OpenCode remains the default for non-interactive initialization. The Codex path is project-local and does not install or edit Codex user-global files. The existing `scripts/orchestrate.mjs`, OpenCode model selector, notifications, and OpenCode-specific MCP installers remain OpenCode-only.
