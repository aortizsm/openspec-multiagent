#!/usr/bin/env node
// desktop.mjs - Pure logic for the desktop notification channel.
// No I/O at import time: the executable check and the exec are injected so the
// module is unit-testable without running any command.

import { accessSync, X_OK } from "node:fs";
import { execFile } from "node:child_process";
import { DESKTOP_DISABLED_VALUES, isDesktopEnabled, logOnce } from "./notify.mjs";

// Seconds a kdialog passive popup stays on screen.
const KDIALOG_POPUP_SECONDS = "5";

export function resolveDesktopCommand(env, isExecutable) {
  if (!isDesktopEnabled(env)) return null;
  if (isExecutable("notify-send")) {
    return { name: "notify-send", argv: ["notify-send"] };
  }
  if (isExecutable("kdialog")) {
    return { name: "kdialog", argv: ["kdialog", "--passivepopup", KDIALOG_POPUP_SECONDS] };
  }
  return null;
}

export function buildDesktopArgv(command, title, message) {
  if (command.name === "notify-send") {
    return ["notify-send", title, message];
  }
  return ["kdialog", "--passivepopup", message, KDIALOG_POPUP_SECONDS, "--title", title];
}

export async function sendDesktop(command, payload, exec) {
  const argv = buildDesktopArgv(command, payload.title, payload.message);
  try {
    await exec(argv[0], argv.slice(1));
  } catch (error) {
    logOnce("desktop", String(error?.message ?? error));
  }
}

export function makeIsExecutable(env) {
  const pathDirs = (env?.PATH ?? "").split(":");
  return (commandName) => {
    for (const directory of pathDirs) {
      if (!directory) continue;
      try {
        accessSync(`${directory}/${commandName}`, X_OK);
        return true;
      } catch (error) {
        // Not executable in this directory; keep searching.
      }
    }
    return false;
  };
}

export function makeExecRunner() {
  return (file, args) =>
    new Promise((resolve, reject) => {
      execFile(file, args, { shell: false }, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });
}

export function createDesktopSender(env) {
  const isExecutable = makeIsExecutable(env);
  const exec = makeExecRunner();
  return {
    enabled: isDesktopEnabled(env),
    send: (payload) => {
      const command = resolveDesktopCommand(env, isExecutable);
      if (!command) return Promise.resolve();
      return sendDesktop(command, payload, exec);
    },
  };
}
