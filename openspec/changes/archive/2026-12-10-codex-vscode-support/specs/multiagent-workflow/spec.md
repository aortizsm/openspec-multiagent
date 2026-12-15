# Spec Delta

## ADDED Requirements

### Requirement: Codex chat drives the approved multi-agent workflow
When the Codex workflow skill is used, the primary chat agent SHALL drive the established OpenSpec workflow and use Codex subagents for specialist work.

#### Scenario: Design approval in Codex chat
- **WHEN** discovery and the complete change design are ready
- **THEN** the primary chat agent presents the design and asks for one explicit approval in natural language before delegating implementation
- **THEN** it does not require an OpenCode `question` tool or a magic approval word

#### Scenario: Standard quality phases in Codex chat
- **WHEN** the approved change enters implementation in the standard or strict profile
- **THEN** the primary agent delegates implementation, then runs test-engineer and doc-writer concurrently, then starts code review, security review, and verification only after both earlier agents complete

#### Scenario: Lite quality phases in Codex chat
- **WHEN** the approved change uses the lite profile
- **THEN** the primary agent delegates implementation, doc-writer, code review, and verification in that order, omitting only test-engineer and security-reviewer

#### Scenario: Blocking review or verification finding
- **WHEN** a delegated reviewer reports an acceptance-blocking finding or the verifier reports FAIL
- **THEN** the primary agent records the evidence, sends a consolidated correction bundle, repeats the required quality phases, and does not archive while a blocking gate remains open
