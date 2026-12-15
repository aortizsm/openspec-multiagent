#!/usr/bin/env node
// init.mjs - Wizard (TUI) to set up the OpenSpec multi-agent workflow.
//
// Designed to run inside the USER'S PROJECT, not this repository:
//
//   npx openspec-multiagent init
//
// Wizard steps (6):
//   1. OpenSpec project      — runs `openspec init --tools <host>` (opencode or codex)
//   2. Agent definitions     — OpenCode: copies .opencode/agents; Codex: installs .codex/agents + .agents/skills/openspec-multiagent
//   3. CodeGraph MCP server  — mandatory, installs and wires @colbymchenry/codegraph (OpenCode only; skipped for Codex)
//   4. Context7 MCP server   — optional, remote/local (OpenCode only; skipped for Codex)
//   5. Engram MCP server     — optional (OpenCode only; skipped for Codex)
//   6. Verification          — runs check.mjs and prints status: READY
//
// It never runs `npm install` inside your project: OpenSpec is fetched through
// npx, so no node_modules is created. Use --global-agents to install the agents
// once for every project instead of the current one.
//
// Usage:
//   npx openspec-multiagent init              # full TUI wizard in a terminal
//   npx openspec-multiagent init --global-agents
//   npx openspec-multiagent init --context7 remote --api-key KEY
//   npx openspec-multiagent init --engram local
//   npx openspec-multiagent init --skip-openspec-init
//   npx openspec-multiagent init --dry-run
//   npx openspec-multiagent init --no-prompt  # defaults only (CI-safe)
//   npx openspec-multiagent init --host codex   # select the Codex host
//
// When stdin is a terminal it shows a TUI menu for Context7 and Engram.
// Any of the flags answers for you, which is what you want in scripts and CI.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  MIN_OPENSPEC,
  SCRIPT_DIR,
  ensureGitIgnoreEntry,
  isOpenspecProject,
  parseArgs,
  resolveOpenspec,
  runOpenspec,
  which,
} from "./lib.mjs";
import { confirm, inputText, selectMenu } from "./tui.mjs";
import { isInteractive as libIsInteractive } from "./lib.mjs";

const { flags, values } = parseArgs(process.argv.slice(2));

// --- Subcommand delegation: `install` configures the user home once ---------
// `npx openspec-multiagent install --host <host>` installs Codex agents and
// the OpenSpec workflow skill globally (user home), separate from per-project
// `init`. Hand off to scripts/install-global.mjs with the remaining args.
const positional = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
if (positional[0] === "install") {
  const installArgs = process.argv.slice(3);
  const result = spawnSync(process.execPath, [join(SCRIPT_DIR, "install-global.mjs"), ...installArgs], {
    stdio: "inherit",
    shell: false,
  });
  process.exit(result.status ?? 1);
}

if (flags.has("help")) {
  console.log(`openspec-multiagent init - Set up the multi-agent workflow in a project.

Options:
  --global-agents        Install the agents for every project instead of this one
  --host <host>          Select the AI host: 'opencode' (default) or 'codex'
  --context7 <mode>      How to wire Context7: 'remote' (default), 'local', or 'none'
  --api-key <KEY>        Include a Context7 API key for higher rate limits
  --no-api-key           Configure Context7 without an API key (the default)
  --skip-context7        Do not touch the Context7 MCP configuration
  --engram <mode>        Wire up the Engram local MCP server: 'local' or 'none'
  --skip-openspec-init   Do not run 'openspec init' (assume it is done)
  --no-prompt            Never ask questions; use the defaults (for scripts/CI)
  --dry-run              Show what would happen without changing anything
  --help                 Show this help

Wizard steps (6):
  1. OpenSpec project      — runs 'openspec init --tools <host>' (opencode or codex)
  2. Agent definitions     — OpenCode: copies .opencode/agents; Codex: installs .codex/agents + .agents/skills/openspec-multiagent
  3. CodeGraph MCP server  — mandatory, installs and wires @colbymchenry/codegraph (OpenCode only; skipped for Codex)
  4. Context7 MCP server   — optional, remote/local (OpenCode only; skipped for Codex)
  5. Engram MCP server     — optional (OpenCode only; skipped for Codex)
  6. Verification          — runs check.mjs and prints status: READY

Run it inside the project you want to use the workflow in.`);

  process.exit(0);
}

