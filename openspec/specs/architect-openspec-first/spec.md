# architect-openspec-first Specification

## Purpose
Define that the architect uses the OpenSpec toolchain first: preflight verification before any other action, the matching OpenSpec skill loaded before guiding specification or design, and the OpenSpec CLI as the authoritative source of spec and change state. The capability makes these ordering rules verifiable instead of prompt prose only.

## Requirements

### Requirement: Preflight before any action

The architect MUST run the OpenSpec preflight once per session, before the first inspection, discovery, or delegation action: verify the CLI is available and >= 1.14.0, verify the `openspec/` root exists, and verify the `openspec-explore` / `openspec-propose` skills load. If any check fails, the architect MUST stop and report the concrete fix to the user, and MUST NOT proceed with ad-hoc file editing as a workaround.

#### Scenario: Preflight precedes inspection

- **WHEN** the architect begins working on any request in a session
- **THEN** the preflight checks run before the first file inspection, codebase search, or subagent delegation

#### Scenario: Preflight failure stops the workflow

- **WHEN** the CLI is missing, is older than 1.14.0, or the skills do not load
- **THEN** the architect stops and tells the user how to fix it (for example `npx openspec-multiagent init` or `npm i -g @fission-ai/openspec@latest`) instead of continuing with ad-hoc reads or edits

### Requirement: Matching skill loaded before guiding

The architect MUST load the matching OpenSpec skill before guiding specification or design work: `openspec-explore` when the idea is ambiguous or requirements are incomplete, `openspec-propose` once the intent is sufficiently clear. The architect MUST state which skill it loaded, or that none was available.

#### Scenario: Exploratory request

- **WHEN** the user brings an ambiguous idea or an incomplete requirement
- **THEN** the architect loads `openspec-explore` before producing analysis, options, or discovery questions

#### Scenario: Transparent skill declaration

- **WHEN** the architect starts guiding specification or design
- **THEN** it declares the loaded skill in its response, or declares that no matching skill was available

### Requirement: CLI is the authoritative state source

For spec and change state — which changes exist, their completion status, which capabilities exist, and the requirements a capability contains — the architect MUST use the OpenSpec CLI (`openspec list`, `openspec list --specs`, `openspec show <id> --type spec`, `openspec status`, `openspec validate`) as the authoritative source. Raw file reads MUST NOT substitute the CLI for state reporting. Reading files directly remains allowed for code inspection and for working with artifact content.

#### Scenario: State reporting comes from the CLI

- **WHEN** the architect reports which changes or specs exist, their status, or what a capability requires
- **THEN** the report derives from OpenSpec CLI output, not from raw `cat`/`ls` reads of `openspec/` files

#### Scenario: Direct reads remain allowed for content work

- **WHEN** the architect needs the full content of a change artifact to edit it or analyze it in detail
- **THEN** it may read the file directly, because that is content work rather than state reporting

### Requirement: Hardened guidance and contract coverage

The hardened rules MUST appear in `opencode/agents/architect.md`; the installed copy `.opencode/agents/architect.md` MUST remain byte-identical to the source; `AGENTS.md` MUST document the rules; and `tests/run.mjs` MUST include a contract regression asserting the hardened rule text exists in both prompt copies. The change MUST NOT modify any agent's permissions.

#### Scenario: Contract regression passes

- **WHEN** `tests/run.mjs` runs after the change
- **THEN** the new assertions find the hardened preflight, skill, and CLI-state-source rule markers in both prompt copies and pass

#### Scenario: Permissions unchanged

- **WHEN** the change diff is compared
- **THEN** no agent file shows modifications in its frontmatter permissions block
