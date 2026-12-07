# Tasks — progress-notifications

Profile: `standard` (`x-pipeline: standard`). Correction allowance: 3.

## 1. Spec delta [@architect]

- [x] 1.1 New capability `progress-notifications` with five ADDED requirements (top-level idle trigger + subagent filter; desktop channel; ntfy mobile channel; best-effort per channel; global availability).

## 2. Plugin modules [@developer]

- [x] 2.1 `opencode/plugins/notify/notify.mjs` — pure logic, no I/O at import time:
  - `resolveNotificationConfig(env)` → `{ desktop, ntfy }` where `desktop` is enabled/disabled and `ntfy` is `{ url, topic }` or `null` (no topic set). Desktop disabled when `OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY` is `off`/`0`/`false`; ntfy `url` from `OPENSPEC_MULTIAGENT_NTFY_URL` default `https://ntfy.sh` with trailing slash trimmed.
  - `shouldNotify(session)` → false when `session.parentID` is set, true otherwise.
  - `buildNotification(session, location)` → `{ title, message }` with a short summary (session title if present, else the project directory name); never includes file contents or secrets.
  - `sendNtfy(config, payload, fetchImpl)` → POST `text/plain` to `<url>/<topic>`; resolves without throwing on any failure (and on a non-OK status logs at most once).
- [x] 2.2 `opencode/plugins/notify/desktop.mjs` — `resolveDesktopCommand(env, isExecutable)` → `notify-send` or `kdialog` argv builder, or `null` when neither is found or desktop is disabled; `sendDesktop(command, payload, exec)` → runs it best-effort. Take the executable check and the exec as injected dependencies so it is testable.
- [x] 2.3 `opencode/plugins/notify/index.js` — V2 server plugin (`Plugin.define({ id: "openspec-multiagent.notify", setup })`) that subscribes to `ctx.event.subscribe({ types: ["session.idle"], signal })`, reads `event.data.sessionID` defensively, fetches the session with `ctx.session.get`, applies `shouldNotify`, and fans out to the desktop and ntfy channels independently and best-effort. Abort the subscription on cleanup. Read `process.env`.
- [x] 2.4 `opencode/plugins/notify/package.json` — same shape as `agent-models`: `name`, `type: module`, `exports` mapping `.` to `./index.js`, `files`, and the `@opencode/plugin` dependency.

## 3. Installer and wiring [@developer]

- [x] 3.1 `scripts/install-notify.mjs` — mirrors `install-agent-models.mjs`: copies the plugin directory to `opencodeConfigDir()/plugins/notify`, supports `--dry-run` and `--force`, validates required files, and never touches `opencode.json` or `cli.json`.
- [x] 3.2 `package.json` — add an `openspec-multiagent-install-notify` bin (and/or a script), matching the existing install-agent-models entry.
- [x] 3.3 `scripts/init.mjs` — install the notify plugin globally alongside the model selector (same non-fatal handling; `--dry-run` aware).

## 4. Tests [@developer]

- [x] 4.1 `tests/notify-plugin.test.mjs` — unit tests with injected exec/fetch (no network, no real notification):
  - no topic → `sendNtfy` receives nothing / is a no-op; a topic → POST to `https://ntfy.sh/<topic>`; custom `OPENSPEC_MULTIAGENT_NTFY_URL` → POST to that base;
  - `shouldNotify` false with `parentID`, true without it;
  - desktop: disabled via env → null command; `notify-send` found → that command; only `kdialog` found → kdialog argv; neither found → null;
  - a rejecting `fetch` and a failing exec do not throw out, and a failing desktop channel does not stop the ntfy send.
- [x] 4.2 Add the test file to the `npm test` chain in `package.json` if the existing pattern lists files explicitly.

## 5. Validation [@developer]

- [x] 5.1 Run `npm test` and `npm run check`; both green. Report raw output.

## 6. Documentation [@doc-writer and @architect]