const projectDir = process.cwd();
const GLOBAL_AGENTS = flags.has("global-agents");
const SKIP_OPENSPEC_INIT = flags.has("skip-openspec-init");
const DRY_RUN = flags.has("dry-run");
const NO_PROMPT = flags.has("no-prompt") || !libIsInteractive();

// --- flags that answer wizard questions ---------------------------------------
const context7Flag = values.get("context7");
const apiKeyFlag = values.get("api-key");
const skipContext7Flag = flags.has("skip-context7");
const noApiKeyFlag = flags.has("no-api-key");
const engramFlag = values.get("engram");

if (context7Flag && !["remote", "local", "none"].includes(context7Flag)) {
  console.error(`ERROR: --context7 must be 'remote', 'local' or 'none' (got '${context7Flag}')`);
  process.exit(2);
}
if (engramFlag && !["local", "none"].includes(engramFlag)) {
  console.error(`ERROR: --engram must be 'local' or 'none' (got '${engramFlag}')`);
  process.exit(2);
}

const context7AnsweredByFlags =
  Boolean(context7Flag) || skipContext7Flag || Boolean(apiKeyFlag) || noApiKeyFlag;

let context7Enabled = true;
let context7Mode = context7Flag === "local" ? "local" : "remote";
let context7ApiKey = apiKeyFlag ?? "";

let engramEnabled = false;
let engramMode = "none";

if (skipContext7Flag || context7Flag === "none") context7Enabled = false;
if (engramFlag === "local") engramEnabled = true;
if (engramFlag === "none") engramEnabled = false;

// --- Host selection (OpenCode or Codex) -------------------------------------
// Selected before any project write so an invalid host fails before modifying
// the target project. Non-interactive runs without --host keep OpenCode.
const VALID_HOSTS = ["opencode", "codex"];
const HOST_FLAG = values.get("host");

if (HOST_FLAG && !VALID_HOSTS.includes(HOST_FLAG)) {
  console.error(`ERROR: --host must be 'opencode' or 'codex' (got '${HOST_FLAG}')`);
  process.exit(2);
}

let selectedHost = HOST_FLAG;
if (!selectedHost && !NO_PROMPT) {
  selectedHost = await selectMenu("Selecciona el host de IA para este proyecto", [
    { value: "opencode", label: "OpenCode", hint: "predeterminado (no interactivo)" },
    { value: "codex", label: "Codex", hint: "Codex VS Code extension" },
  ], { defaultIndex: 0 });
}
if (!selectedHost) selectedHost = "opencode";

const HOST_IS_CODEX = selectedHost === "codex";
const HOST_IS_OPENCODE = selectedHost === "opencode";

console.log(`  host:    ${selectedHost}${HOST_IS_CODEX ? "  (Codex VS Code extension must be installed separately)" : ""}`);

const step = (n, total, msg) => console.log(`\n[${n}/${total}] ${msg}`);
const info = (msg) => console.log(`      ${msg}`);
const warn = (msg) => console.error(`      WARNING: ${msg}`);
const TOTAL_STEPS = 6;
const CODEGRAPH_BIN = "codegraph";

console.log(`openspec-multiagent init`);
console.log(`  project: ${projectDir}`);
if (DRY_RUN) console.log(`  mode:    dry-run (nothing will be written)`);

// --- Step 3 & 4 preamble — Context7 & Engram ---------------------------------
// In a TTY we ask interactively; otherwise use flags/defaults.
if (!context7AnsweredByFlags && engramFlag === undefined && !NO_PROMPT) {
  console.log("");
  if (HOST_IS_CODEX) {
    console.log("This wizard initializes OpenSpec for Codex and installs the Codex agent definitions and workflow skill in the project.");
    console.log("CodeGraph, Context7 and Engram integrations are OpenCode-only and are skipped for the Codex host.");
  } else {
    console.log("This wizard sets up OpenSpec, the agents, and MCP servers (CodeGraph mandatory, Context7 and Engram optional).");
  }
  console.log("");
}

// ---------------------------------------------------------------------------
// Step 1: OpenSpec project
// ---------------------------------------------------------------------------
step(1, TOTAL_STEPS, "OpenSpec project");

