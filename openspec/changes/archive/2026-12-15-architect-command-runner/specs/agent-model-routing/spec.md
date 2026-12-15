# Spec Delta

## MODIFIED Requirements

### Requirement: Non-active per-agent model template
The repository MUST provide `opencode.models.example.jsonc` as a non-active template with a primary-session default and explicit provider/model assignments for all bundled subagents. The template MUST contain no credentials and MUST NOT be loaded automatically.

#### Scenario: Recommended mapping covers every bundled agent
- **WHEN** a maintainer inspects the example
- **THEN** its primary-session default is `opencode-go/mimo-v2.6-flash`
- **THEN** all ten subagent IDs are mapped: MiMo for developer, test-engineer, doc-writer, verifier, ux-designer, repo-scout, diff-summarizer, and command-runner; GLM-5.3-Flash for code-reviewer and security-reviewer

#### Scenario: Example remains inactive until copied
- **WHEN** `opencode.models.example.jsonc` remains under that example filename
- **THEN** OpenCode does not load it as project configuration

#### Scenario: Template contains no provider credentials
- **WHEN** the example is inspected
- **THEN** it contains model identifiers only and no API keys, tokens, or other credentials

### Requirement: Project TUI agent model selector
An initialized target project MUST provide an OpenCode TUI selector for assigning models to all bundled agent roles, including the on-demand command-runner.

#### Scenario: Open the selector
- **WHEN** a user invokes `/agent-models` in a project initialized with the multi-agent toolkit
- **THEN** OpenCode displays every bundled agent role, including `@command-runner`, and its current model assignment

#### Scenario: Show an unavailable current assignment
- **WHEN** a bundled role has a configured model that is absent from the current project's available model catalog
- **THEN** the selector still displays the configured model identifier and allows the user to choose an available replacement
