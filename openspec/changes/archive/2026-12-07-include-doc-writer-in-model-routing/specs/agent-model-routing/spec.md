# agent-model-routing — Delta

## MODIFIED Requirements

### Requirement: Non-active per-agent model template

The repository MUST provide `opencode.models.example.jsonc` as a non-active template with a primary-session default and explicit provider/model assignments for all bundled subagents. The template MUST contain no credentials and MUST NOT be loaded automatically.

#### Scenario: Recommended mapping covers every bundled agent

- **WHEN** a maintainer inspects the example
- **THEN** its primary-session default is `opencode-go/mimo-v2.6-flash`; all nine subagent IDs are mapped, with MiMo for developer, test-engineer, doc-writer, verifier, ux-designer, repo-scout, and diff-summarizer, and GLM-5.3-Flash for code-reviewer and security-reviewer

#### Scenario: Example remains inactive until copied

- **WHEN** `opencode.models.example.jsonc` remains under that example filename
- **THEN** OpenCode does not load it as project configuration

#### Scenario: Template contains no provider credentials

- **WHEN** the example is inspected
- **THEN** it contains model identifiers only and no API keys, tokens, or other credentials
