# Design

## status

Design ready for user approval.

## executive_summary

Add a global OpenCode V2 plugin that, when a top-level session goes idle (the agent finished its turn and is waiting), raises a KDE desktop notification and pushes an ntfy message to the phone. It subscribes to the server event `session.idle`, ignores child sessions, picks the desktop notifier from what is installed, reads the ntfy topic from the environment, and treats every channel as best-effort so it can never break a session. It mirrors the existing agent-models plugin (server part, package shape, global installer wired into `init`).

## artifacts

- `proposal.md` — intent, machine evidence, scope and impact.
- `specs/progress-notifications/spec.md` — new capability with five requirements.
- `design.md` — decisions, event mapping, channel selection, verification strategy and risks.
- `tasks.md` — implementation and validation checklist with owners.

## Context

OpenCode V2 loads plugins from `.opencode/plugins/` and from the global plugins directory; the toolkit already ships `agent-models` this way and installs it globally from `init.mjs`. A plugin's server part gets a context (`ctx`) that can `subscribe` to the server's public event stream and read sessions (`ctx.session.get`).

Verified against `https://opencode.ai/docs/openapi.json`: event `session.idle` payload is `{ id, created, type: "session.idle", location, data: { sessionID } }`; `Session.Info` properties include `parentID`.

Verified on the target machine (Debian 13 / KDE):

- `notify-send` is **not** installed; `kdialog`, `gdbus` and `dbus-send` are.
- The OpenCode server process (`opencode serve --service`) has `DBUS_SESSION_BUS_ADDRESS`, `DISPLAY`, `WAYLAND_DISPLAY` and `XDG_RUNTIME_DIR` set, so a plugin running inside it can reach the session bus and raise a real KDE notification.
- The user's `cli.json` already sets `attention.notifications: true`, but OpenCode's native notification is a TUI feature that relies on the terminal supporting the notification escape; a server-side plugin is independent of the terminal.

ntfy.sh is a plain HTTP push service: `POST https://ntfy.sh/<topic>` with a text body notifies the ntfy app subscribed to that topic. Public topics need no account or token.

## Goals / Non-Goals

**Goals:**

- One notification per finished top-level turn, on the desktop and (when configured) on the phone.
- Zero configuration in the repository: the only secret (the ntfy topic) lives in the environment.
- Inert and harmless where a channel is not configured, and never able to break or delay a session.
- Installed globally so it works in every project.

**Non-Goals:**

- Notify on every subagent completion (deliberately filtered out).
- Parse pipeline phases or integrate with the orchestrator.
- Replace OpenCode's native TUI notifications or its sound pack; the two can coexist and the native one can be turned off by the user.
- Support arbitrary channels or a plugin options UI; ntfy plus a desktop notifier is the scope.

## Decisions

1. **Trigger on `session.idle`, filtered to top-level sessions.** This is the event that means "the agent finished and returned control", and the `parentID` filter removes subagent noise. It works identically whether the user drives `@architect` or runs the orchestrator.
2. **Desktop channel via an external notifier command, not the TUI.** The plugin runs in the server, which has the session bus, so `kdialog` (present on the target machine) raises a real KDE notification regardless of the terminal. Command selection is `notify-send` first (portable) then `kdialog`, resolved from `PATH`; absence is a silent no-op.
3. **Mobile channel via ntfy, environment-only config.** `OPENSPEC_MULTIAGENT_NTFY_TOPIC` (required for the channel), `OPENSPEC_MULTIAGENT_NTFY_URL` (optional, default `https://ntfy.sh`). Nothing is written to a repo file, so no secret can be committed.
4. **Each channel is independent and best-effort.** A failing desktop command or a failing HTTP POST is swallowed and logged at most once; a failing channel never prevents the other from being attempted, and nothing propagates into the session.
5. **Disable switches instead of a config file.** The desktop channel is disabled with `OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY=off`; the mobile channel is disabled simply by not setting the topic. With no channel enabled the plugin is inert.
6. **Pure logic in its own modules.** `notify.mjs` holds config resolution, the top-level decision, the message shape and the ntfy send; `desktop.mjs` holds notifier discovery and command construction (both take an injected env/exec so they are testable); `index.js` only wires the plugin context. This is what makes the behaviour unit-testable without a running OpenCode, a network, or a real notification.

## risks

- [An ntfy topic is effectively a password] → it comes from the environment, never from the repository; the docs state that public topics are readable by anyone who knows them, so the topic must be long and unguessable.
- [Double desktop notifications if the native TUI notification also fires] → the native one fires mainly when the terminal is unfocused; the docs describe both and show how to turn the native one off (`attention.notifications: false`) if the user prefers a single source.
- [A notification storm if idle fires often] → only top-level sessions notify: at most one message per finished turn.
- [The server may start before the graphical session] → the desktop channel is best-effort and re-resolved per event, so an early failure never breaks anything and later turns still notify.
- [A failing channel could surface an error in the session] → every send is wrapped; unit tests assert the failure paths resolve without throwing and that one channel's failure does not stop the other.
- [Message content could leak something sensitive] → the notification carries only the session title (or the project directory name) and a fixed label; no file contents, no diffs, no secrets.
- [The event name or payload could differ in another OpenCode version] → taken from the published `openapi.json`; `data.sessionID` is read defensively and the plugin no-ops when it is absent.

## Migration Plan

No data migration. After the change: install the global plugin (`node scripts/install-notify.mjs --force`, or `init` for new setups), export `OPENSPEC_MULTIAGENT_NTFY_TOPIC` in the environment that starts OpenCode, install the ntfy app and subscribe to the topic, then restart OpenCode. Desktop notification works with no environment configuration. Other projects need nothing: the plugin is global.

## next_recommended

Obtain approval, then have `@developer` add the plugin modules, the installer, the `init` wiring, the package script and the tests, run `npm test` and `npm run check`, then run the standard quality phase, verify, archive, install the plugin globally and confirm a real desktop notification (and a phone one with the user's topic).
