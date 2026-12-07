#!/usr/bin/env node
// tests/notify-plugin.test.mjs - Unit tests for the progress-notifications plugin
// pure logic. No network, no real notification: exec and fetch are injected.
//   node tests/notify-plugin.test.mjs

import assert from "node:assert/strict";
import {
  resolveNotificationConfig,
  shouldNotify,
  buildNotification,
  sendNtfy,
} from "../opencode/plugins/notify/notify.mjs";
import {
  resolveDesktopCommand,
  buildDesktopArgv,
  sendDesktop,
} from "../opencode/plugins/notify/desktop.mjs";

let passed = 0;
let failed = 0;

async function test(name, runCase) {
  try {
    await runCase();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`  ✗ ${name}`);
    console.log(`      ${error.message}`);
  }
}

function capturingFetch() {
  const calls = [];
  const responses = [];
  return {
    calls,
    responses,
    impl: async (url, opts) => {
      calls.push({ url, opts });
      const response = responses.shift() ?? { ok: true, status: 200 };
      return response;
    },
  };
}

function failingExec() {
  return async (_file, _args) => {
    throw new Error("exec failed");
  };
}

function recordingExec() {
  const calls = [];
  return {
    calls,
    impl: async (file, args) => {
      calls.push([file, args]);
    },
  };
}

// --- resolveNotificationConfig ----------------------------------------------

await test("resolveNotificationConfig: no topic => ntfy null, desktop enabled", () => {
  const config = resolveNotificationConfig({});
  assert.strictEqual(config.ntfy, null);
  assert.strictEqual(config.desktop.enabled, true);
});

await test("resolveNotificationConfig: topic set => ntfy {url, topic}", () => {
  const env = { OPENSPEC_MULTIAGENT_NTFY_TOPIC: "my-topic" };
  const config = resolveNotificationConfig(env);
  assert.deepStrictEqual(config.ntfy, { url: "https://ntfy.sh", topic: "my-topic" });
});

await test("resolveNotificationConfig: custom URL honored and trailing slash trimmed", () => {
  const env = {
    OPENSPEC_MULTIAGENT_NTFY_TOPIC: "topic",
    OPENSPEC_MULTIAGENT_NTFY_URL: "https://example.com/ntfy/",
  };
  const config = resolveNotificationConfig(env);
  assert.deepStrictEqual(config.ntfy, { url: "https://example.com/ntfy", topic: "topic" });
});

await test("resolveNotificationConfig: empty topic => ntfy null", () => {
  const config = resolveNotificationConfig({ OPENSPEC_MULTIAGENT_NTFY_TOPIC: "   " });
  assert.strictEqual(config.ntfy, null);
});

await test("resolveNotificationConfig: desktop disabled by off/0/false (any case)", () => {
  for (const raw of ["off", "0", "false", "OFF", " False "]) {
    const config = resolveNotificationConfig({ OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY: raw });
    assert.strictEqual(config.desktop.enabled, false, `raw=${raw}`);
  }
  const enabled = resolveNotificationConfig({ OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY: "on" });
  assert.strictEqual(enabled.desktop.enabled, true);
});

// --- shouldNotify -----------------------------------------------------------

await test("shouldNotify: false when parentID is set (child session)", () => {
  assert.strictEqual(shouldNotify({ id: "child", parentID: "top" }), false);
});

await test("shouldNotify: true without parentID (top-level session)", () => {
  assert.strictEqual(shouldNotify({ id: "top" }), true);
});

await test("shouldNotify: false for missing or falsy session", () => {
  assert.strictEqual(shouldNotify(null), false);
  assert.strictEqual(shouldNotify(undefined), false);
});

// --- buildNotification ------------------------------------------------------

await test("buildNotification: fixed title and message from session title", () => {
  const emitted = buildNotification({ title: "Review the PR" }, { directory: "/proj" });
  assert.strictEqual(emitted.title, "OpenCode: turno terminado");
  assert.strictEqual(emitted.message, "Review the PR");
});

await test("buildNotification: message falls back to project directory basename", () => {
  const emitted = buildNotification({ id: "top" }, { project: { directory: "/home/user/my-app" } });
  assert.strictEqual(emitted.title, "OpenCode: turno terminado");
  assert.strictEqual(emitted.message, "my-app");
});

await test("buildNotification: message is a single line with no file contents", () => {
  const emitted = buildNotification(
    { title: "Review the PR" },
    { project: { directory: "/home/user/my-app" } },
  );
  assert.ok(typeof emitted.message === "string");
  assert.strictEqual(emitted.message.indexOf("\n"), -1);
  assert.ok(!emitted.message.includes("/home/user/my-app/src/file.txt"));
});

// --- sendNtfy ---------------------------------------------------------------

await test("sendNtfy: rejecting fetch resolves without throwing", async () => {
  const fetchImpl = async () => {
    throw new Error("network down");
  };
  const config = { url: "https://ntfy.sh", topic: "topic" };
  const outcome = await sendNtfy(config, { message: "hi" }, fetchImpl);
  assert.strictEqual(outcome, false);
});

