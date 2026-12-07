# Design

## status

Design ready for user approval.

## executive_summary

Remove the ambient-state dependency from the `doc-writer` role-bundle test. `buildDocWriterBundle` gains an optional `diff` parameter defaulting to the current `readGitDiff()`, and the tests pass a controlled diff instead of relying on whatever the working tree happens to contain. Production behaviour is unchanged (the orchestrator keeps the working-tree default), the spec is untouched (`skip_specs: true`), and `npm test` becomes green on a clean tree — the state `main` is in after the branches are merged.

## artifacts

- `proposal.md` — intent, measured evidence, scope and impact.
- `design.md` — decisions, verification strategy and risks.
- `tasks.md` — implementation and validation checklist with owners.
- No spec delta (`skip_specs: true`): production behaviour does not change.

## Context

`scripts/lib.mjs:1496` builds the `doc-writer` role bundle; to add diffs it calls `readGitDiff()` (`scripts/lib.mjs:1595`), which executes a bare `git diff` in the repository root and returns its stdout. `tests/context-bundles.test.mjs` exercises that bundle and asserts a `### diff` section is present. Because the repository keeps the change uncommitted while a workflow runs, the check passes during a live run and fails on a committed, clean tree.

The failure is real and reproducible in this repository: on the clean tree `readGitDiff().length` is `0` and the test reports `14 passed, 1 failed`; adding one unstaged line makes it `15 passed, 0 failed`; restoring the line reproduces the failure. This is the single test that fails on the integrated `main`.

## Goals / Non-Goals

**Goals:**

- `npm test` is green on a clean working tree (no unstaged diff).
- The test still verifies the bundle's diff behaviour (diff section present, guide content ahead of the diff, budget trimming) deterministically.
- Production behaviour is unchanged.

**Non-Goals:**

- Change how the orchestrator builds bundles, or widen `readGitDiff()` to include staged/untracked files. That would alter production behaviour and is out of scope for a test fix.
- Touch any other test or script.

## Decisions

1. **Dependency injection over implicit ambient state.** The function accepts the diff as an optional parameter (`diff = readGitDiff()`), so callers that want the real working-tree diff keep it and the test supplies a fixed one. This is the smallest fix that removes the flakiness without changing the orchestrator.

2. **Keep the production default identical.** `buildDocWriterBundle(changeName, scoutCache, previousFindings)` keeps working unchanged because the new parameter is optional and defaults to the current behaviour. No call site in `scripts/orchestrate.mjs` changes.

3. **Test both branches of the behaviour, not one.** The deterministic tests assert the diff section is present with a controlled non-empty diff (and that guide content precedes it, and the bundle stays within 60 KB), and assert it is absent with an empty diff. That keeps the coverage the fragile test intended while making it state-free.

4. **No spec change.** The `context-bundle` capability requires the bundle to include the change's working-tree `git diff`; the default preserves exactly that. Declaring `skip_specs: true` records that the change is behaviour-preserving.

5. **Deterministic verification.** Verification must reproduce the failing state explicitly: run `npm test` normally, and also run it with everything staged (`git add -A`, no unstaged diff) so the state that used to fail is exercised. Both must be green; the staged index can be restored with `git reset`.

## risks

- [Touching a shared script could break other bundle behaviour] → the change is an optional parameter with the previous default; the full suite (including every other context-bundle test) must stay green.
- [The new tests could over-fit the fix] → they assert both presence with a non-empty diff and absence with an empty diff, and keep the budget and ordering assertions.
- [A reviewer cannot reproduce the clean-tree state mid-change] → the verification step stages everything (`git add -A`) to reproduce a no-unstaged-diff state, then restores it with `git reset`.

## Migration Plan

None. No data, configuration or runtime migration; production output is byte-identical because the default is unchanged.

## next_recommended

Obtain approval, then have `@developer` add the optional `diff` parameter to `buildDocWriterBundle`, make `tests/context-bundles.test.mjs` pass controlled diffs, and run `npm test` and `npm run check` both normally and with everything staged; then run the standard quality phase, verify, and archive.
