# Spec Delta

## ADDED Requirements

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