let openspec = null;
if (!SKIP_OPENSPEC_INIT) {
  openspec = resolveOpenspec();
  if (!openspec) {
    console.error("\nERROR: could not find or fetch the OpenSpec CLI.");
    console.error("       Install it with: npm i -g @fission-ai/openspec@latest");
    process.exit(1);
  }
  const [oMajor, oMinor] = openspec.version.split(".").map(Number);
  if (oMajor < MIN_OPENSPEC[0] || (oMajor === MIN_OPENSPEC[0] && oMinor < MIN_OPENSPEC[1])) {
    console.error(`\nERROR: OpenSpec ${openspec.version} is too old (need >= ${MIN_OPENSPEC.join(".")}).`);
    console.error("       Upgrade with: npm i -g @fission-ai/openspec@latest");
    process.exit(1);
  }
  info(`openspec ${openspec.version}${openspec.global ? " (global)" : " (via npx, nothing installed locally)"}`);

  if (isOpenspecProject(projectDir)) {
    info("project is already initialised; refreshing tool files");
  }

  if (DRY_RUN) {
    info(`[dry-run] openspec init --tools ${selectedHost} --no-animation`);
  } else {
    // `openspec init` is idempotent and preserves existing files. Under a real TTY
    // its spinner hangs, so we pipe its output (see runOpenspec in lib.mjs).
    const result = runOpenspec(openspec, ["init", "--tools", selectedHost, "--no-animation"], {
      cwd: projectDir,
      captureOutput: true,
    });
    if (result.status !== 0) {
      console.error("\nERROR: 'openspec init' failed. Fix the output above and re-run.");
      process.exit(1);
    }
    info("initialised .opencode/ (skills and commands)");
  }
} else {
  info("skipped (--skip-openspec-init)");
}

// ---------------------------------------------------------------------------
// Step 2: Agent definitions
// ---------------------------------------------------------------------------
step(2, TOTAL_STEPS, "Agent definitions");

if (HOST_IS_CODEX) {
  const codexArgs = [join(SCRIPT_DIR, "install-codex.mjs")];
  if (DRY_RUN) codexArgs.push("--dry-run");
  {
    const codexInstallResult = spawnSync(process.execPath, codexArgs, {
      stdio: "inherit",
      cwd: projectDir,
      shell: false,
    });
    if (codexInstallResult.status !== 0) {
      console.error("\nERROR: could not install the Codex assets.");
      process.exit(1);
    }
  }
  info("Codex custom agents and workflow skill installed in the project.");
} else {
  const agentsArgs = [join(SCRIPT_DIR, "install-agents.mjs")];
  if (!GLOBAL_AGENTS) agentsArgs.push("--project");
  if (DRY_RUN) agentsArgs.push("--dry-run");
  {
    const result = spawnSync(process.execPath, agentsArgs, {
      stdio: "inherit",
      cwd: projectDir,
      shell: false,
    });
    if (result.status !== 0) {
      console.error("\nERROR: could not install the agent definitions.");
      process.exit(1);
    }
  }

  info("User-global TUI model selector");
  const modelPluginArgs = [join(SCRIPT_DIR, "install-agent-models.mjs")];
  if (DRY_RUN) modelPluginArgs.push("--dry-run");
  const modelPluginInstall = spawnSync(process.execPath, modelPluginArgs, {
    stdio: "inherit",
    cwd: projectDir,
    shell: false,
  });
  if (modelPluginInstall.status !== 0) {
    console.error("\nERROR: could not install the user-global agent model selector.");
    process.exit(1);
  }

  // User-global progress-notifications plugin (desktop + ntfy on session idle).
  // Non-fatal: a failure here must not block the rest of the wizard.
  const notifyPluginArgs = [join(SCRIPT_DIR, "install-notify.mjs")];
  if (DRY_RUN) notifyPluginArgs.push("--dry-run");
  const notifyPluginInstall = spawnSync(process.execPath, notifyPluginArgs, {
    stdio: "inherit",
    cwd: projectDir,
    shell: false,
  });
  if (notifyPluginInstall.status !== 0) {
    warn("could not install the user-global progress-notifications plugin; notifications will be idle until it is installed.");
  }
}

// ---------------------------------------------------------------------------
// Runtime log ignore rule (idempotent, preserves existing .gitignore content)
// ---------------------------------------------------------------------------
if (DRY_RUN) {
  info("[dry-run] would ensure .opencode/run/ is ignored in .gitignore");
} else {
  const ignoreAdded = ensureGitIgnoreEntry(projectDir, ".opencode/run/");
  if (ignoreAdded) info(".opencode/run/ added to .gitignore");
}

