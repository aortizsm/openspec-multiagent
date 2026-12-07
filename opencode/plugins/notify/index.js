#!/usr/bin/env node
// index.js - V2 server plugin for the progress-notifications change.
// Subscribes to `session.idle`, notifies on desktop and (optionally) ntfy when a
// top-level session finishes a turn. Every channel is best-effort: a failure in
// one channel never stops the other and never reaches the session.

import { Plugin } from "@opencode/plugin";
import { resolveNotificationConfig, shouldNotify, buildNotification, sendNtfy, logOnce } from "./notify.mjs";
import { createDesktopSender } from "./desktop.mjs";

export default Plugin.define({
  id: "openspec-multiagent.notify",
  setup(ctx) {
    const config = resolveNotificationConfig(process.env);
    const controller = new AbortController();
    const desktopSender = createDesktopSender(process.env);

    void runIdleListener(ctx, controller, config, desktopSender);

    return () => controller.abort();
  },
});

async function runIdleListener(ctx, controller, config, desktopSender) {
  try {
    for await (const event of ctx.event.subscribe({ types: ["session.idle"], signal: controller.signal })) {
      await handleIdleEvent(ctx, config, desktopSender, event);
    }
  } catch (error) {
    logOnce("idle-listener", String(error?.message ?? error));
  }
}

async function handleIdleEvent(ctx, config, desktopSender, event) {
  const sessionID = event.data?.sessionID;
  if (!sessionID) return;
  const session = await fetchSession(ctx, sessionID);
  if (!session || !shouldNotify(session)) return;
  await notifyChannels(config, desktopSender, session, ctx.location);
}

async function fetchSession(ctx, sessionID) {
  try {
    return await ctx.session.get({ sessionID });
  } catch (error) {
    logOnce("session-get", `could not load session ${sessionID}: ${String(error?.message ?? error)}`);
    return undefined;
  }
}

async function notifyChannels(config, desktopSender, session, location) {
  const { title, message } = buildNotification(session, location);
  const payload = { title, message };
  if (config.desktop.enabled) await desktopSender.send(payload);
  if (config.ntfy) await sendNtfy(config.ntfy, payload);
}
