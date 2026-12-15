# codex-global-install Specification

## Purpose
Lets a user install Codex agents and the OpenSpec workflow skill once per machine so every project can use Codex without reinstalling per project.

## Requirements

### Requirement: Codex global installation via install command
When `--host codex` is used with the install command, installation SHALL place all seven Codex custom agents and the workflow skill in user-level Codex locations.

#### Scenario: Global Codex installation
- **WHEN** `install --host codex` runs
- **THEN** seven Codex custom agents are installed into `~/.codex/agents/`
- **THEN** the workflow skill is installed into `~/.agents/skills/openspec-multiagent/`
- **THEN** `CODEX_HOME` is not modified outside these installed locations

#### Scenario: Global Codex installation is dry-run safe
- **WHEN** `install --host codex --dry-run` runs
- **THEN** it reports the actions it would take without writing any files

#### Scenario: Global Codex installation preserves existing files
- **WHEN** `install --host codex` runs and target files already exist
- **THEN** existing files are preserved unless `--force` is given

#### Scenario: Invalid host fails before writes
- **WHEN** `install` receives `--host bogus`
- **THEN** it exits with a clear error before modifying anything

### Requirement: OpenCode global installation via install command
When `--host opencode` is used with the install command, installation SHALL place OpenCode agent definitions in the user-level OpenCode agents directory.

#### Scenario: Global OpenCode installation
- **WHEN** `install --host opencode` runs
- **THEN** OpenCode agent definitions are installed into `~/.config/opencode/agents/`

### Requirement: Both hosts can be installed globally
When `--host both` is used with the install command, installation SHALL set up both OpenCode and Codex globally.

#### Scenario: Global both-host installation
- **WHEN** `install --host both` runs
- **THEN** OpenCode agents and Codex agents/skill are installed globally

*** End Patch
