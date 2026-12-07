# documentation-writer Specification

## Purpose
Define a dedicated documentation agent that produces usable reference material — a guide per touched capability, a curated command reference and Mermaid flow diagrams — in parallel with the test phase, and the audit that keeps documentation debt visible.

## Requirements

### Requirement: Dedicated documentation agent

The toolkit MUST provide a `@doc-writer` agent whose writable surface is `docs/**`. It MUST NOT edit implementation source, tests, agent definitions, `openspec/` artifacts, or configuration files.

#### Scenario: Writes documentation only

- **WHEN** `@doc-writer` runs for a change
- **THEN** every file it creates or modifies is under `docs/`
- **THEN** it reports the files it wrote

#### Scenario: Implementation edits are refused

- **WHEN** a change requires a source, test, prompt, or configuration edit to be documented
- **THEN** `@doc-writer` describes the requirement in `docs/` and does not make that edit

### Requirement: Usage guide per touched capability

Every change that alters observable behaviour MUST add or update `docs/guides/<capability>.md` for each capability it touches, in the same diff as that change.

#### Scenario: Touched capability gets a guide

- **WHEN** a change adds or modifies a capability requirement
- **THEN** the diff contains a guide for that capability

#### Scenario: Untouched capabilities are not rewritten

- **WHEN** a capability is not part of the change
- **THEN** its guide is left unchanged

### Requirement: Guide content standard

A capability guide MUST contain: what the capability does, its commands and options with real runnable examples, how to verify it works, common errors with their fix, and a Mermaid flow diagram of its main path.

#### Scenario: Complete guide

- **WHEN** a guide is written or updated
- **THEN** it contains all five parts, with the diagram in Mermaid syntax

#### Scenario: Incomplete guide is corrected

- **WHEN** a guide omits one of the five parts
- **THEN** `@code-reviewer` requests a correction and the change does not archive until it is added

### Requirement: Curated command reference

`npm run docs:commands` MUST regenerate `docs/reference/commands.md` from the scripts' `--help` output and the `package.json` scripts table inside managed markers, and MUST preserve curated content outside those markers.

#### Scenario: Regeneration preserves curation

- **WHEN** the generator runs over a file that contains hand-written examples outside the managed markers
- **THEN** those examples remain unchanged

#### Scenario: New option appears

- **WHEN** a script gains a flag and the generator runs
- **THEN** the generated section contains that flag

### Requirement: Wiki home with generated index

`docs/README.md` MUST be the documentation home: what the project is, where to start, the capability index, the command reference and the change history. The capability index MUST be generated from `docs/guides/*.md` between managed markers by `npm run docs:index`, and each guide MUST start with its capability name as an `#` heading followed by a one-line purpose.

#### Scenario: Index lists every guide

- **WHEN** the index is generated
- **THEN** it links every guide in `docs/guides/` with its one-line purpose

#### Scenario: New guide appears in the index

- **WHEN** a guide is added and `npm run docs:index -- --write` runs
- **THEN** the managed block contains the new guide

#### Scenario: Malformed page is reported

- **WHEN** a guide lacks a leading `#` heading or a one-line purpose
- **THEN** `npm run docs:audit` reports it and the run still exits 0

### Requirement: Documentation debt audit

`npm run docs:audit` MUST list every capability under `openspec/specs/` that has no `docs/guides/<capability>.md`, and MUST exit 0. Missing guides MUST NOT fail `npm test`.

#### Scenario: Missing guides are listed

- **WHEN** a capability has no guide
- **THEN** `docs:audit` prints its name and the run still exits 0

#### Scenario: Audit does not gate the suite

- **WHEN** `npm test` runs while guides are missing
- **THEN** the suite still passes

### Requirement: Documentation failure blocks archive

An open `FAIL` verdict from `@doc-writer` MUST block archive until corrected, and the orchestrator MUST NOT record it as a skip.

#### Scenario: Failure routes to correction

- **WHEN** `@doc-writer` returns `FAIL`
- **THEN** its findings enter the correction bundle and the change is not archived

### Requirement: Documentation is part of every behavior change

Every change that alters behavior, configuration or usage MUST include documentation, in every pipeline profile. The `@architect` MUST invoke `@doc-writer`; a profile MUST NOT disable it. When a change has no observable effect, the architect MUST record that decision in `tasks.md` instead of silently skipping documentation.

#### Scenario: Architect invokes documentation in every profile

- **WHEN** a change alters behavior, configuration or usage
- **THEN** `@architect` invokes `@doc-writer` in `lite`, `standard` and `strict`

#### Scenario: Concurrent with tests when tests run

- **WHEN** `@test-engineer` runs
- **THEN** `@doc-writer` starts at the same time as `@test-engineer`

#### Scenario: Lite still documents

- **WHEN** the effective profile is `lite`
- **THEN** `@test-engineer` and `@security-reviewer` are omitted
- **THEN** `@doc-writer` still runs before the reviews

#### Scenario: No observable effect

- **WHEN** a change has no observable effect
- **THEN** `tasks.md` records the decision to omit documentation

### Requirement: Documentation target is resolved, not guessed

The `@doc-writer` invocation MUST name the capabilities the change touches and MUST include the current content of their existing guides. The agent MUST update `docs/guides/<capability>.md` in place when it exists, and create it with the five-part standard when it does not.

#### Scenario: Existing guide is updated in place

- **WHEN** a change adjusts a capability that already has a guide
- **THEN** the invocation names that capability and includes the guide content
- **THEN** the agent edits the existing file without renaming it or dropping its sections

#### Scenario: Missing guide is created

- **WHEN** a touched capability has no guide
- **THEN** the agent creates `docs/guides/<capability>.md` with the five-part standard

#### Scenario: Removed behavior is pruned

- **WHEN** the diff removes a documented flag, command or behavior
- **THEN** the agent removes or corrects the corresponding text instead of leaving it stale

#### Scenario: Root README is not the agent's surface

- **WHEN** a change alters the user-facing root `README.md`
- **THEN** the documentation task assigns it to `@developer`, because `@doc-writer` writes only under `docs/`

### Requirement: Documentation coverage is declared

The `@doc-writer` verdict MUST include a `coverage` list with one entry per touched capability: `capability`, `guide`, `action` (`updated`, `created`, `not-applicable`) and `reason`. An omission MUST fail the gate.

#### Scenario: Every touched capability is covered

- **WHEN** `@doc-writer` completes
- **THEN** its verdict lists every touched capability with a guide and an action

#### Scenario: Missing coverage fails the gate

- **WHEN** a touched capability has no entry in `coverage`
- **THEN** the gate fails with a finding and the change is not archived
