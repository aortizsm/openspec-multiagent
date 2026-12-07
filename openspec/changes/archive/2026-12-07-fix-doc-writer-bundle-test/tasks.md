# Tasks — fix-doc-writer-bundle-test

Profile: `standard` (`x-pipeline: standard`). No spec delta (`skip_specs: true`). Correction allowance: 3.

## 1. Production: inject the diff [@developer]

- [x] 1.1 In `scripts/lib.mjs`, change `buildDocWriterBundle(changeName, scoutCache, previousFindings)` to `buildDocWriterBundle(changeName, scoutCache, previousFindings, diff = readGitDiff())` and use the `diff` parameter instead of calling `readGitDiff()` inline (line ~1496). Keep every other line, including the `if (diff.trim().length > 0)` guard and the 60 KB clamp, unchanged.
- [x] 1.2 Do not change any call site: the optional parameter keeps `scripts/orchestrate.mjs` behaviour identical.

## 2. Tests: make the doc-writer bundle test deterministic [@developer]

- [x] 2.1 In `tests/context-bundles.test.mjs`, pass an explicit diff to `lib.buildDocWriterBundle(...)` in the `doc-writer` bundle tests so they never read the ambient repository state:
  - The test that asserts the diff section is present passes a controlled non-empty diff and keeps its assertions (diff section present, guide content ahead of the diff, bundle ≤ 60 KB).
  - Add or adapt a check that passes an empty diff (`""`) and asserts the diff section is absent — the behaviour that used to break on a clean tree.
- [x] 2.2 Keep the other doc-writer bundle tests (touched-capability guide content, no-guide case, large-diff summary) deterministic; do not weaken coverage.
  - The large-diff test previously built a `hugeDiff` fixture but never passed it (using the ambient diff); `@test-engineer` made it inject the fixture and assert the `DIFF SUMMARY` trimming with guide content ahead.

## 3. Validation [@developer]

- [x] 3.1 Run `npm test` and `npm run check`; both green.
- [x] 3.2 Reproduce the previously-failing state: `git add -A` (no unstaged diff) then run `npm test`; it must be green. Restore with `git reset` afterwards. Report the raw output of both runs.
  - Evidence (@architect, staged state): `npm test` exit 0; `context-bundles` 16 passed, 0 failed; unstaged afterwards.

## 4. Independent verification [@verifier]

- [x] 4.1 On a tree with no unstaged diff (`git add -A` state), run `npm test` and `npm run check`; both must pass, including `tests/context-bundles.test.mjs`.
- [x] 4.2 Confirm production behaviour is unchanged: `readGitDiff` default is preserved and `grep -n "buildDocWriterBundle" scripts/orchestrate.mjs` still calls it the same way.

## 5. Documentation [@doc-writer]

- [x] 5.1 No user-visible behaviour changes (test-only fix, production output identical): record the no-entry decision in this `tasks.md` instead of writing a `docs/changes/` entry, per `AGENTS.md`. — `@doc-writer` confirmed no entry and set coverage `not-applicable`; nothing written under `docs/**`.

## 6. Validation gate [@architect]

- [x] 6.1 `openspec validate fix-doc-writer-bundle-test --strict` passes.
- [x] 6.2 `git diff` stays within scope (`scripts/lib.mjs`, `tests/context-bundles.test.mjs`, this change dir).
- [x] 6.3 `npm test` and `npm run check` green, both on the normal tree and on the staged (no unstaged diff) tree.

## Review Findings

Correction round: 0 / 3 (acceptance-blocking findings only consume a round).

| ID | Source | Severity | Linked criterion/scenario | File/location | Requested correction | Status | Evidence |
|----|--------|----------|---------------------------|---------------|----------------------|--------|----------|
| — | @code-reviewer | — | — | — | No findings. APPROVED (deterministic tests, production unchanged, scope clean). | n/a | `npm test` all suites green (307 passed, 0 failed); verdict `code-reviewer-verdict.json`. |
| — | @security-reviewer | — | — | — | No findings. PASS (no new attack surface; `execFileSync('git', ['diff'])` unchanged, fixed argv, no user input). | n/a | 12 criteria evaluated; most N/A; verdict `security-reviewer-verdict.json`. |
| VRF-ENV-001 | @verifier | — | none (environmental, not a defect) | sandbox shell | Verifier could not run the `git add -A` staged-state reproduction (sandbox denied `git add`/`git reset`) → reported UNVERIFIABLE for that one check. | resolved | The targeted clean-tree state was exercised by @architect: `git add -A && npm test` → exit 0 (`context-bundles` 16 passed, 0 failed), unstaged afterwards. Also covered deterministically by the passing empty-diff test (`""` → no `### diff`). No code finding. |
