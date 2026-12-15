# Spec Delta

## MODIFIED Requirements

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
