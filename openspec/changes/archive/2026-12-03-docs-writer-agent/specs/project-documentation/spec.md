# Spec Delta

## MODIFIED Requirements

### Requirement: Fixed documentation structure

The repository MUST maintain a `docs/` directory with this structure: `docs/CHANGELOG.md` as a chronological index, `docs/changes/YYYY-MM-DD-<change>.md` with one entry per archived change, `docs/guides/<capability>.md` with a usage guide for each capability, and `docs/reference/commands.md` with the curated command reference.

#### Scenario: Archived change has an entry
- **WHEN** a change is archived
- **THEN** `docs/changes/<date>-<change>.md` exists along with a line in `docs/CHANGELOG.md` linking to that entry

#### Scenario: Capability has a guide
- **WHEN** a capability is synchronized to `openspec/specs/`
- **THEN** `docs/guides/<capability>.md` exists or is created to explain how it is used

#### Scenario: Command reference exists
- **WHEN** the toolkit ships a user-facing script
- **THEN** `docs/reference/commands.md` documents it from its `--help` output plus curated examples

### Requirement: Documentation as a change task

When a change alters behavior, configuration, or usage, its `tasks.md` MUST include a documentation task. The task MUST be performed by `@doc-writer` and MUST be part of the same diff as the change.

#### Scenario: User-visible change
- **WHEN** a change adds or modifies an agent, permission, command, or gate
- **THEN** the change includes a documentation task and the corresponding entry in `docs/`

#### Scenario: Invisible change
- **WHEN** a change is an internal refactor with no observable effect
- **THEN** it does not require a changelog entry, but the decision to omit one is recorded in `tasks.md`

#### Scenario: Documentation is not the implementer's task
- **WHEN** a change alters behavior and needs documentation
- **THEN** `@developer` does not write the guide or the change entry, and `@doc-writer` does

## ADDED Requirements

### Requirement: Verification evidence is written after verification

The `## Evidencia` section of a `docs/changes/` entry MUST be written by `@architect` after `@verifier` returns, and MUST cite the observed result. `@doc-writer` MUST NOT state a verification result that has not been observed yet.

#### Scenario: Entry written before verification
- **WHEN** `@doc-writer` writes the change entry before `@verifier` runs
- **THEN** the entry contains the other five sections and no claimed verification result

#### Scenario: Evidence closed by the architect
- **WHEN** `@verifier` returns a verdict
- **THEN** `@architect` writes the observed result into `## Evidencia`
