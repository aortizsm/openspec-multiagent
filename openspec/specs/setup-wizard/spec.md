# setup-wizard Specification

## Purpose
Ensures the OpenCode setup wizard's input prompts (GITHUB_TOKEN, model selection) do not hang in non-TTY, piped, or post-restart environments.

## Requirements

### Requirement: Setup wizard GITHUB_TOKEN prompt does not hang
The setup wizard's `askText` call for GITHUB_TOKEN SHALL return the fallback value immediately when stdin is unavailable, instead of blocking forever.

#### Scenario: Non-interactive environment
- **WHEN** setup runs in a non-TTY environment with no piped input
- **THEN** `askText` returns the fallback (empty string) and the wizard proceeds to error handling rather than hanging

#### Scenario: Post-restart session
- **WHEN** setup runs after an OpenCode server restart where stdin state is uncertain
- **THEN** `askText` detects the stdin state and either reads available input or falls back without hanging

### Requirement: Model selection degrades gracefully
The interactive model selector SHALL fall back to a non-interactive mode when arrow-key navigation or cursor positioning is not available.

#### Scenario: No cursor save/restore support
- **WHEN** the terminal does not support DECSC/DECRC
- **THEN** `selectModelFromList` uses a simpler number-based or default-selection approach instead of failing silently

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

### Requirement: Project initialization keeps per-project host choice
When initializing a project, the initializer SHALL let the user choose OpenCode or Codex for that project, preserving existing non-interactive behavior.

#### Scenario: Interactive project initialization
- **WHEN** `init` runs interactively without `--host`
- **THEN** it offers OpenCode and Codex and configures the selected host for that project

#### Scenario: Explicit project host option
- **WHEN** `init` runs with `--host opencode` or `--host codex`
- **THEN** it configures the specified host for that project without asking

#### Scenario: Non-interactive initialization defaults to OpenCode
- **WHEN** `init` runs without a TTY and without `--host`
- **THEN** it preserves backward compatibility by selecting OpenCode

#### Scenario: Global installation does not configure a project
- **WHEN** `install --host codex` runs
- **THEN** it installs global Codex assets only and does not create or modify project files

*** End Patch
