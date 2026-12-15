# delegated-command-execution Specification

## Purpose

Provides an on-demand runner for architect-prepared, non-heavy read-only commands, returning concise results while retaining full output for later inspection.

## Requirements

### Requirement: Architect delegates eligible ad hoc commands
When the architect needs an eligible ad hoc command outside an existing quality-agent task, it MUST provide the exact command, working directory, purpose, and expected signal to the command-runner instead of running that command directly.

#### Scenario: Routine read-only command is needed
- **WHEN** the architect needs an eligible repository inspection or read-only CLI query outside an existing agent task
- **THEN** it delegates the exact command details to the command-runner
- **THEN** the runner is invoked only on demand, not as a pipeline phase

#### Scenario: A quality agent already owns the command
- **WHEN** a required project check is already assigned to @developer, @test-engineer, or @verifier
- **THEN** the architect does not invoke the command-runner to duplicate that check

### Requirement: Command ownership boundaries remain intact
The command-runner MUST only execute non-heavy read-only commands; heavy project commands MUST remain with @developer, database reviews with @architect, and preflight or OpenSpec change-creation/archive operations with @architect.

#### Scenario: Heavy project command is requested
- **WHEN** the command is a test, build, lint, type check, analysis tool, or project script
- **THEN** the architect delegates it to @developer for one read-only execution and verbatim output
- **THEN** the command-runner does not execute it

#### Scenario: Database review is requested
- **WHEN** the command would perform a read-only database review
- **THEN** @architect uses the configured database client under the database-review safety rules
- **THEN** the command-runner is not used

#### Scenario: Preflight or OpenSpec lifecycle operation is needed
- **WHEN** the architect must check preflight, create a change scaffold, or archive an approved change
- **THEN** @architect performs the required operation and remains accountable for its outcome

### Requirement: Runner executes one approved command without project changes
The command-runner MUST execute only the exact eligible command it receives and MUST NOT chain commands, modify project source or configuration, repair failures, install dependencies, or continue work revealed by the command.

#### Scenario: Eligible command runs safely
- **WHEN** the delegated command is allowed and does not perform an unapproved mutation
- **THEN** the runner executes it once in the specified working directory and records its exit status

#### Scenario: Command is unsupported or may mutate project state
- **WHEN** the command is outside the supported read-only scope or may modify project state
- **THEN** the runner does not execute it and reports the concrete blocker to @architect

#### Scenario: Command fails
- **WHEN** the delegated command exits unsuccessfully
- **THEN** the runner reports the failure without retrying, repairing, or substituting another command

### Requirement: Command result is concise and full output is retrievable
The command-runner MUST return the command, exit status, elapsed time, concise outcome, and a reference to its complete stdout/stderr log; complete output MUST be retrieved only when requested or needed to explain a failure.

#### Scenario: Command succeeds
- **WHEN** the delegated command exits successfully
- **THEN** the runner returns a brief summary and log reference without sending the complete output to @architect

#### Scenario: Command fails
- **WHEN** the delegated command exits unsuccessfully
- **THEN** the runner returns a concise diagnosis and relevant output excerpt with the full-log reference

#### Scenario: Full output is requested
- **WHEN** @architect needs detailed command evidence
- **THEN** it can retrieve the complete output using the reported log reference

#### Scenario: Runtime log is created
- **WHEN** a command-runner log is retained
- **THEN** it is stored in the per-change ignored runtime directory and does not appear as a tracked source change

### Requirement: Host and model boundaries are disclosed
The command-runner MUST be available for OpenCode and Codex and MUST allow a role-specific model assignment without changing the architect model or hardcoding a provider.

#### Scenario: OpenCode runner permissions
- **WHEN** the command-runner is installed for OpenCode
- **THEN** its shell permissions allow only the supported command scope and its file access is limited to runtime logs

#### Scenario: Codex runner permissions
- **WHEN** the command-runner is installed for Codex
- **THEN** its instructions prohibit unapproved project writes and repairs
- **THEN** documentation states that the agent inherits the parent permission mode and has no independent sandbox

#### Scenario: Lower-cost role model is assigned
- **WHEN** a user configures a command-runner model for a host
- **THEN** that assignment is scoped to the command-runner and does not change the architect model

### Requirement: Existing quality pipeline does not require the runner
The command-runner MUST remain an optional on-demand role and MUST NOT change the order or ownership of existing implementation, documentation, testing, review, verification, or archive gates.

#### Scenario: Existing quality profile runs
- **WHEN** the standard, strict, or lite quality pipeline runs
- **THEN** its existing agents and gates remain in their current order
- **THEN** the command-runner is not added as a required phase