- [x] 6.1 `docs/guides/progress-notifications.md` — setup: what the desktop channel needs (`notify-send` or `kdialog`; the server has the session bus), how to install/reinstall the plugin, the two ntfy environment variables, how to install the ntfy app and pick a long unguessable topic, the security note, the interaction with OpenCode's native `attention.notifications`, and how to disable either channel.
- [x] 6.2 `docs/changes/2026-12-07-progress-notifications.md` with the six sections; `## Evidencia` = `Pendiente de verificación independiente.`
- [x] 6.3 Add one line to `docs/CHANGELOG.md`.
- [x] 6.4 `README.md` (@architect): document the notify plugin, its channels and environment variables, and point to the guide.

## 7. Independent verification [@verifier]

- [x] 7.1 Run `npm test`, `npm run check`, `openspec validate progress-notifications --strict`; report per-requirement results for the five ADDED requirements and the unit tests.

## 8. Validation gate and rollout [@architect]

- [x] 8.1 `openspec validate progress-notifications --strict` passes.
- [ ] 8.2 `git diff` stays within scope (plugin dir, installer, init, package.json, tests, docs, README, change dir).
- [ ] 8.3 Install the plugin globally (`node scripts/install-notify.mjs --force`) and confirm it lands in the global plugins dir.
- [ ] 8.4 Real delivery check with the user: desktop notification when a turn ends (no env needed) and phone notification once `OPENSPEC_MULTIAGENT_NTFY_TOPIC` is exported and OpenCode restarted. If the topic is not available, record that half as pending for the user.

## Review Findings

Correction round: 0 / 3 (acceptance-blocking findings only consume a round).

| ID | Source | Severity | Linked criterion/scenario | File/location | Requested correction | Status | Evidence |
|----|--------|----------|---------------------------|---------------|----------------------|--------|----------|
| RF-001 | @code-reviewer | SUGGESTION | Clean-code criterion 5 (no empty `catch`) | `opencode/plugins/notify/index.js:26,66,75,80` | Replace empty `catch {}` blocks with error naming + single logging. | resolved | All `catch` blocks pass the error to `logOnce`; notify.mjs exports `logOnce` + `loggedMessages` set; no empty `catch` remains. Verified by re-reading the file and `npm test` 328/0. |
| RF-002 | @code-reviewer | SUGGESTION | Clean-code criterion 4 (DRY) | `opencode/plugins/notify/notify.mjs:7,46-51` and `desktop.mjs:7,40-45` | Extract shared disabled-values constant + enabled/disabled logic used by both files. | resolved | `DESKTOP_DISABLED_VALUES` exported from `notify.mjs` and imported by `desktop.mjs`; `isDesktopEnabled` lives in `notify.mjs`; no duplicated literal or logic. |
| RF-003 | @code-reviewer | SUGGESTION | Clean-code criterion 2 (function length) | `opencode/plugins/notify/index.js:15-86` | Split `setup` into helpers ≤15 lines. | resolved | `setup` wires `runIdleListener`; helpers `runIdleListener`, `handleIdleEvent`, `fetchSession`, `notifyChannels` are all ≤15 lines; `setup` itself is ~4 lines. |
| RF-004 | @code-reviewer | SUGGESTION | Clean-code criterion 8 (one abstraction level) | `opencode/plugins/notify/index.js:19-39,62-78` | Separate low-level calls from domain operations in `setup`. | resolved | Low-level concerns (`new AbortController`, `PATH.split`, `accessSync`, `execFile`, `new Promise`) moved to `desktop.mjs` (`makeIsExecutable`, `makeExecRunner`, `createDesktopSender`) and `notify.mjs` (`logOnce`); `setup` only wires domain helpers. |
| RF-005 | @test-engineer | — | Requirement 5 (global availability) | `scripts/init.mjs:202-218` | Notify-plugin install block was nested inside an exiting `if` (dead code). | resolved | `process.exit(1)` block closed before the notify install; notify install is now a sibling non-fatal block that only `warn`s on failure. Verified by `npm test` 328/0 and `npm run check` READY. |
