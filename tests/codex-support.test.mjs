#!/usr/bin/env node
// tests/codex-support.test.mjs - Tests for Codex VS Code support (codex-vscode-support change).
//
//   node tests/codex-support.test.mjs

import assert from "node:assert";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const REPO = process.cwd();
const SCRIPTS = join(REPO, "scripts");
const CODEX_AGENTS_SRC = join(REPO, "codex", "agents");
const CODEX_SKILL_SRC = join(REPO, "codex", "skills", "openspec-multiagent");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`  ✗ ${name}`);
    console.log(`      ${err.message}`);
  }
}

function run(script, { args = [], env = {}, cwd } = {}) {
  return spawnSync("node", [join(SCRIPTS, script), ...args], {
    env: { ...process.env, ...env },
    cwd: cwd || REPO,
    encoding: "utf8",
  });
}

function withTempProject(fn) {
  const dir = mkdtempSync(join(tmpdir(), "osm-codex-project-"));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function withTempHome(fn) {
  const home = mkdtempSync(join(tmpdir(), "osm-codex-home-"));
  const prevHome = process.env.HOME;
  const prevXDG = process.env.XDG_CONFIG_HOME;
  process.env.HOME = home;
  process.env.XDG_CONFIG_HOME = home;
  try {
    fn(home);
  } finally {
    process.env.HOME = prevHome;
    process.env.XDG_CONFIG_HOME = prevXDG;
    rmSync(home, { recursive: true, force: true });
  }
}

// --- 1. Codex source completeness ------------------------------------------

test("codex agent sources: required specialist roles are present", () => {
  const specialistRoles = [
    "developer",
    "test-engineer",
    "doc-writer",
    "code-reviewer",
    "security-reviewer",
    "verifier",
  ];
  for (const role of specialistRoles) {
    const path = join(CODEX_AGENTS_SRC, `${role}.toml`);
    assert.ok(existsSync(path), `codex/agents/${role}.toml must exist`);
    const content = readFileSync(path, "utf8");
    assert.ok(/^name\s*=/m.test(content), `${role}.toml must declare name`);
    assert.ok(/^description\s*=/m.test(content), `${role}.toml must declare description`);
    assert.ok(
      /developer_instructions\s*=/m.test(content),
      `${role}.toml must declare developer_instructions`,
    );
  }
});

test("codex agent instructions: reviewers and verifier are read-only with disclosed permission limit", () => {
  for (const role of ["code-reviewer", "security-reviewer", "verifier"]) {
    const content = readFileSync(join(CODEX_AGENTS_SRC, `${role}.toml`), "utf8");
    assert.ok(/read.only/.test(content), `${role} must be read-only`);
    assert.ok(
      /instruction.?based/.test(content),
      `${role} must state the restriction is instruction-based`,
    );
    assert.ok(
      /not receive an independent/i.test(content),
      `${role} must not claim an independent technical sandbox`,
    );
  }
});

test("codex skill source exists with name, description, instructions", () => {
  const path = join(CODEX_SKILL_SRC, "SKILL.md");
  assert.ok(existsSync(path), "codex/skills/openspec-multiagent/SKILL.md must exist");
  const content = readFileSync(path, "utf8");
  assert.ok(/^name:\s*\S/m.test(content), "SKILL.md must declare name in YAML frontmatter");
  assert.ok(
    /^description:\s*\S/m.test(content),
    "SKILL.md must declare description in YAML frontmatter",
  );
  assert.ok(/^#{1,6} /m.test(content), "SKILL.md must contain Markdown instructions");
});

test("codex command-runner agent: declares read-only command contract and inherited permission boundary", () => {
  const content = readFileSync(join(CODEX_AGENTS_SRC, "command-runner.toml"), "utf8");
  assert.ok(/^name\s*=\s*"command-runner"/m.test(content), "command-runner.toml must declare name");
  assert.ok(/^description\s*=/m.test(content), "command-runner.toml must declare description");
  assert.ok(
    /developer_instructions\s*=/m.test(content),
    "command-runner.toml must declare developer_instructions",
  );
  assert.ok(
    /eligible, non-heavy, read-only/.test(content),
    "command-runner must run eligible non-heavy read-only commands",
  );
  assert.ok(/no chaining/.test(content), "command-runner must prohibit command chaining");
  assert.ok(
    /inherit the parent chat's permission mode/.test(content),
    "command-runner must disclose inherited permission mode",
  );
  assert.ok(/do NOT receive an independent/i.test(content), "command-runner must not claim an independent sandbox");
  assert.ok(/commands\/<invocation>/.test(content), "command-runner must reference the runtime log path");
});

// --- 2. install-codex.mjs behavior -----------------------------------------

test("install-codex.mjs --help exits 0", () => {
  const helpResult = run("install-codex.mjs", { args: ["--help"] });
  assert.strictEqual(helpResult.status, 0, helpResult.stderr);
  assert.ok(helpResult.stdout.includes("install-codex.mjs"));
});

test("install-codex.mjs --dry-run does not write project files", () => {
  withTempProject((dir) => {
    const dryRunResult = run("install-codex.mjs", { args: ["--dry-run"], cwd: dir });
    assert.strictEqual(dryRunResult.status, 0, dryRunResult.stderr);
    assert.ok(!existsSync(join(dir, ".codex")), "dry-run must not create .codex");
    assert.ok(!existsSync(join(dir, ".agents")), "dry-run must not create .agents");
    assert.ok(
      dryRunResult.stdout.includes("Dry-run complete") || dryRunResult.stdout.includes("Would install"),
      "dry-run must report the actions it would take",
    );
  });
});

test("install-codex.mjs installs Codex agents and skill into the project", () => {
  withTempProject((dir) => {
    const installResult = run("install-codex.mjs", { cwd: dir });
    assert.strictEqual(installResult.status, 0, installResult.stderr);
    const agentFiles = readdirSync(join(dir, ".codex", "agents")).filter((f) =>
      f.endsWith(".toml"),
    );
    assert.ok(agentFiles.length > 0, "Codex agent .toml files must be installed");
    assert.ok(
      existsSync(
        join(dir, ".agents", "skills", "openspec-multiagent", "SKILL.md"),
      ),
      "workflow skill must be installed",
    );
    assert.ok(
      installResult.stdout.includes("CODEX_HOME and user-global Codex files were not touched"),
      "must state CODEX_HOME is not touched",
    );
  });
});

test("install-codex.mjs never writes to CODEX_HOME", () => {
  withTempHome((home) => {
    withTempProject((dir) => {
      const codexHomeResult = run("install-codex.mjs", {
        args: [],
        env: { HOME: home },
        cwd: dir,
      });
      assert.strictEqual(codexHomeResult.status, 0, codexHomeResult.stderr);
      assert.ok(!existsSync(join(home, ".codex")), "CODEX_HOME must not be created");
    });
  });
});

test("install-codex.mjs preserves existing files without --force", () => {
  withTempProject((dir) => {
    const agentDir = join(dir, ".codex", "agents");
    mkdirSync(agentDir, { recursive: true });
    const agent = "developer.toml";
    writeFileSync(join(agentDir, agent), "OLD CONTENT\n");
    const preserveResult = run("install-codex.mjs", { cwd: dir });
    assert.strictEqual(preserveResult.status, 0, preserveResult.stderr);
    assert.strictEqual(
      readFileSync(join(agentDir, agent), "utf8"),
      "OLD CONTENT\n",
      "existing file must be skipped without --force",
    );
    assert.ok(preserveResult.stdout.includes("skipped"), "should report skipped files");
  });
});

test("install-codex.mjs --force overwrites existing files", () => {
  withTempProject((dir) => {
    const agentDir = join(dir, ".codex", "agents");
    mkdirSync(agentDir, { recursive: true });
    const agent = "developer.toml";
    writeFileSync(join(agentDir, agent), "OLD CONTENT\n");
    const forceResult = run("install-codex.mjs", { args: ["--force"], cwd: dir });
    assert.strictEqual(forceResult.status, 0, forceResult.stderr);
    const current = readFileSync(join(agentDir, agent), "utf8");
    assert.ok(!current.includes("OLD CONTENT"), "--force must replace existing content");
    assert.ok(current.includes("developer"), "source agent content must be present");
  });
});

// --- 3. init.mjs host routing ----------------------------------------------

test("init.mjs --help lists --host option", () => {
  const initHelpResult = run("init.mjs", { args: ["--help"] });
  assert.strictEqual(initHelpResult.status, 0, initHelpResult.stderr);
  assert.ok(initHelpResult.stdout.includes("--host"), "help must document --host");
});

test("init.mjs --host bogus exits 2 before writing", () => {
  withTempProject((dir) => {
    const invalidHostResult = run("init.mjs", {
      args: ["--skip-openspec-init", "--host", "bogus"],
      cwd: dir,
    });
    assert.strictEqual(invalidHostResult.status, 2, `expected exit 2 for invalid host, got ${invalidHostResult.status}`);
    assert.ok(
      invalidHostResult.stderr.includes("must be 'opencode' or 'codex'"),
      "should name the valid hosts",
    );
    assert.ok(!existsSync(join(dir, ".opencode")), "invalid host must not write .opencode");
    assert.ok(!existsSync(join(dir, ".codex")), "invalid host must not write .codex");
  });
});

test("init.mjs --host opencode dry-run reports OpenCode host", () => {
  withTempProject((dir) => {
    const opencodeDryRunResult = run("init.mjs", {
      args: ["--skip-openspec-init", "--dry-run", "--host", "opencode"],
      cwd: dir,
    });
    assert.strictEqual(opencodeDryRunResult.status, 0, opencodeDryRunResult.stderr);
    assert.ok(opencodeDryRunResult.stdout.includes("host:    opencode"), "should report OpenCode host");
  });
});

test("init.mjs --host codex dry-run reports Codex host without writes", () => {
  withTempProject((dir) => {
    const codexDryRunResult = run("init.mjs", {
      args: ["--skip-openspec-init", "--dry-run", "--host", "codex"],
      cwd: dir,
    });
    assert.strictEqual(codexDryRunResult.status, 0, codexDryRunResult.stderr);
    assert.ok(codexDryRunResult.stdout.includes("host:    codex"), "should report Codex host");
    assert.ok(
      codexDryRunResult.stdout.includes("Codex VS Code extension must be installed separately"),
      "should mention the extension prerequisite",
    );
    assert.ok(!existsSync(join(dir, ".codex")), "dry-run must not write .codex");
  });
});

test("init.mjs non-interactive without --host retains OpenCode", () => {
  withTempProject((dir) => {
    const nonInteractiveResult = run("init.mjs", {
      args: ["--skip-openspec-init", "--dry-run", "--no-prompt"],
      cwd: dir,
    });
    assert.strictEqual(nonInteractiveResult.status, 0, nonInteractiveResult.stderr);
    assert.ok(nonInteractiveResult.stdout.includes("host:    opencode"), "non-interactive default must be OpenCode");
  });
});

// --- 4. init.mjs Codex host installation (end-to-end via init) ---

test("init.mjs --host codex installs Codex assets and leaves OpenCode untouched", () => {
  withTempProject((dir) => {
    const codexInstallResult = run("init.mjs", {
      args: ["--skip-openspec-init", "--host", "codex"],
      cwd: dir,
    });
    assert.strictEqual(codexInstallResult.status, 0, codexInstallResult.stderr);
    const agentFiles = readdirSync(join(dir, ".codex", "agents")).filter((f) =>
      f.endsWith(".toml"),
    );
    assert.strictEqual(agentFiles.length, 7, "all seven Codex agent .toml files installed");
    assert.ok(
      existsSync(join(dir, ".agents", "skills", "openspec-multiagent", "SKILL.md")),
      "workflow skill installed",
    );
    assert.ok(!existsSync(join(dir, ".opencode")), "OpenCode project files not created by the Codex host");
    assert.ok(codexInstallResult.stdout.includes("host:    codex"), "reports the codex host");
    assert.ok(
      codexInstallResult.stdout.includes("Codex VS Code extension must be installed separately"),
      "mentions the extension prerequisite",
    );
    // The Codex host route skips the OpenCode-only user-global plugin installers.
    assert.ok(
      !codexInstallResult.stdout.includes("plugins/agent-models"),
      "agent model selector plugin not installed for the Codex host",
    );
    assert.ok(
      !codexInstallResult.stdout.includes("plugins/notify"),
      "progress-notifications plugin not installed for the Codex host",
    );
  });
});

test("init.mjs --host opencode dry-run does not install Codex files", () => {
  withTempProject((dir) => {
    const opencodeNoCodexResult = run("init.mjs", {
      args: ["--skip-openspec-init", "--dry-run", "--host", "opencode"],
      cwd: dir,
    });
    assert.strictEqual(opencodeNoCodexResult.status, 0, opencodeNoCodexResult.stderr);
    assert.ok(opencodeNoCodexResult.stdout.includes("host:    opencode"), "reports the opencode host");
    assert.ok(!existsSync(join(dir, ".codex")), "Codex files not created for the OpenCode host");
    assert.ok(!existsSync(join(dir, ".agents")), "Codex skill not created for the OpenCode host");
  });
});

test("init.mjs --host codex preserves existing OpenCode project files", () => {
  withTempProject((dir) => {
    const opencodeAgents = join(dir, ".opencode", "agents");
    mkdirSync(opencodeAgents, { recursive: true });
    writeFileSync(join(opencodeAgents, "architect.md"), "EXISTING OPENCODE AGENT\n");
    const codexPreserveResult = run("init.mjs", {
      args: ["--skip-openspec-init", "--host", "codex"],
      cwd: dir,
    });
    assert.strictEqual(codexPreserveResult.status, 0, codexPreserveResult.stderr);
    assert.ok(
      existsSync(join(dir, ".codex", "agents", "developer.toml")),
      "Codex agents added",
    );
    assert.strictEqual(
      readFileSync(join(opencodeAgents, "architect.md"), "utf8"),
      "EXISTING OPENCODE AGENT\n",
      "existing OpenCode files preserved when adding the Codex host",
    );
  });
});

// --- 5. install-global.mjs behavior (global install command) ---

test("install-global.mjs --help exits 0", () => {
  const helpResult = run("install-global.mjs", { args: ["--help"] });
  assert.strictEqual(helpResult.status, 0, helpResult.stderr);
  assert.ok(helpResult.stdout.includes("install-global.mjs"));
});

test("install-global.mjs --dry-run does not write global files", () => {
  withTempHome((home) => {
    const dryRunResult = run("install-global.mjs", { args: ["--dry-run", "--host", "codex"], env: { HOME: home } });
    assert.strictEqual(dryRunResult.status, 0, dryRunResult.stderr);
    assert.ok(!existsSync(join(home, ".codex")), "dry-run must not create .codex");
    assert.ok(!existsSync(join(home, ".agents")), "dry-run must not create .agents");
    assert.ok(!existsSync(join(home, ".config", "opencode", "agents")), "dry-run must not create OpenCode agents");
    assert.ok(
      dryRunResult.stdout.includes("Dry-run complete") || dryRunResult.stdout.includes("Would install"),
      "dry-run must report the actions it would take",
    );
  });
});

test("install-global.mjs --host codex installs seven agents and skill globally", () => {
  withTempHome((home) => {
    const installResult = run("install-global.mjs", { args: ["--host", "codex"], env: { HOME: home } });
    assert.strictEqual(installResult.status, 0, installResult.stderr);
    const agentFiles = readdirSync(join(home, ".codex", "agents")).filter((f) => f.endsWith(".toml"));
    assert.strictEqual(agentFiles.length, 7, "seven Codex agent .toml files must be installed globally");
    assert.ok(
      existsSync(join(home, ".agents", "skills", "openspec-multiagent", "SKILL.md")),
      "workflow skill must be installed globally",
    );
    assert.ok(
      !existsSync(join(home, ".config", "opencode", "agents")),
      "OpenCode agents must not be installed for the codex host",
    );
  });
});

test("install-global.mjs --host opencode installs OpenCode agents globally", () => {
  withTempHome((home) => {
    const installResult = run("install-global.mjs", { args: ["--host", "opencode"], env: { HOME: home } });
    assert.strictEqual(installResult.status, 0, installResult.stderr);
    const agentFiles = readdirSync(join(home, ".config", "opencode", "agents")).filter((f) => f.endsWith(".md"));
    assert.ok(agentFiles.length > 0, "OpenCode agent .md files must be installed globally");
    assert.ok(!existsSync(join(home, ".codex")), "Codex agents must not be installed for the opencode host");
    assert.ok(!existsSync(join(home, ".agents")), "Codex skill must not be installed for the opencode host");
  });
});

test("install-global.mjs --host both installs OpenCode and Codex globally", () => {
  withTempHome((home) => {
    const installResult = run("install-global.mjs", { args: ["--host", "both"], env: { HOME: home } });
    assert.strictEqual(installResult.status, 0, installResult.stderr);
    const codexAgents = readdirSync(join(home, ".codex", "agents")).filter((f) => f.endsWith(".toml"));
    const opencodeAgents = readdirSync(join(home, ".config", "opencode", "agents")).filter((f) => f.endsWith(".md"));
    assert.strictEqual(codexAgents.length, 7, "seven Codex agents installed for both host");
    assert.ok(opencodeAgents.length > 0, "OpenCode agents installed for both host");
    assert.ok(
      existsSync(join(home, ".agents", "skills", "openspec-multiagent", "SKILL.md")),
      "workflow skill installed for both host",
    );
  });
});

test("install-global.mjs --host bogus exits before writing anything", () => {
  withTempHome((home) => {
    const invalidHostResult = run("install-global.mjs", {
      args: ["--host", "bogus"],
      env: { HOME: home },
    });
    assert.notStrictEqual(invalidHostResult.status, 0, "invalid host must exit non-zero");
    assert.ok(
      invalidHostResult.stderr.includes("must be 'opencode', 'codex' or 'both'"),
      "should name the valid hosts",
    );
    assert.ok(!existsSync(join(home, ".codex")), "invalid host must not create .codex");
    assert.ok(!existsSync(join(home, ".agents")), "invalid host must not create .agents");
    assert.ok(
      !existsSync(join(home, ".config", "opencode", "agents")),
      "invalid host must not create OpenCode agents",
    );
  });
});

test("install-global.mjs preserves existing files without --force", () => {
  withTempHome((home) => {
    const agentDir = join(home, ".codex", "agents");
    mkdirSync(agentDir, { recursive: true });
    const agent = "developer.toml";
    writeFileSync(join(agentDir, agent), "OLD CONTENT\n");
    const preserveResult = run("install-global.mjs", { args: ["--host", "codex"], env: { HOME: home } });
    assert.strictEqual(preserveResult.status, 0, preserveResult.stderr);
    assert.strictEqual(
      readFileSync(join(agentDir, agent), "utf8"),
      "OLD CONTENT\n",
      "existing file must be skipped without --force",
    );
    assert.ok(preserveResult.stdout.includes("skipped"), "should report skipped files");
  });
});

test("install-global.mjs --force overwrites existing files", () => {
  withTempHome((home) => {
    const agentDir = join(home, ".codex", "agents");
    mkdirSync(agentDir, { recursive: true });
    const agent = "developer.toml";
    writeFileSync(join(agentDir, agent), "OLD CONTENT\n");
    const forceResult = run("install-global.mjs", { args: ["--host", "codex", "--force"], env: { HOME: home } });
    assert.strictEqual(forceResult.status, 0, forceResult.stderr);
    const current = readFileSync(join(agentDir, agent), "utf8");
    assert.ok(!current.includes("OLD CONTENT"), "--force must replace existing content");
    assert.ok(current.includes("developer"), "source agent content must be present");
  });
});

test("install-global.mjs never writes to CODEX_HOME outside installed locations", () => {
  withTempHome((home) => {
    const installResult = run("install-global.mjs", { args: ["--host", "codex"], env: { HOME: home } });
    assert.strictEqual(installResult.status, 0, installResult.stderr);
    // Only the intended agent files and skill live under the user home; no
    // separate CODEX_HOME configuration file is created.
    assert.ok(existsSync(join(home, ".codex", "agents", "developer.toml")), "Codex agent installed");
    assert.ok(
      existsSync(join(home, ".agents", "skills", "openspec-multiagent", "SKILL.md")),
      "skill installed",
    );
    assert.ok(
      installResult.stdout.includes("CODEX_HOME and user-global configuration were not touched"),
      "must state CODEX_HOME is not touched outside installed locations",
    );
  });
});

test("install-global.mjs --host codex installs global assets only and does not configure the project", () => {
  withTempHome((home) => {
    withTempProject((project) => {
      const installResult = run("install-global.mjs", {
        args: ["--host", "codex"],
        env: { HOME: home },
        cwd: project,
      });
      assert.strictEqual(installResult.status, 0, installResult.stderr);
      // Global assets are written to the user home...
      assert.ok(existsSync(join(home, ".codex", "agents", "developer.toml")), "Codex agent installed globally");
      assert.ok(
        existsSync(join(home, ".agents", "skills", "openspec-multiagent", "SKILL.md")),
        "workflow skill installed globally",
      );
      // ...but no project files are created or modified in the working directory.
      assert.ok(!existsSync(join(project, ".codex")), "global install must not create a project .codex");
      assert.ok(!existsSync(join(project, ".agents")), "global install must not create a project .agents");
      assert.ok(!existsSync(join(project, ".opencode")), "global install must not create a project .opencode");
    });
  });
});

// --- 6. Codex workflow skill coverage ---

test("codex skill covers all workflow gates, specialist delegation, and decision rules", () => {
  const content = readFileSync(join(CODEX_SKILL_SRC, "SKILL.md"), "utf8");
  for (const section of [
    "Workflow you follow",
    "Specialist delegation",
    "Interaction rules",
    "Read-only reviewers",
  ]) {
    assert.ok(content.includes(section), `SKILL.md must cover the "${section}" section`);
  }
  for (const role of [
    "developer",
    "test-engineer",
    "doc-writer",
    "code-reviewer",
    "security-reviewer",
    "verifier",
  ]) {
    assert.ok(content.includes(role), `SKILL.md must reference specialist role "${role}"`);
  }
  assert.ok(/question tool/.test(content), 'SKILL.md must state it does not use the OpenCode "question" tool');
  assert.ok(/magic word/.test(content), 'SKILL.md must state approval does not require a magic word');
  assert.ok(/natural.?language/i.test(content), "SKILL.md must accept natural-language responses");
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
