# codex-vscode-support Specification

## Purpose

Lets a target project select Codex for the VS Code extension and use the toolkit's OpenSpec multi-agent workflow without replacing the existing OpenCode integration.

## Requirements

### Requirement: Codex host setup is project-local
When Codex is selected, initialization SHALL configure OpenSpec for Codex and install the workflow skill and specialist agent definitions in project-scoped Codex locations.

#### Scenario: Codex setup in a project
- **WHEN** initialization runs with the Codex host selected
- **THEN** OpenSpec is initialized for Codex and the workflow skill and specialist agents are available to that project
- **THEN** Codex user-global configuration and files outside the target project are not modified

#### Scenario: Codex IDE extension is not installed
- **WHEN** project initialization completes for Codex
- **THEN** the user is told that the Codex VS Code extension must be installed and signed in separately

### Requirement: Codex chat can run the established workflow
The installed Codex workflow skill SHALL let a user start the established OpenSpec multi-agent lifecycle from a Codex VS Code chat and delegate specialist phases to Codex agents.

#### Scenario: User starts a change from Codex chat
- **WHEN** the user asks Codex VS Code to use the installed multi-agent workflow for a change
- **THEN** the chat follows the project's OpenSpec discovery, design approval, implementation, quality, correction, verification, and archive gates
- **THEN** specialist work is delegated to the installed project agents in the required phase order

#### Scenario: Codex asks for a user decision
- **WHEN** the workflow needs execution-mode selection, a material clarification, or design approval
- **THEN** Codex presents clear conversational choices and accepts a natural-language response without requiring a magic word or an OpenCode-only question tool

### Requirement: Codex agent permission limits are disclosed
Codex specialist instructions SHALL distinguish read-only review roles from implementation roles and SHALL NOT claim that read-only roles have an independent sandbox when Codex agents inherit the parent chat's permission mode.

#### Scenario: Reviewer runs in Codex
- **WHEN** a code, security, or verification reviewer is delegated from Codex chat
- **THEN** its instructions prohibit edits and the setup documentation states that this restriction is instruction-based, not a separate technical sandbox

### Requirement: OpenCode setup remains available
Adding the Codex host SHALL preserve the existing OpenCode setup and its behavior.

#### Scenario: Existing OpenCode installation
- **WHEN** a project initializes or continues using OpenCode
- **THEN** its existing OpenCode agents, skills, plugins, configuration, and workflow remain unchanged by the Codex integration

#### Scenario: Existing host files are present
- **WHEN** a project selects a different host after a previous initialization
- **THEN** initialization adds the selected host's project files without deleting the other host's files

### Requirement: OpenCode-only helpers are not represented as Codex support
The Codex setup SHALL identify OpenCode-specific plugins and services as unsupported by the Codex host path unless a separate Codex integration is implemented.

#### Scenario: Codex host selected
- **WHEN** initialization installs the Codex host
- **THEN** it does not install OpenCode-only model-selection or notification plugins and does not imply those plugins work in Codex VS Code

### Requirement: Codex chat delegates eligible ad hoc commands
The Codex workflow MUST offer the command-runner for architect-prepared, eligible non-heavy read-only commands outside existing quality-agent tasks, without adding it to the required quality pipeline.

#### Scenario: Codex architect needs a routine read-only command
- **WHEN** the primary chat agent needs an eligible repository or OpenSpec inspection command
- **THEN** it delegates the exact command, working directory, purpose, and expected signal to the command-runner
- **THEN** it receives a concise result and a reference to the full runtime log

#### Scenario: Codex command requires a project mutation
- **WHEN** the command may modify project source, tests, docs, configuration, or other tracked state without explicit approval
- **THEN** the command-runner declines execution and reports the concrete blocker

#### Scenario: Codex command-runner permission boundary
- **WHEN** the command-runner is invoked in Codex
- **THEN** its instructions prohibit unapproved project changes, repairs, and command chaining
- **THEN** the workflow discloses that Codex subagents inherit the parent permission mode and are not independently sandboxed

#### Scenario: Existing Codex quality phase owns the command
- **WHEN** a test, build, lint, or verification command is already owned by @developer, @test-engineer, or @verifier
- **THEN** Codex does not invoke command-runner to duplicate it
