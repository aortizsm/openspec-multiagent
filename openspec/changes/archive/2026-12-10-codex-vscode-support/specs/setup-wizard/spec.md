# Spec Delta

## ADDED Requirements

### Requirement: Target project initialization selects a host
The target-project initializer SHALL support OpenCode and Codex host selection while preserving the existing non-interactive default.

#### Scenario: Interactive host selection
- **WHEN** `init` runs interactively without a host option
- **THEN** it offers OpenCode and Codex and configures the selected host

#### Scenario: Explicit host option
- **WHEN** `init` runs with `--host opencode` or `--host codex`
- **THEN** it configures the specified host without asking for that choice

#### Scenario: Non-interactive initialization
- **WHEN** `init` runs without a TTY and without `--host`
- **THEN** it preserves backward compatibility by selecting OpenCode

#### Scenario: Invalid host option
- **WHEN** `init` receives a value other than `opencode` or `codex` for `--host`
- **THEN** it exits with a clear error before modifying the target project

#### Scenario: Dry-run host selection
- **WHEN** `init --host codex --dry-run` runs
- **THEN** it reports the Codex setup actions without writing project or user-global files
