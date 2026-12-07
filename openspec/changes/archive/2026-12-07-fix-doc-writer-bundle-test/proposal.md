# Proposal

## Intent

Make the `doc-writer` role-bundle regression test deterministic so `npm test` passes on a clean working tree (for example on `main` after the branches are merged), instead of depending on whether the repository happens to have uncommitted changes.

## Why

`tests/context-bundles.test.mjs` covers `buildDocWriterBundle` and asserts that the bundle contains a `### diff` section. But `buildDocWriterBundle` obtains that diff by calling `readGitDiff()`, which runs a bare `git diff` against the real repository (`scripts/lib.mjs:1595`). The bundle only carries a `### diff` section when that ambient `git diff` is non-empty, so:

- On a clean working tree (committed state, exactly what `main` is), `readGitDiff()` returns `""`, the diff section is never added, and the test fails (`14 passed, 1 failed`).
- With any unstaged change present, the same test passes (`15 passed, 0 failed`).

Measured evidence (this repository): clean tree → `readGitDiff().length === 0` and the test fails; adding one unstaged line and re-running → the test passes; restoring the line reproduces the failure. Only this test fails on a clean tree; every other suite passes (154 + 39 + 49 + 18 + 13 + 6 + 12). The defect is inherited from the `docs-writer-agent` / `doc-writer-always-in-flow` work and makes the integrated `main` red on `npm test`.

This is a test-determinism defect, not a production defect: the orchestrator builds the bundle for an uncommitted change, where a working-tree diff exists by construction.

## What Changes

- `scripts/lib.mjs` — `buildDocWriterBundle(changeName, scoutCache, previousFindings)` gains an optional fourth parameter `diff` that defaults to `readGitDiff()`, and uses that parameter instead of calling `readGitDiff()` inline. Production behaviour is unchanged: the orchestrator call site keeps the current default.
- `tests/context-bundles.test.mjs` — the `doc-writer` bundle tests pass a controlled diff explicitly (a non-empty diff where the diff section is asserted, and an empty diff where the absent section is asserted), so they no longer depend on the ambient repository state. The append/presence and budget-trimming assertions stay.

## Capabilities

No spec-level behaviour changes: production output is identical (the default is still the working-tree `git diff`). `skip_specs: true` is declared in `.openspec.yaml`.

## Impact

- `scripts/lib.mjs` — `buildDocWriterBundle` signature (additive, backward-compatible optional parameter).
- `tests/context-bundles.test.mjs` — deterministic doc-writer bundle tests.
- No spec, no permission, no configuration and no runtime-behaviour change.
