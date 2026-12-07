#!/usr/bin/env node
// notify.mjs - Pure logic for the progress-notifications plugin.
// No I/O at import time: every side effect is injected (exec / fetch) so the
// module is unit-testable without a network or a real notification.

export const DESKTOP_DISABLED_VALUES = new Set(["off", "0", "false"]);
const DEFAULT_NTFY_URL = "https://ntfy.sh";
const loggedMessages = new Set();

export function resolveNotificationConfig(env) {
  const desktop = { enabled: isDesktopEnabled(env) };
  const ntfy = resolveNtfyConfig(env);
  return { desktop, ntfy };
}

export function shouldNotify(session) {
  if (!session) return false;
  return !session.parentID;
}

export function buildNotification(session, location) {
  const title = "OpenCode: turno terminado";
  const message = effectiveSessionTitle(session) || projectDirectoryName(location);
  return { title, message };
}

export async function sendNtfy(config, payload, fetchImpl = globalThis.fetch) {
  if (!config || !config.topic) return false;
  const url = `${config.url}/${config.topic}`;
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: String(payload.message ?? ""),
    });
    if (!response.ok) return false;
    return true;
  } catch (error) {
    logOnce("ntfy", String(error?.message ?? error));
    return false;
  }
}

export function isDesktopEnabled(env) {
  if (!env) return true;
  const raw = env.OPENSPEC_MULTIAGENT_DESKTOP_NOTIFY;
  if (raw === undefined || raw === null) return true;
  return !DESKTOP_DISABLED_VALUES.has(String(raw).trim().toLowerCase());
}

export function logOnce(key, message) {
  if (loggedMessages.has(message)) return;
  loggedMessages.add(message);
  console.error(`[openspec-multiagent.notify] ${key}: ${message}`);
}

function resolveNtfyConfig(env) {
  if (!env) return null;
  const topic = String(env.OPENSPEC_MULTIAGENT_NTFY_TOPIC ?? "").trim();
  if (!topic) return null;
  let url = String(env.OPENSPEC_MULTIAGENT_NTFY_URL ?? DEFAULT_NTFY_URL).trim();
  while (url.endsWith("/")) url = url.slice(0, -1);
  if (!url) url = DEFAULT_NTFY_URL;
  return { url, topic };
}

function effectiveSessionTitle(session) {
  if (!session || !session.title) return "";
  return String(session.title).trim();
}

function projectDirectoryName(location) {
  const directory = location && (location.project?.directory ?? location.directory);
  if (!directory) return "";
  const segments = directory.split("/").filter(Boolean);
  return segments.length ? segments[segments.length - 1] : "";
}
