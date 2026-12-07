# Spec Delta

## ADDED Requirements

### Requirement: Profile DAG composition

Each profile MUST compose the agent DAG it defines: `lite` runs `developer` → `doc-writer` → `code-reviewer` (unified clean-code and security checklist) → `verifier` and MUST NOT invoke `test-engineer` or `security-reviewer`; `standard` runs `developer` → `[test-engineer ∥ doc-writer]` → `[code-reviewer ∥ security-reviewer ∥ verifier]`; `strict` runs `developer` → `[test-engineer ∥ doc-writer]` → `[code-reviewer ∥ security-reviewer ∥ verifier]`. Documentation is never skipped by a profile.

#### Scenario: lite runs documentation without tests

- **WHEN** the effective profile is `lite`
- **THEN** the agent order is `developer` → `doc-writer` → `code-reviewer` → `verifier`
- **THEN** `test-engineer` and `security-reviewer` are not invoked

#### Scenario: standard runs tests and documentation concurrently

- **WHEN** the effective profile is `standard`
- **THEN** `test-engineer` (mode: gap-filler) and `doc-writer` run concurrently after `developer`
- **THEN** `[code-reviewer ∥ security-reviewer ∥ verifier]` starts only after both complete

#### Scenario: strict runs tests and documentation concurrently

- **WHEN** the effective profile is `strict`
- **THEN** `test-engineer` (mode: full) and `doc-writer` run concurrently after `developer`
- **THEN** `[code-reviewer ∥ security-reviewer ∥ verifier]` starts only after both complete

#### Scenario: Coverage skip never drops documentation

- **WHEN** the `standard` profile omits `test-engineer` because the coverage map is complete
- **THEN** `doc-writer` still runs before the parallel reviews

## REMOVED Requirements

### Requirement: Profile-specific DAG composition

**Reason**: Its `lite` composition excluded `doc-writer`, while `project-documentation` forbids archiving a behavior change without documentation. The contradiction is resolved by making documentation mandatory in every profile.

**Migration**: Replaced by "Profile DAG composition", which adds `doc-writer` to `lite` and keeps the concurrent `[test-engineer ∥ doc-writer]` phase for `standard` and `strict`.
