# Proposal

## Intent

Make the architect's OpenSpec-first behavior enforceable: preflight before any action, the matching skill loaded before guiding, and the OpenSpec CLI as the authoritative source of spec and change state — each as a verifiable spec requirement with contract-test coverage, instead of prompt prose alone.

## Why

The architect prompt already mandates preflight ("Run once, before anything else"), the `openspec-explore`/`openspec-propose` skills, and the OpenSpec CLI as primary path — but these rules exist only as prompt prose. No verifiable spec requirement and no contract test cover them, and a real compliance failure occurred in this repository: the architect skipped preflight, inspected specs with raw `cat`/`ls` instead of `openspec list`/`openspec show`, and only loaded the explore skill after the user called it out. Nothing in the current gates detects or prevents that drift.

## What Changes

- New capability spec `architect-openspec-first` with verifiable requirements:
  - Preflight MUST run before the first inspection, discovery, or delegation action of a session; a failed preflight stops the workflow.
  - The matching OpenSpec skill (`openspec-explore` for ambiguous ideas, `openspec-propose` for clear intent) MUST be loaded before guiding specification or design.
  - The OpenSpec CLI (`openspec list`, `openspec show --type spec`, `openspec status`) MUST be the authoritative source for spec and change state; raw file reads MUST NOT substitute the CLI for state reporting. Direct file reads remain allowed for code and artifact content, per the explore skill.
- Harden `opencode/agents/architect.md`: explicit ordering rule in `A) Preflight` (before ANY inspection, discovery, or delegation) and a CLI-as-state-source rule in `## OpenSpec Guidance`; sync `.opencode/agents/architect.md` byte-identical (existing test enforces identity).
- New `AGENTS.md` section documenting the rule for all sessions (Spanish, per convention).
- Contract regression tests in `tests/run.mjs` asserting the hardened rule text exists in both prompt copies.
- Documentation task per `project-documentation`: `docs/changes/` entry, `docs/CHANGELOG.md` line, guide touch if applicable.
- No permission changes, no runtime/orchestrator code changes.

## Capabilities

### New Capabilities

- `architect-openspec-first`: The architect uses the OpenSpec toolchain first — preflight before any action, skills for explore/propose, and the CLI as the authoritative source of spec and change state.

### Modified Capabilities

None. The `multiagent-workflow` requirement about AGENTS.md documenting the CLI as primary path stays as is; this change adds a new, narrower behavioral rule instead of altering existing requirements.

## Impact

- `opencode/agents/architect.md` and `.opencode/agents/architect.md` — guidance text only; frontmatter and permissions untouched.
- `AGENTS.md` — one new section.
- `tests/run.mjs` — new contract regression group.
- `docs/changes/2026-12-03-architect-openspec-first.md`, `docs/CHANGELOG.md`, `docs/guides/agent-workflow.md` (touch if applicable).
- No `scripts/**`, no orchestrator behavior, no other agent prompts.
