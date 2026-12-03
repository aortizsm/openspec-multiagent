# Spec Delta

## MODIFIED Requirements

### Requirement: Profile-specific DAG composition
Each profile MUST compose the agent DAG it defines: `lite` runs `developer` → `code-reviewer` (unified clean-code and security checklist) → `verifier` and MUST NOT invoke `test-engineer`, `doc-writer`, or `security-reviewer`; `standard` runs `developer` → `[test-engineer ∥ doc-writer]` → `[code-reviewer ∥ security-reviewer ∥ verifier]`; `strict` runs `developer` → `[test-engineer ∥ doc-writer]` → `[code-reviewer ∥ security-reviewer ∥ verifier]`.

#### Scenario: lite profile runs developer → code-reviewer → verifier
- **WHEN** the effective profile is `lite`
- **THEN** the agent order is `developer` → `code-reviewer` → `verifier`
- **THEN** `code-reviewer` runs a unified clean-code and security checklist (single reviewer)
- **THEN** `test-engineer`, `doc-writer`, and `security-reviewer` are not invoked

#### Scenario: standard profile runs developer → test-engineer(gap-filler) → parallel reviewers+verifier
- **WHEN** the effective profile is `standard`
- **THEN** `test-engineer` (mode: gap-filler) and `doc-writer` run concurrently after `developer`
- **THEN** `[code-reviewer ∥ security-reviewer ∥ verifier]` starts only after both complete
- **THEN** `test-engineer` only fills gaps per the coverage map
- **THEN** when the coverage map is complete and `test-engineer` is omitted, `doc-writer` still runs

#### Scenario: strict profile runs developer → test-engineer(full) → parallel reviewers+verifier
- **WHEN** the effective profile is `strict`
- **THEN** `test-engineer` (mode: full) and `doc-writer` run concurrently after `developer`
- **THEN** `[code-reviewer ∥ security-reviewer ∥ verifier]` starts only after both complete
- **THEN** `test-engineer` writes full scenario coverage (not just gaps)
