# Spec Delta

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Documentation runs in parallel with tests

**Reason**: A profile could disable documentation (`lite`), which contradicts `project-documentation`'s archive gate and left behavior changes archivable without an updated guide.

**Migration**: This requirement is replaced by "Documentation is part of every behavior change", which keeps the concurrency with `@test-engineer` when tests run and removes the profile-based skip.
