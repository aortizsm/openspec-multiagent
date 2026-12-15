#!/usr/bin/env node
// install-global.mjs - Install Codex agents and the OpenSpec workflow skill globally.
//
// Usage:
//   node scripts/install-global.mjs                  # install for both hosts (user home)
//   node scripts/install-global.mjs --host opencode  # only OpenCode agents globally
//   node scripts/install-global.mjs --host codex     # only Codex agents + skill globally
//   node scripts/install-global.mjs --host both      # both hosts globally
//   node scripts/install-global.mjs --dry-run        # report actions without writing
//   node scripts/install-global.mjs --force          # overwrite existing files
//   node scripts/install-global.mjs --help           # show this help
//
// Installs into user-level locations only:
//   ~/.config/opencode/agents/*.md      OpenCode agent definitions
//   ~/.codex/agents/*.toml              Codex custom agent definitions
//   ~/.agents/skills/openspec-multiagent/*   OpenSpec multi-agent workflow skill
//
// Never writes to CODEX_HOME outside the intended Codex agent location.
// Existing files are preserved unless --force is given.

import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs, REPO_DIR } from "./lib.mjs";

const { flags, values } = parseArgs(process.argv.slice(2));

if (flags.has("help")) {
  console.log(`install-global.mjs - Install Codex agents and the OpenSpec workflow skill globally.

Usage:
  node scripts/install-global.mjs                  # install for both hosts (user home)
  node scripts/install-global.mjs --host opencode  # only OpenCode agents globally
  node scripts/install-global.mjs --host codex     # only Codex agents + skill globally
  node scripts/install-global.mjs --host both      # both hosts globally
  node scripts/install-global.mjs --dry-run        # report actions without writing
  node scripts/install-global.mjs --force          # overwrite existing files
  node scripts/install-global.mjs --help           # show this help

Installs into user-level locations only:
  ~/.config/opencode/agents/*.md      OpenCode agent definitions
  ~/.codex/agents/*.toml              Codex custom agent definitions
  ~/.agents/skills/openspec-multiagent/*   OpenSpec multi-agent workflow skill

Never writes to CODEX_HOME outside the intended Codex agent location.
Existing files are preserved unless --force is given.`);
  process.exit(0);
}

// --- Host selection (validated before any write) -----------------------------
const HOST = values.get("host") ?? "both";
const VALID_HOSTS = ["opencode", "codex", "both"];

if (!VALID_HOSTS.includes(HOST)) {
  console.error(`ERROR: --host must be 'opencode', 'codex' or 'both' (got '${HOST}')`);
  process.exit(2);
}

const DRY_RUN = flags.has("dry-run");
const FORCE = flags.has("force");

const INSTALL_OPENCODE = HOST === "opencode" || HOST === "both";
const INSTALL_CODEX = HOST === "codex" || HOST === "both";

// --- source locations ---------------------------------------------------------
const OPENCODE_AGENTS_SRC = join(REPO_DIR, "opencode", "agents");
const CODEX_AGENTS_SRC = join(REPO_DIR, "codex", "agents");
const CODEX_SKILL_SRC = join(REPO_DIR, "codex", "skills", "openspec-multiagent");

// --- target locations (user home, never CODEX_HOME beyond agents) -------------
const home = homedir();
const OPENCODE_AGENTS_TARGET = join(home, ".config", "opencode", "agents");
const CODEX_AGENTS_TARGET = join(home, ".codex", "agents");
const CODEX_SKILL_TARGET = join(home, ".agents", "skills", "openspec-multiagent");

// --- helpers ------------------------------------------------------------------
function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);
}

function copySources(sourceDir, sourceFiles, targetDir) {
  const installed = [];
  const skipped = [];

  if (DRY_RUN) {
    return { installed: [], skipped: sourceFiles.slice(), total: sourceFiles.length };
  }

  mkdirSync(targetDir, { recursive: true });

  for (const fileName of sourceFiles) {
    const dest = join(targetDir, fileName);
    if (existsSync(dest) && !FORCE) {
      skipped.push(fileName);
      continue;
    }
    copyFileSync(join(sourceDir, fileName), dest);
    installed.push(fileName);
  }

  return { installed, skipped, total: sourceFiles.length };
}