await test("sendNtfy: non-OK status resolves without throwing", async () => {
  const harness = capturingFetch();
  harness.responses.push({ ok: false, status: 500 });
  const config = { url: "https://ntfy.sh", topic: "topic" };
  const outcome = await sendNtfy(config, { message: "hi" }, harness.impl);
  assert.strictEqual(outcome, false);
  assert.strictEqual(harness.calls.length, 1);
});

await test("sendNtfy: missing topic => no fetch call at all", async () => {
  const harness = capturingFetch();
  const outcome = await sendNtfy({ url: "https://ntfy.sh" }, { message: "hi" }, harness.impl);
  assert.strictEqual(outcome, false);
  assert.strictEqual(harness.calls.length, 0);
});

await test("sendNtfy: valid => fetch called with correct URL, method, headers, body", async () => {
  const harness = capturingFetch();
  harness.responses.push({ ok: true, status: 200 });
  const config = { url: "https://ntfy.sh", topic: "my-topic" };
  const outcome = await sendNtfy(config, { message: "turno listo" }, harness.impl);
  assert.strictEqual(outcome, true);
  assert.strictEqual(harness.calls.length, 1);
  const call = harness.calls[0];
  assert.strictEqual(call.url, "https://ntfy.sh/my-topic");
  assert.strictEqual(call.opts.method, "POST");
  assert.strictEqual(call.opts.headers["Content-Type"], "text/plain");
  assert.strictEqual(call.opts.body, "turno listo");
});

await test("sendNtfy: custom URL => POST to <url>/<topic>", async () => {
  const harness = capturingFetch();
  harness.responses.push({ ok: true, status: 200 });
  const config = { url: "https://example.com/ntfy", topic: "custom-topic" };
  const outcome = await sendNtfy(config, { message: "mensaje" }, harness.impl);
  assert.strictEqual(outcome, true);
  assert.strictEqual(harness.calls.length, 1);
  assert.strictEqual(harness.calls[0].url, "https://example.com/ntfy/custom-topic");
});

// --- resolveDesktopCommand --------------------------------------------------

await test("resolveDesktopCommand: desktop disabled => null", () => {
  assert.strictEqual(resolveDesktopCommand({ OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY: "off" }, () => true), null);
});

await test("resolveDesktopCommand: notify-send available => notify-send command", () => {
  const command = resolveDesktopCommand({}, (name) => name === "notify-send");
  assert.strictEqual(command.name, "notify-send");
  assert.deepStrictEqual(command.argv, ["notify-send"]);
});

await test("resolveDesktopCommand: only kdialog available => kdialog command", () => {
  const command = resolveDesktopCommand({}, (name) => name === "kdialog");
  assert.strictEqual(command.name, "kdialog");
  assert.deepStrictEqual(command.argv, ["kdialog", "--passivepopup", "5"]);
});

await test("resolveDesktopCommand: neither available => null", () => {
  assert.strictEqual(resolveDesktopCommand({}, () => false), null);
});

await test("resolveDesktopCommand: both available => notify-send takes precedence", () => {
  const command = resolveDesktopCommand({}, () => true);
  assert.strictEqual(command.name, "notify-send");
  assert.deepStrictEqual(command.argv, ["notify-send"]);
});

// --- buildDesktopArgv -------------------------------------------------------

await test("buildDesktopArgv: notify-send full argv", () => {
  const command = { name: "notify-send", argv: ["notify-send"] };
  assert.deepStrictEqual(buildDesktopArgv(command, "T", "M"), ["notify-send", "T", "M"]);
});

await test("buildDesktopArgv: kdialog full argv", () => {
  const command = { name: "kdialog", argv: ["kdialog", "--passivepopup", "5"] };
  assert.deepStrictEqual(buildDesktopArgv(command, "T", "M"), ["kdialog", "--passivepopup", "M", "5", "--title", "T"]);
});

// --- sendDesktop ------------------------------------------------------------

await test("sendDesktop: rejecting exec resolves without throwing", async () => {
  const command = { name: "notify-send", argv: ["notify-send"] };
  await assert.doesNotReject(async () => {
    await sendDesktop(command, { title: "T", message: "M" }, failingExec());
  });
});

await test("sendDesktop: valid exec called with argv[0] and argv.slice(1)", async () => {
  const harness = recordingExec();
  const command = { name: "kdialog", argv: ["kdialog", "--passivepopup", "5"] };
  await sendDesktop(command, { title: "T", message: "M" }, harness.impl);
  assert.deepStrictEqual(harness.calls[0][0], "kdialog");
  assert.deepStrictEqual(harness.calls[0][1], ["--passivepopup", "M", "5", "--title", "T"]);
});

await test("channel independence: a failing desktop channel still allows ntfy", async () => {
  const fetchHarness = capturingFetch();
  fetchHarness.responses.push({ ok: true, status: 200 });
  const config = resolveNotificationConfig({ OPENSPEC_MULTIAGENT_NTFY_TOPIC: "topic" });
  const command = { name: "kdialog", argv: ["kdialog", "--passivepopup", "5"] };
  await sendDesktop(command, { title: "T", message: "M" }, failingExec());
  await sendNtfy(config.ntfy, { message: "M" }, fetchHarness.impl);
  assert.strictEqual(fetchHarness.calls.length, 1);
});

console.log(`\nNotify plugin tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