// ---------------------------------------------------------------------------
// Step 3: CodeGraph MCP server (mandatory)
// ---------------------------------------------------------------------------
step(3, TOTAL_STEPS, "CodeGraph MCP server");

function resolveBinary(name) {
  return which(name);
}

function spawnCommand(bin, args, options) {
  const spawnResult = spawnSync(bin, args, options);
  failOnError(spawnResult, `Command failed: ${bin} ${args.join(" ")}`);
  return spawnResult;
}

function abortWithError(message) {
  console.error(`\nERROR: ${message}`);
  process.exit(1);
}

function failOnError(spawnResult, errorMessage) {
  if (spawnResult.status !== 0) {
    console.error(`\nERROR: ${errorMessage}`);
    process.exit(1);
  }
}

function isCodegraphOnPath() {
  return resolveBinary(CODEGRAPH_BIN) !== null;
}

function installCodegraphGlobally() {
  const npmBin = resolveBinary(process.platform === "win32" ? "npm.cmd" : "npm");
  info("codegraph not found on PATH; installing globally...");
  spawnCommand(
    npmBin,
    ["install", "-g", "@colbymchenry/codegraph"],
    { stdio: "inherit", shell: false },
  );
}

function verifyCodegraphInstalled() {
  const resolved = resolveBinary(CODEGRAPH_BIN);
  if (!resolved) {
    abortWithError(
      "codegraph CLI not found on PATH after install. Try: npm i -g @colbymchenry/codegraph",
    );
  }
}

function ensureCodegraphInstalled() {
  if (!isCodegraphOnPath()) {
    installCodegraphGlobally();
    verifyCodegraphInstalled();
  }
}

function wireCodegraphToOpencode() {
  info("Wiring CodeGraph to OpenCode...");
  const codegraphBin = resolveBinary(CODEGRAPH_BIN);
  const wireArgs = ["install", "--target=opencode", "--location=global", "--yes"];
  spawnCommand(codegraphBin, wireArgs, {
    stdio: "inherit",
    shell: false,
  });
  info("CodeGraph wired to OpenCode");
}

async function installCodeGraph() {
  ensureCodegraphInstalled();
  wireCodegraphToOpencode();
}

if (HOST_IS_CODEX) {
  info("skipped (CodeGraph MCP server is OpenCode-only, not for the Codex host)");
} else if (DRY_RUN) {
  info("[dry-run] would install and wire CodeGraph MCP server");
} else {
  await installCodeGraph();
}

// ---------------------------------------------------------------------------
// Step 4: Context7 MCP server (interactive TUI)
// ---------------------------------------------------------------------------
step(4, TOTAL_STEPS, "Context7 MCP server");

async function askContext7() {
  if (!context7Enabled) {
    info(skipContext7Flag ? "skipped (--skip-context7)" : "skipped");
    return;
  }

  const wantsContext7 = await confirm("Enable Context7?", { defaultYes: true });
  if (!wantsContext7) {
    context7Enabled = false;
    info("skipped");
    return;
  }

  context7Mode = await selectMenu(
    "How should Context7 be connected?",
    [
      { value: "remote", label: "remote", hint: "hosted server, nothing to install" },
      { value: "local", label: "local", hint: "runs @upstash/context7-mcp on your machine" },
    ],
    { defaultIndex: 0 },
  );

  if (context7Mode === "remote") {
    const wantsKey = await confirm("Use a Context7 API key for higher rate limits?", { defaultYes: false });
    if (wantsKey) {
      console.log("      Get a free key at https://context7.com/dashboard");
      context7ApiKey = await inputText("Paste the API key (or press Enter to skip):");
      if (!context7ApiKey) {
        console.log("      No key entered; continuing without one.");
      }
    }
  }
}

if (HOST_IS_CODEX) {
  info("skipped (Context7 MCP server is OpenCode-only, not for the Codex host)");
} else if (!context7AnsweredByFlags && !NO_PROMPT) {
  await askContext7();
} else if (!context7Enabled) {
  info(skipContext7Flag ? "skipped (--skip-context7)" : "skipped");
} else if (DRY_RUN) {
  const parts = [context7Mode === "local" ? "--local" : "--remote"];
  if (context7ApiKey) parts.push(`--api-key ${context7ApiKey}`);
  info(`[dry-run] install-context7.mjs ${parts.join(" ")}`);
} else {
  const c7Args = [join(SCRIPT_DIR, "install-context7.mjs")];
  if (context7Mode === "local") c7Args.push("--local");
  if (context7ApiKey) c7Args.push("--api-key", context7ApiKey);
  const result = spawnSync(process.execPath, c7Args, {
    stdio: "inherit",
    cwd: projectDir,
    shell: false,
  });
  if (result.status !== 0) {
    warn("could not configure Context7 automatically; see the message above.");
  }
}

