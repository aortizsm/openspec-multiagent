# Spec Delta

## ADDED Requirements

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
