#!/usr/bin/env node
// install-codex.mjs - Copy Codex agent definitions and the workflow skill into a project.
//
// Usage:
//   node scripts/install-codex.mjs             # install into the current project
//   node scripts/install-codex.mjs --dry-run   # show what would be copied without writing
//   node scripts/install-codex.mjs --force     # overwrite existing files
//   node scripts/install-codex.mjs --help      # show this help
//
// Installs only into the target project, never CODEX_HOME or user-global Codex:
//   ./.codex/agents/*.toml          Codex custom agent definitions
//   ./.agents/skills/openspec-multiagent/*   OpenSpec multi-agent workflow skill
//
// Existing files are preserved unless --force is given.

import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs, REPO_DIR, ensureGitIgnoreEntry } from "./lib.mjs";

const { flags } = parseArgs(process.argv.slice(2));

if (flags.has("help")) {
  console.log(`install-codex.mjs - Copy Codex agent definitions and the workflow skill into a project.

Usage:
  node scripts/install-codex.mjs             # install into the current project
  node scripts/install-codex.mjs --dry-run   # show what would be copied without writing
  node scripts/install-codex.mjs --force     # overwrite existing files
  node scripts/install-codex.mjs --help      # show this help

Installs only into the target project (never CODEX_HOME or user-global Codex):
  ./.codex/agents/*.toml          Codex custom agent definitions
  ./.agents/skills/openspec-multiagent/*   OpenSpec multi-agent workflow skill

Existing files are preserved unless --force is given.`);
  process.exit(0);
}

const DRY_RUN = flags.has("dry-run");
const FORCE = flags.has("force");

const CODEX_SKILL_NAME = "openspec-multiagent";
const CODEX_AGENTS_SRC_DIR = join(REPO_DIR, "codex", "agents");
const CODEX_SKILLS_SRC_DIR = join(REPO_DIR, "codex", "skills", CODEX_SKILL_NAME);

const projectDir = process.cwd();
const codexAgentsDir = join(projectDir, ".codex", "agents");
const skillTargetDir = join(projectDir, ".agents", "skills", CODEX_SKILL_NAME);

if (!existsSync(CODEX_AGENTS_SRC_DIR)) {
  console.error(`ERROR: Codex agent sources not found at ${CODEX_AGENTS_SRC_DIR}`);
  process.exit(1);
}
if (!existsSync(CODEX_SKILLS_SRC_DIR)) {
  console.error(`ERROR: Codex skill sources not found at ${CODEX_SKILLS_SRC_DIR}`);
  process.exit(1);
}

const listFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);

const agentFiles = listFiles(CODEX_AGENTS_SRC_DIR).filter((fileName) =>
  fileName.endsWith(".toml"),
);
const skillFiles = listFiles(CODEX_SKILLS_SRC_DIR);

if (agentFiles.length === 0) {
  console.error(`ERROR: no .toml agent definitions found in ${CODEX_AGENTS_SRC_DIR}`);
  process.exit(1);
}
if (skillFiles.length === 0) {
  console.error(`ERROR: no skill files found in ${CODEX_SKILLS_SRC_DIR}`);
  process.exit(1);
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

const agentResult = copySources(CODEX_AGENTS_SRC_DIR, agentFiles, codexAgentsDir);
const skillResult = copySources(CODEX_SKILLS_SRC_DIR, skillFiles, skillTargetDir);

if (DRY_RUN) {
  console.log(`Would install ${agentResult.total} Codex agents to ${codexAgentsDir}:`);
  for (const fileName of agentFiles) console.log(`  ${fileName}`);
  console.log(`Would install ${skillResult.total} skill files to ${skillTargetDir}:`);
  for (const fileName of skillFiles) console.log(`  ${fileName}`);
  console.log(`Dry-run complete: would write ${agentResult.total + skillResult.total} files to the project; CODEX_HOME is never written.`);
  process.exit(0);
}

const summary = [];
if (agentResult.installed.length > 0) {
  summary.push(`${agentResult.installed.length} Codex agent${agentResult.installed.length === 1 ? "" : "s"} installed`);
}
if (agentResult.skipped.length > 0) {
  summary.push(`${agentResult.skipped.length} Codex agent${agentResult.skipped.length === 1 ? "" : "s"} skipped (use --force to overwrite)`);
}
if (skillResult.installed.length > 0) {
  summary.push(`${skillResult.installed.length} skill file${skillResult.installed.length === 1 ? "" : "s"} installed`);
}
if (skillResult.skipped.length > 0) {
  summary.push(`${skillResult.skipped.length} skill file${skillResult.skipped.length === 1 ? "" : "s"} skipped (use --force to overwrite)`);
}

console.log(`Codex assets installed to the project: ${codexAgentsDir} and ${skillTargetDir}`);
if (summary.length > 0) console.log(summary.join(", ") + ".");

const ignoreAdded = ensureGitIgnoreEntry(projectDir, ".opencode/run/");
if (ignoreAdded) console.log(".opencode/run/ added to .gitignore");

console.log("CODEX_HOME and user-global Codex files were not touched.");
