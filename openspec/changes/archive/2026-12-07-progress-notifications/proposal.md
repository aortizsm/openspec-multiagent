# Proposal

## Intent

Notify the user both on their desktop and on their phone when OpenCode finishes a turn and is waiting for them, by adding a global OpenCode plugin that raises a desktop notification and pushes to ntfy.sh whenever a top-level session goes idle.

## Why

The user runs the architect-driven loop and wants to be told when the agent has finished and needs them, instead of watching the terminal. OpenCode V2 exposes a server event stream to plugins, and `session.idle` fires when a session stops working and returns control to the user — exactly "the agent is waiting for you". A global plugin covers every project the way the existing agent-models plugin does, needs no prompt cooperation, and works whether the user drives `@architect` or the orchestrator.

Two verified facts shape the design:

- Against OpenCode's published `openapi.json`: the `session.idle` event payload is `{ type: "session.idle", data: { sessionID }, location, ... }`, and `Session.Info` carries `parentID`, so child (subagent) sessions can be filtered out and only the top-level hand-back notifies.
- On the user's machine (Debian 13 / KDE): `notify-send` is absent but `kdialog` is installed, and the OpenCode server process has `DBUS_SESSION_BUS_ADDRESS`, `DISPLAY`, `WAYLAND_DISPLAY` and `XDG_RUNTIME_DIR` — so a plugin running in the server can raise a real KDE desktop notification. OpenCode's own TUI notification (`attention.notifications`, already enabled) depends on the terminal supporting the notification escape, which is why it may not be seen.

## What Changes

- Add a new OpenCode plugin under `opencode/plugins/notify/` (V2 plugin API, same shape as `agent-models`): its server part subscribes to `session.idle`, ignores sessions with a `parentID` (subagents), and fans out to every enabled channel.
- Desktop channel: launch the first available of `notify-send` then `kdialog` with the message; no-op when neither is present; disable with `OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY=off`.
- Mobile channel: push to ntfy with `OPENSPEC_MULTIAGENT_NTFY_TOPIC` (required for this channel) and `OPENSPEC_MULTIAGENT_NTFY_URL` (optional, default `https://ntfy.sh`).
- Configuration is environment-only. No credential or topic is stored in the repository, and no channel is enabled by a repo file. With neither a desktop notifier nor an ntfy topic the plugin is a silent no-op.
- Every send is best-effort: a failing channel never throws, never interrupts the session, and does not stop the other channel.
- Add `scripts/install-notify.mjs` (with `--dry-run` / `--force`, mirroring `install-agent-models.mjs`) and wire it into `scripts/init.mjs` so the plugin lands in the user-global OpenCode plugins directory and works in every project.
- Add unit tests for the pure logic (config resolution, top-level filter, desktop command selection, ntfy request shape, failure paths) with an injected exec/`fetch`; no network and no real notification in tests.
- Document the setup (desktop requirements, ntfy app and topic, environment variables, security note) in `README.md` and a new guide.

## Capabilities

### New Capabilities

- `progress-notifications`: notifies on the desktop and optionally to the phone when a top-level OpenCode session goes idle, driven by environment configuration, best-effort, and installed globally so it applies in every project.

### Modified Capabilities

None.

## Impact

- New: `opencode/plugins/notify/` (`index.js`, `notify.mjs`, `desktop.mjs`, `package.json`), `scripts/install-notify.mjs`, `tests/notify-plugin.test.mjs`, `docs/guides/progress-notifications.md`, `docs/changes/2026-12-07-progress-notifications.md`.
- Modified: `scripts/init.mjs` (install the notify plugin alongside the model selector), `package.json` (an `install-notify` bin/script), `README.md` (channels, environment variables and setup), `docs/CHANGELOG.md`.
- `openspec/specs/progress-notifications/spec.md` created at archive.
- No change to agents, prompts, permissions or the orchestrator. No secret is committed; the plugin is inert without a desktop notifier or a topic.
- Takes effect after the plugin is installed globally (via `init` or `scripts/install-notify.mjs --force`) and OpenCode is restarted; the ntfy topic must be exported in the environment that starts OpenCode.