// ---------------------------------------------------------------------------
// Step 5: Engram MCP server (interactive TUI)
// ---------------------------------------------------------------------------
step(5, TOTAL_STEPS, "Engram MCP server");

async function askEngram() {
  const engramBin = process.env.ENGRAM_BIN || "engram";
  const engramPresent =
    engramBin.includes("/") || engramBin.includes("\\")
      ? existsSync(engramBin)
      : which(engramBin);

  if (!engramPresent) {
    warn(`The 'engram' binary is not on PATH (set ENGRAM_BIN or install it).`);
    info("Skipping Engram. You can add it later with: npx openspec-multiagent init --engram local");
    return;
  }

  const wantsEngram = await confirm("Enable Engram local memory?", { defaultYes: false });
  if (!wantsEngram) {
    info("skipped");
    return;
  }

  engramEnabled = true;
  engramMode = "local";
}

if (HOST_IS_CODEX) {
  info("skipped (Engram MCP server is OpenCode-only, not for the Codex host)");
} else if (engramFlag === undefined && !NO_PROMPT) {
  await askEngram();
} else if (!engramEnabled) {
  info("skipped");
} else if (DRY_RUN) {
  info("[dry-run] install-engram.mjs");
} else {
  const engramBin = process.env.ENGRAM_BIN || "engram";
  if (!which(engramBin) && !existsSync(engramBin)) {
    warn(`The 'engram' binary is not on PATH; skipping Engram.`);
    warn(`      Install it (brew install gentleman-programming/tap/engram) or set ENGRAM_BIN.`);
  } else {
    const result = spawnSync(process.execPath, [join(SCRIPT_DIR, "install-engram.mjs")], {
      stdio: "inherit",
      cwd: projectDir,
      shell: false,
      env: { ...process.env, ENGRAM_BIN: engramBin },
    });
    if (result.status !== 0) {
      warn("could not configure Engram automatically; see the message above.");
    }
  }
}

// ---------------------------------------------------------------------------
// Step 6: Verification
// ---------------------------------------------------------------------------
step(6, TOTAL_STEPS, "Verification");
if (DRY_RUN) {
  info("[dry-run] check.mjs");
} else {
  const result = spawnSync(process.execPath, [join(SCRIPT_DIR, "check.mjs")], {
    stdio: "inherit",
    cwd: projectDir,
    shell: false,
  });
  if (result.status !== 0) {
    console.log("");
    console.log("Some checks failed. Fix them, then re-run: npx openspec-multiagent check");
  }
}

console.log("");
console.log("Done.");
console.log("");
console.log("Next:");
if (HOST_IS_CODEX) {
  console.log("  - Codex custom agents are installed in this project (.codex/agents).");
  console.log("    The OpenSpec multi-agent workflow skill is installed in .agents/skills/openspec-multiagent/.");
  console.log("  - Start the Codex VS Code extension in this directory and ask it to use the");
  console.log("    openspec-multiagent skill to drive the OpenSpec multi-agent workflow.");
  console.log("  - The Codex VS Code extension must be installed and signed in separately;");
  console.log("    this setup does not install it or modify CODEX_HOME or user-global files.");
} else {
  if (!GLOBAL_AGENTS) {
    console.log("  - The agents are installed in this project (.opencode/agents).");
    console.log("    OpenCode picks up project agents automatically when you start it here.");
  } else {
    console.log("  - The agents are installed for every project (~/.config/opencode/agents).");
  }
  console.log("  - Start OpenCode in this directory and talk to @architect.");
  console.log("  - Describe the change you want; @architect turns it into an OpenSpec spec.");
}

// Guard against the most common mistake: running this from the repository
// checkout instead of the user's project.
if (existsSync(join(projectDir, "opencode", "agents", "architect.md")) && !existsSync(join(projectDir, ".git"))) {
  console.log("");
  console.log("NOTE: this looks like the openspec-multiagent source tree. Run 'init' from");
  console.log("      your own project instead, so the workflow is installed where you work.");
}