function reportHost(prefix, targetDir, result) {
  if (result.total === 0) return;
  if (DRY_RUN) {
    console.log(`Would install ${result.total} items to ${targetDir}:`);
    for (const fileName of result.skipped) console.log(`  ${fileName}`);
    return;
  }
  const summary = [];
  if (result.installed.length > 0) {
    summary.push(`${result.installed.length} installed`);
  }
  if (result.skipped.length > 0) {
    summary.push(`${result.skipped.length} skipped (use --force to overwrite)`);
  }
  console.log(`${prefix}: ${result.total} -> ${targetDir}`);
  if (summary.length > 0) console.log(`      ${summary.join(", ")}.`);
}

// --- validate sources before writing anything --------------------------------
function requireSource(dir, what) {
  if (!existsSync(dir)) {
    console.error(`ERROR: ${what} sources not found at ${dir}`);
    process.exit(1);
  }
}

if (INSTALL_OPENCODE) requireSource(OPENCODE_AGENTS_SRC, "OpenCode agent");
if (INSTALL_CODEX) {
  requireSource(CODEX_AGENTS_SRC, "Codex agent");
  requireSource(CODEX_SKILL_SRC, "Codex skill");
}

// --- perform installation -----------------------------------------------------
let totalInstalled = 0;
let totalSkipped = 0;
let totalReported = 0;

if (INSTALL_OPENCODE) {
  const files = listFiles(OPENCODE_AGENTS_SRC).filter((f) => f.endsWith(".md"));
  if (files.length === 0) {
    console.error(`ERROR: no .md agent definitions found in ${OPENCODE_AGENTS_SRC}`);
    process.exit(1);
  }
  const copyResult = copySources(OPENCODE_AGENTS_SRC, files, OPENCODE_AGENTS_TARGET);
  reportHost("OpenCode agents", OPENCODE_AGENTS_TARGET, copyResult);
  totalInstalled += copyResult.installed.length;
  totalSkipped += copyResult.skipped.length;
  totalReported += copyResult.total;
}

if (INSTALL_CODEX) {
  const agentFiles = listFiles(CODEX_AGENTS_SRC).filter((f) => f.endsWith(".toml"));
  if (agentFiles.length === 0) {
    console.error(`ERROR: no .toml agent definitions found in ${CODEX_AGENTS_SRC}`);
    process.exit(1);
  }
  const skillFiles = listFiles(CODEX_SKILL_SRC);
  if (skillFiles.length === 0) {
    console.error(`ERROR: no skill files found in ${CODEX_SKILL_SRC}`);
    process.exit(1);
  }

  const agentResult = copySources(CODEX_AGENTS_SRC, agentFiles, CODEX_AGENTS_TARGET);
  const skillResult = copySources(CODEX_SKILL_SRC, skillFiles, CODEX_SKILL_TARGET);
  reportHost("Codex agents", CODEX_AGENTS_TARGET, agentResult);
  reportHost("Codex skill", CODEX_SKILL_TARGET, skillResult);
  totalInstalled += agentResult.installed.length + skillResult.installed.length;
  totalSkipped += agentResult.skipped.length + skillResult.skipped.length;
  totalReported += agentResult.total + skillResult.total;
}

if (DRY_RUN) {
  console.log(`Dry-run complete: would write ${totalReported} files to user home; CODEX_HOME is not modified outside installed locations.`);
  process.exit(0);
}

const summary = [];
if (totalInstalled > 0) summary.push(`${totalInstalled} installed`);
if (totalSkipped > 0) summary.push(`${totalSkipped} skipped (use --force to overwrite)`);
console.log(`Global install complete: ${totalReported} files to ${home}`);
if (summary.length > 0) console.log(summary.join(", ") + ".");
console.log("CODEX_HOME and user-global configuration were not touched outside the installed locations.");
