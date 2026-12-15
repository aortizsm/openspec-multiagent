#!/usr/bin/env node
// tests/run.mjs - Test suite for the openspec-multiagent installer.
// Runs with plain Node (no third-party dependencies).
//
//   node tests/run.mjs
//   npm run test

import assert from "node:assert";
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  chmodSync,
  copyFileSync,
  mkdtempSync,
  mkdirSync,
  rmSync,
  readdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { delimiter, join, dirname } from "node:path";
import { tmpdir } from "node:os";

import {
  engramAssetName,
  ensureGitIgnoreEntry,
  hasMcpEntry,
  isEngramInstalled,
  mcpConfigFile,
  parseArgs,
  readJsonc,
  REPO_DIR,
  versionAtLeast,
  writeMcpEntry,
} from "../scripts/lib.mjs";

import {
  designGate,
  validateProposalSections,
} from "../scripts/orchestrate.mjs";

// Namespace import used to assert Zen symbols are no longer exported.
import * as lib from "../scripts/lib.mjs";

const SCRIPTS = join(process.cwd(), "scripts");

let passed = 0;
let failed = 0;
let skipped = 0;

function assertDeveloperFunctionalStage(developerPrompt, functionalStage, refinementStage) {
  assert.match(
    developerPrompt.slice(functionalStage, refinementStage),
    /(?:tests|checks).{0,120}(?:pass|green)/s
  );
  assert.match(
    developerPrompt.slice(functionalStage, refinementStage),
    /if no meaningful deterministic test applies, explain why and run applicable project checks/
  );
}

function assertPostRefinementValidation(developerPrompt, refinementStage) {
  assert.match(
    developerPrompt.slice(refinementStage),
    /(?:rerun|run again).{0,120}(?:tests|checks)/s
  );
  assert.match(
    developerPrompt.slice(refinementStage),
    /if any fail, fix the regression and rerun the affected checks/
  );
}

function assertDeveloperRefinementStage(developerPrompt, refinementStage) {
  assertPostRefinementValidation(developerPrompt, refinementStage);
  assert.match(
    developerPrompt.slice(refinementStage),
    /against all 12 clean-code criteria/
  );
  assert.match(
    developerPrompt.slice(refinementStage),
    /every applicable criterion must be satisfied before handoff/
  );
  assert.match(
    developerPrompt.slice(refinementStage),
    /do not add speculative performance optimizations; require an explicit performance requirement or a measured bottleneck/
  );
}

const REVIEWER_SEVERITIES = Object.freeze({
  CRITICAL: "CRITICAL",
  WARNING: "WARNING",
  SUGGESTION: "SUGGESTION",
});

const REVIEWER_CLEAN_CODE_CRITERIA = [
  {
    name: /Prohibited names/,
    rules: [/descriptive noun/i, ...["data", "info", "result", "temp", "item", "value", "obj", "val", "res", "arr", "list", "handle", "process", "util", "helper", "doSomething", "thing", "stuff"].map((name) => new RegExp(`\\b${name}\\b`))],
    severities: [REVIEWER_SEVERITIES.WARNING],
  },
  {
    name: /Function length/,
    rules: [/max 30 lines/i, /> 15 lines/i, /helper functions of max 15 lines/i],
    severities: [REVIEWER_SEVERITIES.WARNING],
  },
  {
    name: /SRP/,
    rules: [/validation \+ transformation \+ persistence/i],
    severities: [REVIEWER_SEVERITIES.WARNING],
  },
  {
    name: /DRY/,
    rules: [/> 5 lines/i, /2\+ files/i, /string\/number\/regex/i, /3\+ sites/i, /named constant/i],
    severities: [REVIEWER_SEVERITIES.WARNING, REVIEWER_SEVERITIES.SUGGESTION],
  },
  {
    name: /Error anti-patterns/,
    rules: [/catch \{\}/i, /\.catch\(\)/i, /without arg/i, /\.catch\(\(\) => \{\}\)/i, /return null/i, /without explanation/i, /throw new Error\(\)/i, /without message/i, /throw new Exception\("error"\)/i],
    severities: [REVIEWER_SEVERITIES.CRITICAL, REVIEWER_SEVERITIES.WARNING],
  },
  {
    name: /Comments/,
    rules: [/forbidden redundant patterns/i, /must explain WHY, not WHAT/i, ...["incrementa", "decrementa", "asigna", "devuelve", "verifica", "procesa", "filtra", "mapea", "cuenta", "compara", "guarda", "carga"].map((verb) => new RegExp(`// ${verb}`))],
    severities: [REVIEWER_SEVERITIES.SUGGESTION],
  },
  {
    name: /One domain per file/,
    rules: [/2\+ domains/i, /auth, persistence, UI, business logic, formatting utils, config/i],
    severities: [REVIEWER_SEVERITIES.WARNING],
  },
  {
    name: /One abstraction level/,
    rules: [/domain operations/i, /low-level calls/i, /json\.parse/i, /JSON\.stringify/i, /fs\.readFileSync/i, /new Date/i, /Math\.floor/i, /Array\.prototype/i, /Object\.\*/i, /String\.prototype/i],
    severities: [REVIEWER_SEVERITIES.WARNING],
  },
  {
    name: /Max parameters/,
    rules: [/max 3 parameters/i, /object or DTO/i],
    severities: [REVIEWER_SEVERITIES.WARNING],
  },
  {
    name: /No boolean flags/,
    rules: [/boolean parameter/i, /changes its behavior/i, /split into two separate functions/i],
    severities: [REVIEWER_SEVERITIES.WARNING],
  },
  {
    name: /Extract conditionals/,
    rules: [/more than 2 conditions/i, /if.{0,4}while/i, /named function/i],
    severities: [REVIEWER_SEVERITIES.WARNING],
  },
  {
    name: /Positive boolean names/,
    rules: [/forbidden negative prefixes/i, /must use positive prefix/i, ...["not", "no", "un", "in", "isNot", "hasNo", "doNot", "dont", "is", "has", "can", "should", "was"].map((prefix) => new RegExp(`\\b${prefix}\\b`))],
    severities: [REVIEWER_SEVERITIES.WARNING],
  },
];

function reviewerCriterionRows(cleanCodeReview) {
  return [...cleanCodeReview.matchAll(/^\s*\|\s*(\d+)\s*\|([^\n]+)$/gm)]
    .map(([line, number]) => {
      const cells = line.split("|");
      const [, , name] = cells;
      const rule = cells.slice(3, -2).join("|");
      const severity = cells.at(-2);
      return { number: Number(number), name, rule, severity };
    });
}

function assertReviewerCriterion(row, expected, index) {
  assert.match(row.name, expected.name);
  for (const rule of expected.rules) assert.match(row.rule, rule);
  const severities = row.severity.match(/\b(?:CRITICAL|WARNING|SUGGESTION)\b/g) ?? [];
  assert.deepStrictEqual(severities, expected.severities, `criterion ${index + 1} severity`);
}

function assertReviewerCleanCodeContract(reviewerPrompt) {
  const start = reviewerPrompt.indexOf("6) Clean Code");
  const end = reviewerPrompt.indexOf("7) Tests");
  const cleanCodeReview = reviewerPrompt.slice(start, end);
  const reviewerCriteria = reviewerCriterionRows(cleanCodeReview);

  assert.strictEqual(reviewerCriteria.length, REVIEWER_CLEAN_CODE_CRITERIA.length);
  assert.match(cleanCodeReview, /Evaluation: check each criterion against the objective rule\. Flag violations with the specified severity\./);
  REVIEWER_CLEAN_CODE_CRITERIA.forEach((expected, index) => {
    const reviewerCriterion = reviewerCriteria[index];
    assert.strictEqual(reviewerCriterion.number, index + 1);
    assertReviewerCriterion(reviewerCriterion, expected, index);
  });
}

test("developer prompt: clean-code refinement follows functional validation", () => {
  const developerPrompt = readFileSync(
    join(process.cwd(), "opencode/agents/developer.md"),
    "utf8"
  ).toLowerCase();
  const functionalStage = developerPrompt.indexOf("**functional stage:**");
  const refinementStage = developerPrompt.indexOf("**clean-code refinement stage:**");

  assert.ok(functionalStage >= 0 && refinementStage > functionalStage);
  assertDeveloperFunctionalStage(developerPrompt, functionalStage, refinementStage);
  assertDeveloperRefinementStage(developerPrompt, refinementStage);
  assert.match(
    developerPrompt,
    /correctness and security.{0,100}(?:throughout|both stages|remain active)/
  );
});

test("code reviewer prompt: evaluates all clean-code criteria with objective severities", () => {
  const reviewerPrompt = readFileSync(
    join(process.cwd(), "opencode/agents/code-reviewer.md"),
    "utf8"
  );
  assertReviewerCleanCodeContract(reviewerPrompt);
});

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

function integrationTest(name, fn) {
  if (process.platform === "win32") {
    skipped += 1;
    console.log(`  ↷ ${name} (Windows shellless npx launch cannot run .cmd shims)`);
    return;
  }
  test(name, fn);
}

function run(script, args = [], env = {}, cwd) {
  return spawnSync("node", [join(SCRIPTS, script), ...args], {
    env: { ...process.env, ...env },
    cwd,
    encoding: "utf8",
  });
}

// ---------------------------------------------------------------------------
// 1. Syntax check of every script
// ---------------------------------------------------------------------------
test("all scripts pass node --check", () => {
  const files = readdirSync(SCRIPTS).filter((f) => f.endsWith(".mjs"));
  for (const file of files) {
    const r = spawnSync("node", ["--check", join(SCRIPTS, file)], {
      encoding: "utf8",
    });
    assert.strictEqual(r.status, 0, `${file}: ${r.stderr}`);
  }
});

// ---------------------------------------------------------------------------
// 2. lib.mjs helpers
// ---------------------------------------------------------------------------
test("parseArgs: --key=value", () => {
  const { flags, values } = parseArgs(["--context7=remote", "--api-key=abc"]);
  assert.strictEqual(values.get("context7"), "remote");
  assert.strictEqual(values.get("api-key"), "abc");
});

test("parseArgs: --key value", () => {
  const { values } = parseArgs(["--context7", "remote"]);
  assert.strictEqual(values.get("context7"), "remote");
});

test("parseArgs: boolean flags", () => {
  const { flags } = parseArgs(["--local", "--dry-run", "--help"]);
  assert.ok(flags.has("local"));
  assert.ok(flags.has("dry-run"));
  assert.ok(flags.has("help"));
});

test("versionAtLeast: equal", () => {
  assert.ok(versionAtLeast([1, 14, 0], [1, 14, 0]));
});

test("versionAtLeast: greater minor", () => {
  assert.ok(versionAtLeast([1, 15, 0], [1, 14, 0]));
});

test("versionAtLeast: lower major", () => {
  assert.ok(!versionAtLeast([1, 14, 0], [2, 0, 0]));
});

test("versionAtLeast: equal major lower minor", () => {
  assert.ok(!versionAtLeast([1, 13, 0], [1, 14, 0]));
});

// ---------------------------------------------------------------------------
// 3. install-context7.mjs --print (no file writes)
// ---------------------------------------------------------------------------
test("install-context7 --print: no key => no Authorization header", () => {
  const r = run("install-context7.mjs", ["--print"]);
  assert.strictEqual(r.status, 0, r.stderr);
  const json = JSON.parse(r.stdout);
  assert.ok(!json.mcp.servers.context7.headers, "should not have headers");
  assert.strictEqual(
    json.mcp.servers.context7.url,
    "https://mcp.context7.com/mcp"
  );
});

test("install-context7 --print: with key => Authorization header present", () => {
  const r = run("install-context7.mjs", [
    "--print",
    "--api-key",
    "ctx7sk-TEST",
  ]);
  assert.strictEqual(r.status, 0, r.stderr);
  const json = JSON.parse(r.stdout);
  assert.ok(json.mcp.servers.context7.headers);
  assert.strictEqual(
    json.mcp.servers.context7.headers.Authorization,
    "Bearer ctx7sk-TEST"
  );
});

test("install-context7 --print: --local => local command entry", () => {
  const r = run("install-context7.mjs", ["--print", "--local"]);
  assert.strictEqual(r.status, 0, r.stderr);
  const json = JSON.parse(r.stdout);
  assert.strictEqual(json.mcp.servers.context7.type, "local");
  assert.ok(json.mcp.servers.context7.command);
  assert.ok(json.mcp.servers.context7.command.includes("@upstash/context7-mcp"));
});

// ---------------------------------------------------------------------------
// 4. install-engram.mjs --print
// ---------------------------------------------------------------------------
test("install-engram --print: local entry with engram mcp", () => {
  const r = run("install-engram.mjs", ["--print"]);
  assert.strictEqual(r.status, 0, r.stderr);
  const json = JSON.parse(r.stdout);
  assert.strictEqual(json.mcp.servers.engram.type, "local");
  assert.ok(json.mcp.servers.engram.command);
  assert.ok(json.mcp.servers.engram.command.includes("mcp"));
});

// ---------------------------------------------------------------------------
// 5. Engram helpers (lib.mjs)
// ---------------------------------------------------------------------------
test("isEngramInstalled returns a boolean", () => {
  assert.ok(typeof isEngramInstalled() === "boolean");
});

test("engramAssetName: linux asset suffix format", () => {
  const name = engramAssetName();
  if (process.platform === "linux") {
    const arch = process.arch === "arm64" ? "arm64" : "amd64";
    assert.strictEqual(name, `_linux_${arch}.tar.gz`);
    assert.ok(name.endsWith(".tar.gz"));
  } else {
    assert.strictEqual(name, null);
  }
});

// ---------------------------------------------------------------------------
// 5.5. MCP helpers (lib.mjs)
// ---------------------------------------------------------------------------
function withTempHome(fn) {
  const home = mkdtempSync(join(tmpdir(), "osm-mcp-home-"));
  const prev = process.env.XDG_CONFIG_HOME;
  process.env.XDG_CONFIG_HOME = home;
  try {
    return fn(home);
  } finally {
    process.env.XDG_CONFIG_HOME = prev;
    rmSync(home, { recursive: true, force: true });
  }
}

test("hasMcpEntry returns a boolean", () => {
  assert.ok(typeof hasMcpEntry("filesystem") === "boolean");
});

test("writeMcpEntry writes entry and hasMcpEntry detects it", () => {
  withTempHome(() => {
    const entry = { type: "local", command: ["npx", "-y", "@modelcontextprotocol/server-filesystem", REPO_DIR] };
    const result = writeMcpEntry("filesystem", entry);
    assert.ok(result.target.endsWith("opencode.json"));
    assert.ok(hasMcpEntry("filesystem"), "hasMcpEntry should detect the entry just written");

    const { data } = readJsonc(result.target);
    assert.ok(data.mcp.servers.filesystem);
    assert.strictEqual(data.mcp.servers.filesystem.type, "local");
    assert.ok(data.mcp.servers.filesystem.command.includes(REPO_DIR));
  });
});

test("writeMcpEntry writes github entry with env", () => {
  withTempHome(() => {
    const entry = {
      type: "local",
      command: ["npx", "-y", "@modelcontextprotocol/server-github"],
      env: { GITHUB_TOKEN: "ghp_testtoken123" },
    };
    writeMcpEntry("github", entry);
    assert.ok(hasMcpEntry("github"));

    const { data } = readJsonc(mcpConfigFile());
    assert.strictEqual(data.mcp.servers.github.env.GITHUB_TOKEN, "ghp_testtoken123");
  });
});

// ---------------------------------------------------------------------------
// 6. init.mjs flags and dry-run
// ---------------------------------------------------------------------------
test("init.mjs --help exits 0", () => {
  const r = run("init.mjs", ["--help"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("openspec-multiagent init"));
});

test("init.mjs --dry-run does not write config", () => {
  const home = mkdtempSync(join(tmpdir(), "osm-home-"));
  try {
    const r = run("init.mjs", ["--dry-run", "--skip-openspec-init"], {
      HOME: home,
    });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(
      !existsSync(join(home, ".config", "opencode", "opencode.json")),
      "dry-run must not write config"
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("init.mjs --context7 bogus exits 2", () => {
  const r = run("init.mjs", [
    "--skip-openspec-init",
    "--context7",
    "bogus",
  ]);
  assert.strictEqual(r.status, 2);
  assert.ok(r.stderr.includes("must be 'remote', 'local' or 'none'"));
});

test("init.mjs --engram bogus exits 2", () => {
  const r = run("init.mjs", [
    "--skip-openspec-init",
    "--engram",
    "bogus",
  ]);
  assert.strictEqual(r.status, 2);
  assert.ok(r.stderr.includes("must be 'local' or 'none'"));
});

// ---------------------------------------------------------------------------
// 7. setup.mjs flags and dry-run
// ---------------------------------------------------------------------------
test("setup.mjs --help lists --dry-run", () => {
  const r = run("setup.mjs", ["--help"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("--dry-run"));
});

test("setup.mjs --dry-run does not write config", () => {
  const home = mkdtempSync(join(tmpdir(), "osm-setup-home-"));
  const prev = process.env.XDG_CONFIG_HOME;
  process.env.XDG_CONFIG_HOME = home;
  try {
    const r = run("setup.mjs", ["--dry-run"], {
      HOME: home,
    });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(
      !existsSync(join(home, "opencode.json")),
      "dry-run must not write config"
    );
  } finally {
    process.env.XDG_CONFIG_HOME = prev;
    rmSync(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 8. check.mjs MCP report
// ---------------------------------------------------------------------------
test("check.mjs --json does not report a git MCP server", () => {
  const home = mkdtempSync(join(tmpdir(), "osm-check-home-"));
  try {
    const r = run("check.mjs", ["--json"], {
      HOME: home,
      XDG_CONFIG_HOME: home,
    });
    let json;
    try {
      json = JSON.parse(r.stdout);
    } catch {
      assert.fail(
        `check.mjs --json did not print JSON (exit ${r.status}): ${r.stderr || r.stdout}`
      );
    }
    assert.ok(
      Array.isArray(json.results) && json.results.length > 0,
      "check.mjs must report at least one result"
    );
    const names = json.results.map((entry) => entry.name);
    assert.ok(
      names.includes("filesystem"),
      `expected a filesystem MCP entry in results: ${names.join(", ")}`
    );
    assert.ok(
      names.includes("github"),
      `expected a github MCP entry in results: ${names.join(", ")}`
    );
    assert.ok(
      !names.includes("git"),
      `unexpected git MCP entry in results: ${names.join(", ")}`
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 9. reinstall.mjs / reset.mjs / install-agents.mjs
// ---------------------------------------------------------------------------

function withTempConfigHome(fn) {
  const home = mkdtempSync(join(tmpdir(), "osm-config-home-"));
  const prev = process.env.XDG_CONFIG_HOME;
  process.env.XDG_CONFIG_HOME = home;
  try {
    return fn(home);
  } finally {
    process.env.XDG_CONFIG_HOME = prev;
    rmSync(home, { recursive: true, force: true });
  }
}

test("reinstall.mjs --help exits 0", () => {
  const r = run("reinstall.mjs", ["--help"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("reinstall.mjs - Reinstall agents"));
});

test("reinstall.mjs --dry-run exits 0 and does not modify anything", () => {
  withTempConfigHome(() => {
    const r = run("reinstall.mjs", ["--dry-run"]);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(
      !existsSync(join(process.env.XDG_CONFIG_HOME, "opencode", "agents")),
      "dry-run must not create agents dir"
    );
    assert.ok(
      !existsSync(join(process.env.XDG_CONFIG_HOME, "opencode", "opencode.json")),
      "dry-run must not write config"
    );
  });
});

test("reset.mjs --help exits 0", () => {
  const r = run("reset.mjs", ["--help"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("reset.mjs - Remove ALL multi-agent setup"));
});

test("orchestrate.mjs --help documents the concurrent phase and all profiles", () => {
  const r = run("orchestrate.mjs", ["--help"]);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("[test-engineer ∥ doc-writer]"), "concurrent phase marker present");
  assert.ok(r.stdout.includes("lite:"), "lists lite profile");
  assert.ok(r.stdout.includes("standard:"), "lists standard profile");
  assert.ok(r.stdout.includes("strict:"), "lists strict profile");
});

test("reset.mjs --dry-run exits 0 and does not modify anything", () => {
  withTempConfigHome(() => {
    const r = run("reset.mjs", ["--dry-run"]);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.ok(
      !existsSync(join(process.env.XDG_CONFIG_HOME, "opencode", "opencode.json")),
      "dry-run must not write config"
    );
  });
});

test("reset.mjs without --confirm exits non-zero", () => {
  withTempConfigHome(() => {
    const r = run("reset.mjs", []);
    assert.strictEqual(r.status, 1, "reset without --confirm must exit non-zero");
    assert.ok(r.stderr.includes("requires --confirm"), "should mention --confirm");
  });
});

test("install-agents.mjs --force overwrites existing agent files", () => {
  withTempConfigHome(() => {
    const target = join(process.env.XDG_CONFIG_HOME, "opencode", "agents");
    mkdirSync(target, { recursive: true });
    const agent = "developer.md";
    writeFileSync(join(target, agent), "OLD CONTENT\n");
    const r = run("install-agents.mjs", ["--force"]);
    assert.strictEqual(r.status, 0, r.stderr);
    const current = readFileSync(join(target, agent), "utf8");
    assert.ok(!current.includes("OLD CONTENT"), "--force must replace existing content");
    assert.ok(current.includes("description:"), "source agent content must be present");
  });
});

test("install-agents.mjs without --force skips existing agent files", () => {
  withTempConfigHome(() => {
    const target = join(process.env.XDG_CONFIG_HOME, "opencode", "agents");
    mkdirSync(target, { recursive: true });
    const agent = "developer.md";
    writeFileSync(join(target, agent), "OLD CONTENT\n");
    const r = run("install-agents.mjs", []);
    assert.strictEqual(r.status, 0, r.stderr);
    const current = readFileSync(join(target, agent), "utf8");
    assert.strictEqual(
      current,
      "OLD CONTENT\n",
      "existing file must be skipped without --force"
    );
    assert.ok(r.stdout.includes("skipped"), "should report skipped files");
  });
});

test("install-agents.mjs fresh install omits fast-architect", () => {
  withTempConfigHome(() => {
    const installed = run("install-agents.mjs", []);
    assert.strictEqual(installed.status, 0, installed.stderr);
    const target = join(process.env.XDG_CONFIG_HOME, "opencode", "agents");
    assert.ok(!existsSync(join(target, "fast-architect.md")));
  });
});

// ---------------------------------------------------------------------------
// ensureGitIgnoreEntry: runtime log ignore rule (task 2.2)
// ---------------------------------------------------------------------------

function withTempProjectForGitignore(fn) {
  const dir = mkdtempSync(join(tmpdir(), "osm-gitignore-"));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("ensureGitIgnoreEntry: adds .opencode/run/ to an absent .gitignore", () => {
  withTempProjectForGitignore((dir) => {
    const added = ensureGitIgnoreEntry(dir, ".opencode/run/");
    assert.strictEqual(added, true, "pattern must be added when absent");
    const content = readFileSync(join(dir, ".gitignore"), "utf8");
    assert.ok(content.includes(".opencode/run/"), ".gitignore must contain the pattern");
  });
});

test("ensureGitIgnoreEntry: does not duplicate an existing pattern (repeat-run idempotent)", () => {
  withTempProjectForGitignore((dir) => {
    writeFileSync(join(dir, ".gitignore"), "node_modules/\n");
    const first = ensureGitIgnoreEntry(dir, ".opencode/run/");
    const second = ensureGitIgnoreEntry(dir, ".opencode/run/");
    assert.strictEqual(first, true, "first call adds the pattern");
    assert.strictEqual(second, false, "repeat call must not add again");
    const content = readFileSync(join(dir, ".gitignore"), "utf8");
    assert.strictEqual(
      (content.match(/\.opencode\/run\//g) || []).length,
      1,
      "pattern must appear exactly once",
    );
  });
});

test("ensureGitIgnoreEntry: dry-run does not write the file", () => {
  withTempProjectForGitignore((dir) => {
    const added = ensureGitIgnoreEntry(dir, ".opencode/run/", { dryRun: true });
    assert.strictEqual(added, true, "dry-run reports it would add");
    assert.ok(!existsSync(join(dir, ".gitignore")), "dry-run must not create .gitignore");
  });
});

test("ensureGitIgnoreEntry: preserves comments and unrelated entries (existing-file)", () => {
  withTempProjectForGitignore((dir) => {
    writeFileSync(join(dir, ".gitignore"), "# comment\nnode_modules/\n*.log\n");
    ensureGitIgnoreEntry(dir, ".opencode/run/");
    const content = readFileSync(join(dir, ".gitignore"), "utf8");
    assert.ok(content.includes("# comment"), "comment preserved");
    assert.ok(content.includes("node_modules/"), "unrelated entry preserved");
    assert.ok(content.includes("*.log"), "unrelated entry preserved");
    assert.ok(content.includes(".opencode/run/"), "pattern added");
  });
});

test("reinstall non-dry-run overwrites agent files and reconfigures MCP servers", () => {
  withTempConfigHome(() => {
    const r = run("reinstall.mjs", []);
    assert.strictEqual(r.status, 0, r.stderr);

    const agentDir = join(process.env.XDG_CONFIG_HOME, "opencode", "agents");
    const agentFiles = readdirSync(agentDir).filter((f) => f.endsWith(".md"));
    assert.ok(agentFiles.length > 0, "agent files must be copied to target dir");
    assert.ok(
      existsSync(join(agentDir, "developer.md")),
      "developer.md must be copied to target dir"
    );

    const configPath = join(process.env.XDG_CONFIG_HOME, "opencode", "opencode.json");
    const { data: configData } = readJsonc(configPath);
    assert.ok(configData.mcp.servers.openspec, "openspec MCP entry present");
    assert.ok(configData.mcp.servers.context7, "context7 MCP entry present");
    assert.ok(configData.mcp.servers.engram, "engram MCP entry present");
    assert.ok(configData.mcp.servers.codegraph, "codegraph MCP entry present");
  });
});

test("reset --confirm removes agent files, MCP entries and local .opencode/agents", () => {
  withTempConfigHome(() => {
    // Build a fresh state: copy agents into XDG config dir and write MCP entries
    const agentDir = join(process.env.XDG_CONFIG_HOME, "opencode", "agents");
    mkdirSync(agentDir, { recursive: true });
    writeFileSync(join(agentDir, "developer.md"), "# developer\n");
    writeFileSync(join(agentDir, "architect.md"), "# architect\n");

    const configPath = join(process.env.XDG_CONFIG_HOME, "opencode", "opencode.json");
    writeFileSync(
      configPath,
      JSON.stringify(
        {
          mcp: {
            servers: {
              openspec: { type: "local", command: ["openspec-mcp"] },
              context7: { type: "remote", url: "https://mcp.context7.com/mcp" },
              engram: { type: "local", command: ["engram", "mcp"] },
              codegraph: { type: "local", command: ["codegraph", "mcp"] },
            },
          },
        },
        null,
        2
      )
    );

    // Run reset in a temp cwd so local .opencode/agents is not the repo dir
    const tmpCwd = mkdtempSync(join(tmpdir(), "osm-reset-cwd-"));
    try {
      const localAgents = join(tmpCwd, ".opencode", "agents");
      mkdirSync(localAgents, { recursive: true });
      writeFileSync(join(localAgents, "developer.md"), "# developer\n");

      const r = run("reset.mjs", ["--confirm"], {}, tmpCwd);
      assert.strictEqual(r.status, 0, r.stderr);

      // Agent files removed from XDG config dir
      assert.ok(
        !existsSync(join(agentDir, "developer.md")),
        "XDG agent file must be removed"
      );
      assert.ok(
        !existsSync(join(agentDir, "architect.md")),
        "XDG architect.md must be removed"
      );

      // MCP entries removed from config
      const { data: configData } = readJsonc(configPath);
      assert.ok(!configData.mcp.servers.openspec, "openspec entry removed");
      assert.ok(!configData.mcp.servers.context7, "context7 entry removed");
      assert.ok(!configData.mcp.servers.engram, "engram entry removed");
      assert.ok(!configData.mcp.servers.codegraph, "codegraph entry removed");

      // Local .opencode/agents removed cleanly
      assert.ok(!existsSync(localAgents), "local .opencode/agents must be removed");
    } finally {
      rmSync(tmpCwd, { recursive: true, force: true });
    }
  });
});

// ---------------------------------------------------------------------------
// Architect prompt contract regression
// ---------------------------------------------------------------------------
const architectPrompt = readFileSync(
  join(process.cwd(), "opencode/agents/architect.md"),
  "utf8"
);

function assertDirectDatabaseAuthorization() {
  assert.match(architectPrompt, /explicitly asks you to review a table/i);
  assert.match(architectPrompt, /request authorizes this read-only review/i);
  assert.match(architectPrompt, /routine confirmation/i);
  assert.match(architectPrompt, /existing query client/i);
  assert.match(architectPrompt, /ask the user to run the query/i);
  assert.match(architectPrompt, /do not refuse generically/i);
  assert.match(architectPrompt, /SQL Server.{0,80}(client|configured)|(?:client|configured).{0,80}SQL Server/i);
}

function assertExpectedRecordVerification() {
  assert.match(architectPrompt, /expected behavior includes creating records/i);
  assert.match(architectPrompt, /relevant logs/i);
  assert.match(architectPrompt, /affected records/i);
  assert.match(architectPrompt, /Compare observed records and relationships with the expected outcome/i);
  assert.match(architectPrompt, /report evidence and discrepancies instead of claiming success/i);
}

function assertSafeQueryConstruction() {
  assert.match(architectPrompt, /Execute only read-only `SELECT` statements/i);
  assert.match(architectPrompt, /\bDML\b|\bDDL\b|stored.procedure/i);
  assert.match(architectPrompt, /Never issue DML, DDL, stored-procedure execution, or any database-mutating command/i);
  assert.match(architectPrompt, /Bind every untrusted filter value.{0,100}parameter-binding mechanism/i);
  assert.match(architectPrompt, /If the client cannot bind.{0,100}pause/i);
  assert.match(architectPrompt, /client cannot bind.{0,100}concrete blocker/i);
  assert.match(architectPrompt, /never concatenate or interpolate untrusted values into SQL or shell command strings/i);
  assert.match(architectPrompt, /trusted project schema metadata/i);
  assert.match(architectPrompt, /validate.{0,60}that metadata/i);
  assert.match(architectPrompt, /quote them using the client's conventions/i);
  assert.match(architectPrompt, /untrusted.{0,100}shell command strings/i);
  assert.match(architectPrompt, /pause if a query cannot(?: otherwise)? be constructed safely/i);
  assert.match(architectPrompt, /Do not install or configure database tooling or change connection settings/i);
}

function assertSensitiveOutputAndBlockers() {
  assert.match(architectPrompt, /credentials|secret|\.env/i);
  assert.match(architectPrompt, /Do not print .*credentials, connection strings, or secret-bearing command output/i);
  assert.match(architectPrompt, /Select only rows and columns needed for the review/i);
  assert.match(architectPrompt, /redact secrets and unrelated sensitive values/i);
  assert.match(architectPrompt, /If configuration, credentials, or a query client are unusable/i);
  assert.match(architectPrompt, /concrete blocker.{0,80}actionable next step/i);
  assert.match(architectPrompt, /smallest actionable next step/i);
  assert.match(architectPrompt, /pause and ask a focused clarification instead of guessing or connecting to an unintended target/i);
}

test("architect prompt: authorizes explicit read-only table reviews", assertDirectDatabaseAuthorization);
test("architect prompt: verifies expected database records", assertExpectedRecordVerification);
test("architect prompt: constructs queries with safe input boundaries", assertSafeQueryConstruction);
test("architect prompt: protects sensitive output and reports blockers", assertSensitiveOutputAndBlockers);

// ---------------------------------------------------------------------------
// Architect prompt contract regression: project command execution
// ---------------------------------------------------------------------------

const ARCHITECT_SOURCE_PROMPT = join(process.cwd(), "opencode", "agents", "architect.md");
const ARCHITECT_INSTALLED_PROMPT = join(process.cwd(), ".opencode", "agents", "architect.md");
const DEVELOPER_SOURCE_PROMPT = join(process.cwd(), "opencode", "agents", "developer.md");
const DEVELOPER_INSTALLED_PROMPT = join(process.cwd(), ".opencode", "agents", "developer.md");

function readArchitectPromptAt(path) {
  return readFileSync(path, "utf8");
}

function assertExecutionMandate(prompt) {
  assert.match(prompt, /can execute shell commands directly/i);
  assert.match(prompt, /delegate the project's heavy commands to `@developer`/i);
  assert.match(prompt, /run exactly that command/i);
  assert.match(prompt, /raw output verbatim/i);
  assert.match(prompt, /change no file/i);
  // cheap loop/inspection commands stay local to the architect loop
  assert.match(prompt, /OpenSpec CLI/i);
  assert.match(prompt, /read-only git inspection/i);
  // the open set: heavy commands are delegated whether named here or not
  assert.match(prompt, /whether named here or not/i);
}

function assertDatabaseReviewsStayLocal(prompt) {
  assert.match(prompt, /read-only database reviews stay with you/i);
  assert.match(prompt, /query the configured client yourself/i);
  assert.match(prompt, /under the database-review rules above/i);
}

function assertAntiDelegationRule(prompt) {
  assert.match(prompt, /never ask the user to run a command/i);
  assert.match(prompt, /general inability to execute commands/i);
}

function assertAllowlistRemoved(prompt) {
  assert.ok(
    !prompt.includes("You MAY run read-only verification commands"),
    "la allowlist cerrada de solo lectura debe haber desaparecido"
  );
  assert.ok(
    !prompt.includes("You NEVER implement anything yourself"),
    "la prohibición categórica de implementar debe haber desaparecido"
  );
}

function assertEditingBoundary(prompt) {
  assert.match(prompt, /@developer['`]*s work/i);
  assert.match(prompt, /delegated through a `tasks\.md` row/i);
  assert.ok(
    !/may also edit source code/i.test(prompt),
    "el over-grant 'may also edit source code' no debe reaparecer"
  );
}

test("architect source prompt: execution mandate and anti-delegation rule", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertExecutionMandate(prompt);
  assertAntiDelegationRule(prompt);
  assertDatabaseReviewsStayLocal(prompt);
});

test("architect source prompt: closed read-only allowlist removed", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertAllowlistRemoved(prompt);
});

test("architect source prompt: editing boundary maintained", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertEditingBoundary(prompt);
});

test("architect installed copy: execution mandate and anti-delegation rule", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertExecutionMandate(prompt);
  assertAntiDelegationRule(prompt);
  assertDatabaseReviewsStayLocal(prompt);
});

test("architect installed copy: closed read-only allowlist removed", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertAllowlistRemoved(prompt);
});

test("architect installed copy: editing boundary maintained", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertEditingBoundary(prompt);
});

function assertConcreteBlockerAndNextStep(prompt) {
  assert.match(prompt, /if a command fails or a tool is missing/i);
  assert.match(prompt, /report the concrete blocker.{0,60}smallest next step/i);
}

function assertNonMutatingInspection(prompt) {
  assert.match(prompt, /non-mutating/i);
  assert.match(prompt, /--dry-run/);
  assert.match(prompt, /report what it would change/);
  assert.ok(
    !/prefer non-mutating modes when the tool offers them/i.test(prompt),
    "la preferencia blanda de no mutar fue reemplazada por la regla vinculante"
  );
}

test("architect source prompt: reports concrete blocker and smallest next step", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertConcreteBlockerAndNextStep(prompt);
});

test("architect source prompt: prefers non-mutating inspection modes", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertNonMutatingInspection(prompt);
});

function assertMutationNeedsUserRequest(prompt) {
  assert.match(prompt, /cannot run without mutating the project/i);
  assert.match(prompt, /user did not ask for it/i);
  assert.match(
    prompt,
    /report what it would change and do not run it unless the user then asks/i,
    "el architect debe reportar y no ejecutar salvo que el usuario lo pida"
  );
  assert.ok(
    !/report what it would change before running it/i.test(prompt),
    "la redacción superada 'report what it would change before running it' no debe persistir"
  );
}

test("architect source prompt: does not mutate without user request", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertMutationNeedsUserRequest(prompt);
});

test("architect installed copy: does not mutate without user request", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertMutationNeedsUserRequest(prompt);
});

test("architect installed copy is byte-identical to source", () => {
  const source = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  const installed = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assert.strictEqual(
    installed,
    source,
    "installed .opencode/agents/architect.md must be byte-identical to opencode/agents/architect.md"
  );
});

test("architect source prompt: meets the 25% byte-size reduction target", () => {
  // Acceptance criterion: architect prompt at most 75% of the recorded
  // 33,654-byte baseline, i.e. at least a 25% reduction in input context.
  const BASELINE_BYTES = 33654;
  const MAX_BYTES = Math.floor(BASELINE_BYTES * 0.75); // 25240
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  const bytes = Buffer.byteLength(prompt, "utf8");
  assert.ok(
    bytes <= MAX_BYTES,
    `architect prompt is ${bytes} bytes, must be at most ${MAX_BYTES} bytes (<= 75% of the ${BASELINE_BYTES}-byte baseline, >= 25% reduction)`
  );
});

function assertDeveloperRunAndReportContract(prompt) {
  assert.match(prompt, /run exactly that command/i);
  assert.match(prompt, /raw output verbatim/i);
  assert.match(prompt, /change no file/i);
}

test("developer source prompt: run-and-report command contract", () => {
  const prompt = readFileSync(DEVELOPER_SOURCE_PROMPT, "utf8");
  assertDeveloperRunAndReportContract(prompt);
});

test("developer installed copy: run-and-report command contract", () => {
  const prompt = readFileSync(DEVELOPER_INSTALLED_PROMPT, "utf8");
  assertDeveloperRunAndReportContract(prompt);
});

test("developer installed copy is byte-identical to source", () => {
  const source = readFileSync(DEVELOPER_SOURCE_PROMPT, "utf8");
  const installed = readFileSync(DEVELOPER_INSTALLED_PROMPT, "utf8");
  assert.strictEqual(
    installed,
    source,
    "installed .opencode/agents/developer.md must be byte-identical to opencode/agents/developer.md"
  );
});

// ---------------------------------------------------------------------------
// Architect prompt contract regression: editing boundary
// ---------------------------------------------------------------------------

const EDITABLE_RESOURCES = Object.freeze([
  "openspec/**",
  "AGENTS.md",
  "opencode/agents/*",
  ".opencode/agents/*",
  "README.md",
  "docs/**",
]);

function extractFrontmatter(prompt) {
  const opening = prompt.indexOf("---\n");
  const body = prompt.slice(opening + 4);
  const closing = body.indexOf("\n---");
  return body.slice(0, closing);
}

function assertDeclaredWritableResourcesPresent(prompt) {
  const frontmatter = extractFrontmatter(prompt);
  for (const resource of EDITABLE_RESOURCES) {
    const escaped = escapeRegExp(resource);
    const grant = new RegExp(`action: edit\\s+resource: "${escaped}"\\s+effect: allow`, "g");
    assert.strictEqual(
      countOccurrences(prompt, grant),
      1,
      `edit grant on ${resource} must appear exactly once (frontmatter only)`,
    );
    assert.ok(grant.test(frontmatter), `edit grant on ${resource} missing from frontmatter`);
  }
}

function assertDelegationRulePresent(prompt) {
  assert.match(prompt, /tests, application source and `scripts\/\*\*`/i);
  assert.match(prompt, /delegated through a `tasks\.md` row/i);
  assert.match(prompt, /because they change verifiable behaviour/i);
  assertPhraseAppearsOnce(
    prompt,
    "Your writable resources are",
    "writable-resources phrase must appear exactly once",
  );
  assertPhraseAppearsOnce(
    prompt,
    "Never use shell commands to edit files",
    "no-shell-editing phrase must appear exactly once",
  );
}

function assertPhraseAppearsOnce(prompt, phrase, message) {
  assert.strictEqual(
    countOccurrences(prompt, phrase),
    1,
    message,
  );
}

function assertShellEditingAbsent(prompt) {
  // The old note positively instructed shell editing: "use shell commands (sed, echo, redirection)...".
  assert.ok(
    !/use shell commands[\s\S]{0,100}?(?:sed|echo|redirection)/i.test(prompt),
    "no positive instruction to edit via shell commands (sed, echo, redirection)",
  );
  assert.ok(
    !/## File Editing Permissions/i.test(prompt),
    "## File Editing Permissions section must be absent",
  );
  // redirection is anchored to the shell-editing sentence; legitimate standalone uses are allowed.
  assert.ok(
    !/(?:sed|echo|shell commands|File Editing Permissions)[\s\S]{0,100}?redirection|redirection[\s\S]{0,100}?(?:sed|echo|shell commands|File Editing Permissions)/i.test(prompt),
    "redirection must not be presented as a shell editing route",
  );
}

function assertEditAllowlistGrantsDeclaredResources(prompt) {
  const frontmatter = extractFrontmatter(prompt);
  assert.ok(
    /action: edit\s+resource: "\*"\s+effect: deny/.test(frontmatter),
    'frontmatter edit allowlist must deny resource: "*"',
  );
  assert.ok(
    !/action: edit\s+resource: "\*"\s+effect: allow/.test(frontmatter),
    'frontmatter must not allow resource: "*" under action: edit',
  );
  assertAllowedResourcesEqualDeclared(frontmatter);
}

function assertAllowedResourcesEqualDeclared(frontmatter) {
  const allowed = editAllowResources(frontmatter);
  assert.deepStrictEqual(
    [...allowed].sort(),
    [...EDITABLE_RESOURCES].sort(),
    'frontmatter edit allow must grant exactly the declared writable resources',
  );
}

// Parse the frontmatter entry by entry instead of with a single ordered
// regex: OpenCode reads the frontmatter as YAML, where key order inside an
// entry is not meaningful, so an added entry with `effect:` before
// `resource:` still grants the permission in practice. Splitting on
// `- action: ` isolates each block, so `resource` and `effect` are read from
// the same entry regardless of their relative order, and a later entry cannot
// bleed into the previous block's captured values.
function editAllowResources(frontmatter) {
  const allowed = new Set();
  const blocks = frontmatter.split(/- action: /);
  blocks.shift(); // descarta el encabezado anterior a la primera entrada
  for (const block of blocks) {
    if (blockAction(block) !== "edit") continue;
    const resource = blockResource(block);
    const effect = blockEffect(block);
    if (resource !== null && effect === "allow") allowed.add(resource);
  }
  return allowed;
}

function blockAction(block) {
  const action = /^(\w+)/.exec(block);
  return action === null ? null : action[1];
}

function blockResource(block) {
  const match = /resource: "([^"]+)"/.exec(block);
  return match === null ? null : match[1];
}

function blockEffect(block) {
  const match = /effect: (allow|deny)/.exec(block);
  return match === null ? null : match[1];
}

function assertEditAllowlistExcludesBehaviourFiles(prompt) {
  // Tests, application source code and scripts are not writable resources;
  // they are delegated to @developer through a tasks.md row.
  // Redundant with the exact-set check above; kept as an explicit,
  // readable assertion of the behaviour-file exclusion.
  for (const resource of ["tests/*", "scripts/**"]) {
    const escaped = escapeRegExp(resource);
    const pattern = new RegExp(`action: edit\\s+resource: "${escaped}"\\s+effect: allow`);
    assert.ok(
      !pattern.test(prompt),
      `edit allowlist must not grant edit on ${resource}`,
    );
  }
}

test("architect source prompt: declared writable resources present", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertDeclaredWritableResourcesPresent(prompt);
});

test("architect source prompt: delegation rule for tests source scripts present", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertDelegationRulePresent(prompt);
});

test("architect source prompt: no shell-editing instruction remains", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertShellEditingAbsent(prompt);
});

test("architect source prompt: edit allowlist grants declared resources and keeps star deny", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertEditAllowlistGrantsDeclaredResources(prompt);
});

test("architect installed copy: declared writable resources present", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertDeclaredWritableResourcesPresent(prompt);
});

test("architect installed copy: delegation rule for tests source scripts present", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertDelegationRulePresent(prompt);
});

test("architect installed copy: no shell-editing instruction remains", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertShellEditingAbsent(prompt);
});

test("architect installed copy: edit allowlist grants declared resources and keeps star deny", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertEditAllowlistGrantsDeclaredResources(prompt);
});

test("architect source prompt: edit allowlist denies tests and scripts", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertEditAllowlistExcludesBehaviourFiles(prompt);
});

test("architect installed copy: edit allowlist denies tests and scripts", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertEditAllowlistExcludesBehaviourFiles(prompt);
});

// ---------------------------------------------------------------------------
// 10.5. Architect prompt contract regression: single definition
//       (capability: agent-definition-integrity)
// ---------------------------------------------------------------------------

const EXPECTED_HEADINGS = Object.freeze([
  "## Read-only Database Reviews",
  "A) Preflight",
  "B) Project awareness",
  "## Aprobación del diseño y ejecución del change",
  "C) Discovery and alignment",
  "## Memory (Engram)",
  "## OpenSpec Guidance",
  "D) Subagent delegation — pass full context",
  "E) Implementation and review loop",
  "F) Close the spec (archive)",
]);

// Secciones que existen en una sola copia y deben sobrevivir byte a byte.
const UNIQUE_SECTIONS = Object.freeze([
  "## Read-only Database Reviews",
  "D) Subagent delegation — pass full context",
  "E) Implementation and review loop",
  "F) Close the spec (archive)",
]);

function countOccurrences(text, pattern) {
  const regex = pattern instanceof RegExp
    ? pattern
    : new RegExp(escapeRegExp(pattern), "g");
  return (text.match(regex) || []).length;
}

function assertFrontmatterDelimiters(prompt, where) {
  const delimiterCount = (prompt.match(/^---$/gm) || []).length;
  assert.strictEqual(
    delimiterCount,
    2,
    `${where}: exactly two --- delimiters (frontmatter only)`,
  );
}

function assertExpectedHeadingsUnique(prompt, where) {
  for (const heading of EXPECTED_HEADINGS) {
    assert.strictEqual(
      countOccurrences(prompt, heading),
      1,
      `${where}: heading "${heading}" must appear exactly once`,
    );
  }
}

function assertNoBodyPermissions(prompt, where) {
  const frontmatterEnd = prompt.indexOf("\n---\n", 4);
  const body = prompt.slice(frontmatterEnd + 5);
  assert.ok(
    !/^permissions:\s*$/m.test(body),
    `${where}: permissions: must not appear outside the frontmatter`,
  );
}

function assertUniqueSectionsPresent(prompt, where) {
  for (const section of UNIQUE_SECTIONS) {
    assert.ok(
      countOccurrences(prompt, section) === 1,
      `${where}: unique section "${section}" must be present exactly once`,
    );
  }
}

function allHeadings(text) {
  const marked = (text.match(/^#{1,6} .+$/gm) || []);
  const lettered = (text.match(/^[A-F]\) .+$/gm) || []);
  return [...marked, ...lettered];
}

function assertNoRepeatedHeadings(prompt, where) {
  for (const heading of allHeadings(prompt)) {
    assert.strictEqual(
      countOccurrences(prompt, heading),
      1,
      `${where}: heading "${heading}" appears more than once`,
    );
  }
}

function assertSingleDefinition(prompt, where) {
  assertFrontmatterDelimiters(prompt, where);
  assertExpectedHeadingsUnique(prompt, where);
  assertNoBodyPermissions(prompt, where);
  assertUniqueSectionsPresent(prompt, where);
  assertNoRepeatedHeadings(prompt, where);
}

test("architect source prompt: single definition (agent-definition-integrity)", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertSingleDefinition(prompt, "fuente");
});

test("architect installed copy: single definition (agent-definition-integrity)", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertSingleDefinition(prompt, "instalado");
});


// ---------------------------------------------------------------------------
// 10. Architect prompt contract regression: question menu rule
// ---------------------------------------------------------------------------

function assertPromptIncludes(prompt, pattern, message) {
  assert.match(prompt, pattern, message);
}

function assertMenuRulePresent(prompt, where) {
  assertPromptIncludes(prompt, /OpenCode `question` tool/, `${where}: las preguntas se hacen con el menú de OpenCode`);
  assertPromptIncludes(prompt, /every question/i, `${where}: la regla cubre toda pregunta al usuario`);
  assertPromptIncludes(prompt, /free-form answer/, `${where}: el menú ofrece respuesta libre y no limita la respuesta`);
  assertPromptIncludes(prompt, /one call/i, `${where}: las preguntas de una ronda se preguntan en una sola llamada`);
  assertPromptIncludes(prompt, /does not add intermediate approvals to the loop/, `${where}: la regla no añade aprobaciones intermedias`);
}

function assertOldDiscoveryInstructionAbsent(prompt, where) {
  assert.ok(!prompt.includes("NOT the `question` tool"), `${where}: la instrucción antigua "NOT the question tool" debe haber desaparecido`);
  assert.ok(!prompt.includes("List questions with numbered items"), `${where}: "List questions with numbered items" debe haber desaparecido`);
  assert.match(prompt, /Never present a question as a numbered list/i, `${where}: prohíbe presentar preguntas como lista numerada`);
  assert.ok(!/natural conversation/i.test(prompt), `${where}: no debe quedar la instrucción antigua de "natural conversation"`);
}

test("architect source prompt: question menu rule replaces discovery-questions bullet", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT);
  assertMenuRulePresent(prompt, "fuente");
  assertOldDiscoveryInstructionAbsent(prompt, "fuente");
});

test("architect installed copy: question menu rule replaces discovery-questions bullet", () => {
  const prompt = readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT);
  assertMenuRulePresent(prompt, "instalado");
  assertOldDiscoveryInstructionAbsent(prompt, "instalado");
});

// ---------------------------------------------------------------------------
// 10.10. Architect prompt contract regression: restored delegation checklist
//        (correction round 1, CR-001)
// ---------------------------------------------------------------------------

function assertDelegationChecklistPresent(prompt, where) {
  assert.match(prompt, /D\) Subagent delegation — pass full context/, `${where}: delegation section heading present`);
  assert.match(prompt, /Delegation checklist/i, `${where}: delegation checklist present`);
  for (const field of ["Change name", "Summary", "Tech stack", "Existing patterns", "Constraints", "Scope", "Artifacts", "Acceptance"]) {
    assert.match(prompt, new RegExp(field), `${where}: delegation field "${field}" present`);
  }
  assert.match(prompt, /@developer/, `${where}: @developer role handoff present`);
  assert.match(prompt, /@test-engineer/, `${where}: @test-engineer role handoff present`);
  assert.match(prompt, /@ux-designer/, `${where}: @ux-designer role handoff present`);
  assert.match(prompt, /Never delegate with only a change name/, `${where}: anti-short-delegation rule present`);
  assert.ok(
    !/AGENTS\.md \(delegation section\)/.test(prompt),
    `${where}: must not point to the nonexistent AGENTS.md delegation section`,
  );
}

test("architect source prompt: restored delegation checklist replaces missing AGENTS section (CR-001)", () => {
  assertDelegationChecklistPresent(readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT), "fuente");
});

test("architect installed copy: restored delegation checklist replaces missing AGENTS section (CR-001)", () => {
  assertDelegationChecklistPresent(readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT), "instalado");
});

// ---------------------------------------------------------------------------
// 10.9. Architect prompt contract regression: execution-mode question
//       (change architect-asks-execution-mode)
// ---------------------------------------------------------------------------

function assertExecutionModeQuestion(prompt, where) {
  assertPromptIncludes(
    prompt,
    /automatic.{0,160}assisted|assisted.{0,160}automatic/i,
    `${where}: offers automatic and assisted execution mode`
  );
  assertPromptIncludes(
    prompt,
    /OpenCode `question` menu/i,
    `${where}: asks through the OpenCode question menu`
  );
  assertPromptIncludes(
    prompt,
    /before any discovery or proposal/i,
    `${where}: asks before discovery or proposal`
  );
  assertPromptIncludes(
    prompt,
    /free-form answer/,
    `${where}: free-form answer always available`
  );
  assertPromptIncludes(
    prompt,
    /honor.{0,160}without re-asking|without re-asking.{0,160}honor/i,
    `${where}: honors a pre-specified mode without re-asking`
  );
  assertPromptIncludes(
    prompt,
    /do not proceed to discovery or proposal until the user answers/i,
    `${where}: does not proceed until the user answers`
  );
}

test("architect source prompt: asks execution mode via question menu before discovery/proposal", () => {
  assertExecutionModeQuestion(readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT), "fuente");
});

test("architect installed copy: asks execution mode via question menu before discovery/proposal", () => {
  assertExecutionModeQuestion(readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT), "instalado");
});

const SUBAGENT_FILES = Object.freeze([
  "developer.md",
  "code-reviewer.md",
  "security-reviewer.md",
  "verifier.md",
  "ux-designer.md",
  "repo-scout.md",
  "diff-summarizer.md",
  "test-engineer.md",
]);

const SUBAGENT_DELEGATION_REGEX =
  /report.{0,40}@architect.{0,80}OpenCode selection menu.{0,80}question.{0,40}tool.{0,40}selectable options.{0,80}Subagents cannot invoke the question tool directly/is;

function assertSubagentsReportQuestionsToArchitect() {
  for (const file of SUBAGENT_FILES) {
    for (const dir of ["opencode/agents", ".opencode/agents"]) {
      const path = join(process.cwd(), dir, file);
      const content = readFileSync(path, "utf8");
      assert.ok(
        SUBAGENT_DELEGATION_REGEX.test(content),
        `${dir}/${file} debe delegar preguntas al @architect mediante el menú de selección de OpenCode y declarar que el subagente no invoca la herramienta`,
      );
    }
  }
}

// command-runner deliberately does NOT delegate user questions via the menu:
// per CR-001 it reports blockers to @architect directly and never invokes the
// question tool, so it is excluded from the question-menu delegation roster.
test("command-runner prompt: does not delegate user questions via question menu", () => {
  for (const dir of ["opencode/agents", ".opencode/agents"]) {
    const path = join(process.cwd(), dir, "command-runner.md");
    const content = readFileSync(path, "utf8");
    assert.ok(
      !SUBAGENT_DELEGATION_REGEX.test(content),
      `${dir}/command-runner.md must not delegate user questions via the OpenCode question menu`,
    );
  }
});

test("subagent files: all eight report user questions to @architect via menu", () => {
  assertSubagentsReportQuestionsToArchitect();
});

// ---------------------------------------------------------------------------
// 10. Test-engineer test-command permission regression
// ---------------------------------------------------------------------------

const TEST_ENGINEER_AGENT = join(process.cwd(), "opencode/agents/test-engineer.md");

function readTestEngineerPrompt() {
  return readFileSync(TEST_ENGINEER_AGENT, "utf8");
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertTestCommandAllowed(prompt, commandResource) {
  const escaped = escapeRegExp(commandResource);
  const pattern = new RegExp(`action: shell\\s+resource: "${escaped}"\\s+effect: allow`);
  assert.match(prompt, pattern, `${commandResource} must be permitted`);
}

function assertShellStarIsDenied(prompt) {
  assert.match(prompt, /action: shell[\s\S]{0,120}resource: "\*"[\s\S]{0,120}effect: deny/, `shell: "*" must be denied`);
}

function assertNoShellStarAllowed(prompt) {
  assert.ok(!/action: shell[\s\S]{0,60}?resource: "\*"[\s\S]{0,40}?effect: allow/.test(prompt), `no shell entry with resource: "*" may be allowed`);
}

function assertValidationObligationPresent(prompt) {
  assert.match(prompt, /report the observed result/, `the prompt must require reporting the observed test result`);
  assert.match(prompt, /declare the added tests as unexecuted/, `the prompt must require declaring unexecuted tests`);
  assert.match(prompt, /identify them/, `the prompt must require identifying unexecuted tests`);
  assert.match(prompt, /@architect.{0,12}@verifier/, `the prompt must name the fallback validators`);
}

function assertOldDoNotExecuteRuleRemoved(prompt) {
  assert.ok(!prompt.includes("Do not execute tests"), `the old "Do not execute tests" rule must be removed`);
}

test("test-engineer prompt: test command family is permitted", () => {
  const prompt = readTestEngineerPrompt();
  assertTestCommandAllowed(prompt, "npm test*");
  assertTestCommandAllowed(prompt, "npm run test*");
  assertTestCommandAllowed(prompt, "pytest*");
});

test("test-engineer prompt: unrestricted shell stays denied", () => {
  const prompt = readTestEngineerPrompt();
  assertShellStarIsDenied(prompt);
  assertNoShellStarAllowed(prompt);
});

test("test-engineer prompt: requires reporting observed result and declaring unexecuted tests", () => {
  const prompt = readTestEngineerPrompt();
  assertValidationObligationPresent(prompt);
});

test("test-engineer prompt: old do-not-execute rule removed", () => {
  const prompt = readTestEngineerPrompt();
  assertOldDoNotExecuteRuleRemoved(prompt);
});

function assertCommandNotAllowed(prompt, commandResource) {
  const escaped = escapeRegExp(commandResource);
  const pattern = new RegExp(`action: shell\\s+resource: "${escaped}"\\s+effect: allow`);
  assert.ok(
    !pattern.test(prompt),
    `${commandResource} must not be permitted`
  );
}

const INSTALLED_TEST_ENGINEER_AGENT = join(
  process.cwd(),
  ".opencode",
  "agents",
  "test-engineer.md"
);

function readInstalledTestEngineerPrompt() {
  return readFileSync(INSTALLED_TEST_ENGINEER_AGENT, "utf8");
}

test("test-engineer prompt: non-test build/check/deploy commands stay out of the allowlist", () => {
  const prompt = readTestEngineerPrompt();
  assertCommandNotAllowed(prompt, "npm run check*");
  assertCommandNotAllowed(prompt, "npm run build*");
  assertCommandNotAllowed(prompt, "npm run deploy*");
  assertCommandNotAllowed(prompt, "npm run lint*");
});

test("test-engineer prompt: installed local copy also permits the test command family", () => {
  const prompt = readInstalledTestEngineerPrompt();
  assertTestCommandAllowed(prompt, "npm test*");
  assertTestCommandAllowed(prompt, "npm run test*");
  assertTestCommandAllowed(prompt, "pytest*");
  assertShellStarIsDenied(prompt);
  assertNoShellStarAllowed(prompt);
});

function assertArchitectDelegatesRoutineCommandsToCommandRunner(prompt, where) {
  assert.match(
    prompt,
    /Delegate eligible routine read-only inspection commands needed outside your own loop to `@command-runner`/i,
    `${where}: architect delegates eligible routine read-only inspection commands to @command-runner`,
  );
  assert.match(
    prompt,
    /give it the exact command, working directory, purpose, and expected signal/i,
    `${where}: architect supplies the exact command, working directory, purpose, and expected signal`,
  );
  assert.match(
    prompt,
    /it returns a concise result and keeps complete output in/i,
    `${where}: command-runner returns a concise result and keeps complete output in the runtime log`,
  );
  assert.match(
    prompt,
    /Delegate the project's heavy commands to `@developer`/i,
    `${where}: architect delegates heavy project commands to @developer, not the command-runner`,
  );
}

test("architect source prompt: delegates eligible routine read-only commands to @command-runner", () => {
  assertArchitectDelegatesRoutineCommandsToCommandRunner(readArchitectPromptAt(ARCHITECT_SOURCE_PROMPT), "fuente");
});

test("architect installed copy: delegates eligible routine read-only commands to @command-runner", () => {
  assertArchitectDelegatesRoutineCommandsToCommandRunner(readArchitectPromptAt(ARCHITECT_INSTALLED_PROMPT), "instalado");
});

// ---------------------------------------------------------------------------
// 10.7. Command-runner agent contract: runtime-log-only file output
//       (capability: delegated-command-execution)
// ---------------------------------------------------------------------------

const COMMAND_RUNNER_SOURCE = join(process.cwd(), "opencode", "agents", "command-runner.md");
const COMMAND_RUNNER_INSTALLED = join(process.cwd(), ".opencode", "agents", "command-runner.md");

function readCommandRunnerPrompt() {
  return readFileSync(COMMAND_RUNNER_SOURCE, "utf8");
}

function readInstalledCommandRunnerPrompt() {
  return readFileSync(COMMAND_RUNNER_INSTALLED, "utf8");
}

function assertCommandRunnerWritesOnlyCommandLogs(prompt) {
  const logResource = ".opencode/run/**/commands/*.log";
  const escapedLogResource = escapeRegExp(logResource);
  const logPattern = new RegExp(
    `action: edit\\s+resource: "${escapedLogResource}"\\s+effect: allow`,
  );
  assert.match(
    prompt,
    logPattern,
    `command-runner must allow edit on ${logResource}`,
  );
  // The broad whole-tree grant must not exist: gate bundles, verdicts,
  // telemetry and other .opencode/run artifacts stay out of scope.
  const runTree = ".opencode/run/**";
  const escapedRunTree = escapeRegExp(runTree);
  const broadPattern = new RegExp(
    `action: edit[\\s\\S]{0,80}?resource: "${escapedRunTree}"[\\s\\S]{0,40}?effect: allow`,
  );
  assert.ok(
    !broadPattern.test(prompt),
    `command-runner must not allow edit on the whole ${runTree} tree`,
  );
  assert.match(
    prompt,
    /action: edit\s+resource: "\*"\s+effect: deny/,
    "command-runner must retain the global edit deny on *",
  );
}

test("command-runner prompt: file output limited to command logs", () => {
  assertCommandRunnerWritesOnlyCommandLogs(readCommandRunnerPrompt());
});

test("command-runner installed prompt: file output limited to command logs", () => {
  assertCommandRunnerWritesOnlyCommandLogs(readInstalledCommandRunnerPrompt());
});

test("command-runner installed copy is byte-identical to source", () => {
  const source = readCommandRunnerPrompt();
  const installed = readInstalledCommandRunnerPrompt();
  assert.strictEqual(
    installed,
    source,
    "installed .opencode/agents/command-runner.md must be byte-identical to opencode/agents/command-runner.md"
  );
});

// ---------------------------------------------------------------------------
// 10.8. Command-runner agent contract regression: pure command-runner role
//       (correction round 1, CR-001)
// ---------------------------------------------------------------------------

function assertCommandRunnerIsPureCommandRunner(prompt, where) {
  // Keeps its command report contract.
  assert.match(prompt, /## Command report/, `${where}: command-runner keeps its command report contract`);
  assert.match(prompt, /Exit status: <code>/, `${where}: command-runner reports exit status`);
  assert.match(prompt, /Elapsed: <duration>/, `${where}: command-runner reports elapsed time`);
  assert.match(prompt, /Outcome: <ok/, `${where}: command-runner reports outcome`);
  assert.match(
    prompt,
    /Log reference: .opencode\/run\/<change>\/commands\/<invocation>.log/,
    `${where}: command-runner reports the runtime-log reference`,
  );
  assert.match(
    prompt,
    /concise outcome summary/,
    `${where}: command-runner returns a concise outcome summary`,
  );
  // No reviewer/context-bundle verdict instructions.
  assert.ok(
    !prompt.includes("## Context bundle and verdict"),
    `${where}: command-runner has no Context bundle and verdict section`,
  );
  assert.ok(
    !/write your verdict/.test(prompt),
    `${where}: command-runner has no verdict-writing instruction`,
  );
  assert.ok(
    !/verdict artifact path/.test(prompt),
    `${where}: command-runner has no verdict artifact path instruction`,
  );
  // No user-question delegation instructions.
  assert.ok(
    !prompt.includes("## User Decision Delegation"),
    `${where}: command-runner has no User Decision Delegation section`,
  );
  assert.ok(
    !/question tool/.test(prompt),
    `${where}: command-runner has no question tool instruction`,
  );
  assert.ok(
    !/selection menu/.test(prompt),
    `${where}: command-runner has no selection menu instruction`,
  );
}

test("command-runner prompt: pure command-runner contract only", () => {
  assertCommandRunnerIsPureCommandRunner(readCommandRunnerPrompt(), "fuente");
});

test("command-runner installed prompt: pure command-runner contract only", () => {
  assertCommandRunnerIsPureCommandRunner(readInstalledCommandRunnerPrompt(), "instalado");
});

// ---------------------------------------------------------------------------
// 11.5. Doc-writer agent contract
// ---------------------------------------------------------------------------

const DOC_WRITER_SOURCE = join(process.cwd(), "opencode", "agents", "doc-writer.md");
const DOC_WRITER_INSTALLED = join(process.cwd(), ".opencode", "agents", "doc-writer.md");

function readDocWriterPrompt() {
  return readFileSync(DOC_WRITER_SOURCE, "utf8");
}

function readInstalledDocWriterPrompt() {
  return readFileSync(DOC_WRITER_INSTALLED, "utf8");
}

test("doc-writer agent source exists", () => {
  assert.ok(existsSync(DOC_WRITER_SOURCE), "opencode/agents/doc-writer.md must exist");
});

test("doc-writer installed copy is byte-identical to source", () => {
  const source = readDocWriterPrompt();
  const installed = readInstalledDocWriterPrompt();
  assert.strictEqual(
    installed,
    source,
    "installed .opencode/agents/doc-writer.md must be byte-identical to opencode/agents/doc-writer.md"
  );
});

function assertDocWriterWritesOnlyDocs(prompt) {
  assert.match(prompt, /docs\/\*\*/, "doc-writer write surface must be docs/**");
  assert.match(
    prompt,
    /action: edit\s+resource: "docs\/\*\*"\s+effect: allow/,
    "doc-writer must allow edit on docs/**",
  );
  assert.match(
    prompt,
    /action: edit\s+resource: "\*"\s+effect: deny/,
    "doc-writer must deny edit on *",
  );
  assert.match(
    prompt,
    /action: shell\s+resource: "\*"\s+effect: deny/,
    "doc-writer shell * must be denied",
  );
}

test("doc-writer prompt: writes only docs/**", () => {
  assertDocWriterWritesOnlyDocs(readDocWriterPrompt());
});

test("doc-writer installed prompt: writes only docs/**", () => {
  assertDocWriterWritesOnlyDocs(readInstalledDocWriterPrompt());
});

function assertDocWriterAllowedShell(prompt) {
  const generators = ["npm run docs:commands*", "npm run docs:audit*", "npm run docs:index*"];
  for (const command of generators) {
    // Strengthening: each generator pattern must end with '*' so that an
    // argument-less pattern (e.g. "npm run docs:commands") fails this test.
    assert.ok(
      command.endsWith("*"),
      `${command} must end with '*' to permit arguments`,
    );
    const escaped = escapeRegExp(command);
    const pattern = new RegExp(`action: shell\\s+resource: "${escaped}"\\s+effect: allow`);
    assert.match(prompt, pattern, `${command} must be permitted for doc-writer`);
  }
  for (const command of [
    "openspec show*",
    "openspec list*",
    "cat *",
    "ls *",
    "pwd",
  ]) {
    const escaped = escapeRegExp(command);
    const pattern = new RegExp(`action: shell\\s+resource: "${escaped}"\\s+effect: allow`);
    assert.match(prompt, pattern, `${command} must be permitted for doc-writer`);
  }
}

test("doc-writer prompt: allowed shell commands", () => {
  assertDocWriterAllowedShell(readDocWriterPrompt());
});

test("doc-writer prompt: repo-scout subagent permitted", () => {
  const prompt = readDocWriterPrompt();
  assert.match(
    prompt,
    /action: subagent\s+resource: "repo-scout"\s+effect: allow/,
    "doc-writer must permit repo-scout subagent",
  );
});

function assertDocWriterNoVerificationClaim(prompt) {
  assert.match(
    prompt,
    /Pendiente de verificación independiente\./,
    "doc-writer must leave ## Evidencia as pending independent verification",
  );
  assert.match(
    prompt,
    /MUST NOT state a verification result|no debe.*verificación|no.*reclamar.*resultado/,
    "doc-writer must prohibit claiming verification results",
  );
  assert.match(
    prompt,
    /@architect.*@verifier|@architect.*después.*@verifier|@architect.*tras.*@verifier/,
    "doc-writer must name @architect closing ## Evidencia after @verifier",
  );
}

test("doc-writer prompt: no verification-claim prohibition", () => {
  assertDocWriterNoVerificationClaim(readDocWriterPrompt());
});

test("doc-writer prompt: Mermaid convention", () => {
  const prompt = readDocWriterPrompt();
  assert.match(prompt, /Mermaid/, "doc-writer prompt must mention Mermaid");
  assert.match(
    prompt,
    /docs\/README\.md/,
    "doc-writer prompt must point to the content standard in docs/README.md",
  );
});

test("doc-writer prompt: verdict artifact contract", () => {
  const prompt = readDocWriterPrompt();
  assert.match(prompt, /verdict.*PASS.*FAIL.*UNVERIFIABLE|PASS.*FAIL.*UNVERIFIABLE/, "doc-writer verdict contract must name the three verdicts");
  assert.match(prompt, /findings/, "doc-writer verdict contract must include findings");
});

test("doc-writer prompt: resolved guides update-in-place rule", () => {
  const prompt = readDocWriterPrompt();
  assert.match(prompt, /Update in place:/, "prompt states update in place rule");
  assert.match(prompt, /if .*docs\/guides\/<capability>\.md.*exists/, "prompt names existing guide update in place");
  assert.match(prompt, /Never rename/, "prompt states never rename rule");
  assert.match(prompt, /[Pp]rune/, "prompt states prune removed behavior");
  assert.match(prompt, /repository root is `@developer`'s surface/, "prompt states root README boundary");
  assert.match(prompt, /writes only under `docs\/`/, "prompt confines doc-writer to docs/");
});

test("doc-writer prompt: coverage verdict contract shape", () => {
  const prompt = readDocWriterPrompt();
  assert.match(prompt, /coverage/, "verdict contract includes coverage");
  assert.match(prompt, /action.*updated.*created.*not-applicable|updated.*created.*not-applicable/, "coverage action enum present");
  assert.match(prompt, /reason/, "coverage entries carry a reason");
  assert.match(prompt, /capability/, "coverage entries name the capability");
});

test("doc-writer prompt: documentation runs in every profile including lite", () => {
  const prompt = readDocWriterPrompt();
  assert.match(prompt, /Documentation is part of every profile/, "prompt states documentation is part of every profile");
  assert.match(prompt, /only agents `lite` omits|agents `lite` omits/, "prompt states lite omits only test-engineer and security-reviewer");
});

test("architect prompt: documentation invoked in every profile", () => {
  const prompt = readFileSync(ARCHITECT_SOURCE_PROMPT, "utf8");
  assert.match(prompt, /@doc-writer/, "architect prompt names doc-writer");
  assert.match(prompt, /lite.*omit.*test-engineer.*security-reviewer|omit.*only.*test-engineer.*security-reviewer/, "architect prompt states lite omits only test-engineer and security-reviewer");
});

test("package.json: docs:commands script present", () => {
  const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8"));
  assert.ok(pkg.scripts["docs:commands"], "package.json must define docs:commands");
  assert.strictEqual(pkg.scripts["docs:commands"], "node scripts/docs-commands.mjs");
});

test("package.json: docs:audit script present", () => {
  const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8"));
  assert.ok(pkg.scripts["docs:audit"], "package.json must define docs:audit");
  assert.strictEqual(pkg.scripts["docs:audit"], "node scripts/docs-audit.mjs");
});

test("docs/README.md: content standard present", () => {
  const readme = readFileSync(join(process.cwd(), "docs", "README.md"), "utf8");
  assert.match(readme, /Qué hace la capacidad/, "docs/README.md must define what the capability does");
  assert.match(readme, /Comandos y opciones/, "docs/README.md must define commands and options");
  assert.match(readme, /Cómo verificar/, "docs/README.md must define how to verify");
  assert.match(readme, /Errores comunes/, "docs/README.md must define common errors");
  assert.match(readme, /Mermaid/, "docs/README.md must require Mermaid diagrams");
  assert.match(readme, /@doc-writer/, "docs/README.md must name @doc-writer");
  assert.match(readme, /@architect/, "docs/README.md must name @architect for ## Evidencia");
});

test("docs/reference/commands.md: exists with markers and curated content", () => {
  const path = join(process.cwd(), "docs", "reference", "commands.md");
  assert.ok(existsSync(path), "docs/reference/commands.md must exist");
  const content = readFileSync(path, "utf8");
  assert.ok(content.includes("<!-- docs:commands:start -->"), "commands.md must have the start marker");
  assert.ok(content.includes("<!-- docs:commands:end -->"), "commands.md must have the end marker");
  assert.ok(/Ejemplos curados/.test(content), "commands.md must have curated examples outside markers");
});

// ---------------------------------------------------------------------------
// 11.5. Docs generator (docs:index), audit, home and bundle-cap tests
// ---------------------------------------------------------------------------

const COMMANDS_SCRIPT = join(SCRIPTS, "docs-commands.mjs");
const INDEX_SCRIPT = join(SCRIPTS, "docs-index.mjs");
const AUDIT_SCRIPT = join(SCRIPTS, "docs-audit.mjs");
const GUIDES_DIR = join(process.cwd(), "docs", "guides");
const README_PATH = join(process.cwd(), "docs", "README.md");

function runDocScript(script, args = []) {
  return spawnSync("node", [script, ...args], { encoding: "utf8", cwd: process.cwd() });
}

test("docs:index lists every guide with its one-line purpose", () => {
  const r = runDocScript(INDEX_SCRIPT);
  assert.strictEqual(r.status, 0, r.stderr);
  const block = r.stdout;
  const guides = readdirSync(GUIDES_DIR).filter((f) => f.endsWith(".md")).sort();
  for (const guide of guides) {
    const name = guide.replace(/\.md$/, "");
    assert.ok(block.includes(name), `index must list guide ${name}`);
  }
  assert.ok(block.includes("Índice de capacidades"), "index must have the capability index heading");
});

test("docs:index is idempotent (two --writes are byte-identical)", () => {
  const r1 = runDocScript(INDEX_SCRIPT, ["--write"]);
  assert.strictEqual(r1.status, 0, r1.stderr);
  const first = readFileSync(README_PATH, "utf8");
  const r2 = runDocScript(INDEX_SCRIPT, ["--write"]);
  assert.strictEqual(r2.status, 0, r2.stderr);
  const second = readFileSync(README_PATH, "utf8");
  assert.strictEqual(first, second, "two consecutive regenerations must be byte-identical");
  assert.strictEqual((first.match(/<!-- docs:index:start -->/g) || []).length, 1, "exactly one start marker");
  assert.strictEqual((first.match(/<!-- docs:index:end -->/g) || []).length, 1, "exactly one end marker");
});

test("docs:index preserves curated text outside markers", () => {
  runDocScript(INDEX_SCRIPT, ["--write"]);
  const content = readFileSync(README_PATH, "utf8");
  const start = content.indexOf("<!-- docs:index:start -->");
  const end = content.indexOf("<!-- docs:index:end -->");
  const outside = content.slice(0, start) + content.slice(end + "<!-- docs:index:end -->".length);
  assert.ok(/Documentación del proyecto/.test(outside), "home title preserved outside markers");
  assert.ok(/Qué es\./.test(outside), "home 'qué es' prose preserved outside markers");
  assert.ok(/Dónde empezar\./.test(outside), "home 'dónde empezar' prose preserved outside markers");
  assert.ok(/Cinco partes|Cinco partes siguientes|Qué hace la capacidad/.test(content), "content standard present");
});

test("docs:index stdout prints the block without mutating the tree", () => {
  const before = readFileSync(README_PATH, "utf8");
  const r = runDocScript(INDEX_SCRIPT);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("<!-- docs:index:start -->"), "stdout block must carry the start marker");
  assert.ok(r.stdout.includes("Índice de capacidades"), "stdout block must carry the index heading");
  assert.strictEqual(readFileSync(README_PATH, "utf8"), before, "stdout mode must not mutate the file");
});

test("docs:commands is idempotent (two --writes are byte-identical, one marker pair)", () => {
  const path = join(process.cwd(), "docs", "reference", "commands.md");
  const r1 = runDocScript(COMMANDS_SCRIPT, ["--write"]);
  assert.strictEqual(r1.status, 0, r1.stderr);
  const first = readFileSync(path, "utf8");
  const r2 = runDocScript(COMMANDS_SCRIPT, ["--write"]);
  assert.strictEqual(r2.status, 0, r2.stderr);
  const second = readFileSync(path, "utf8");
  assert.strictEqual(first, second, "two consecutive regenerations must be byte-identical");
  assert.strictEqual((first.match(/<!-- docs:commands:start -->/g) || []).length, 1, "exactly one start marker");
  assert.strictEqual((first.match(/<!-- docs:commands:end -->/g) || []).length, 1, "exactly one end marker");
  assert.ok(/Ejemplos curados/.test(first), "curated examples preserved outside markers");
});

test("docs:audit reports a guide without heading or purpose and exits 0", () => {
  const tempGuide = join(GUIDES_DIR, "temp-malformed-audit-guide.md");
  writeFileSync(tempGuide, "Esto es una guía sin encabezado de nivel uno ni propósito de una línea.\n");
  try {
    const r = runDocScript(AUDIT_SCRIPT);
    assert.strictEqual(r.status, 0, `docs:audit must exit 0 even with malformed guides: ${r.stderr}`);
    assert.ok(r.stdout.includes("temp-malformed-audit-guide"), "audit must report the malformed guide");
    assert.ok(/Guides missing a leading `#` heading/.test(r.stdout), "audit must label the missing-heading/purpose report");
  } finally {
    if (existsSync(tempGuide)) rmSync(tempGuide, { force: true });
  }
});

test("docs:audit reports a capability without a guide and exits 0", () => {
  const tempCap = join(process.cwd(), "openspec", "specs", "temp-missing-guide-audit-capability");
  mkdirSync(tempCap, { recursive: true });
  try {
    const r = runDocScript(AUDIT_SCRIPT);
    assert.strictEqual(r.status, 0, `docs:audit must exit 0 even when guides are missing: ${r.stderr}`);
    assert.ok(r.stdout.includes("temp-missing-guide-audit-capability"), "audit must list the capability without a guide");
    assert.ok(/Capabilities without a documentation guide/.test(r.stdout), "audit must label the missing-guides report");
  } finally {
    rmSync(tempCap, { recursive: true, force: true });
  }
});

test("docs/README.md home structure: markers, links and standard text", () => {
  const readme = readFileSync(README_PATH, "utf8");
  assert.strictEqual((readme.match(/<!-- docs:index:start -->/g) || []).length, 1, "index start marker exactly once");
  assert.strictEqual((readme.match(/<!-- docs:index:end -->/g) || []).length, 1, "index end marker exactly once");
  assert.ok(/reference\/commands\.md/.test(readme), "home links to the command reference");
  assert.ok(/CHANGELOG\.md/.test(readme), "home links to the change history");
  assert.ok(/setup-wizard/.test(readme), "home points to the setup-wizard guide");
  assert.ok(/npm run setup/.test(readme), "home tells where to start (npm run setup)");
  assert.ok(/Qué hace la capacidad/.test(readme), "five-part standard: what the capability does");
  assert.ok(/Comandos y opciones/.test(readme), "five-part standard: commands and options");
  assert.ok(/Cómo verificar/.test(readme), "five-part standard: how to verify");
  assert.ok(/Errores comunes/.test(readme), "five-part standard: common errors");
  assert.ok(/Mermaid/.test(readme), "Mermaid diagram convention required");
  assert.ok(/@doc-writer/.test(readme), "standard names @doc-writer");
  assert.ok(/@architect/.test(readme), "standard names @architect for ## Evidencia");
});

function assertEvidenciaSectionGenericRule(changeEntry, where) {
  const content = readFileSync(changeEntry, "utf8");
  const evidenciaSection = content.split("\n## Evidencia\n")[1] ?? "";
  assert.ok(content.includes("\n## Evidencia\n"), `${where}: change entry must have an ## Evidencia section`);
  assert.ok(evidenciaSection.trim().length > 0, `${where}: ## Evidencia section must be non-empty`);

  const isPending = /Pendiente de verificación independiente\./.test(evidenciaSection);
  const citesVerifier = /Verificación independiente del `@verifier`|@verifier/.test(evidenciaSection);
  const claimsResult = /\b(PASS|FAIL|UNVERIFIABLE)\b/.test(evidenciaSection);

  assert.ok(isPending || citesVerifier, `${where}: ## Evidencia must be pending independent verification or cite @verifier when closed`);
  assert.ok(!claimsResult || citesVerifier, `${where}: ## Evidencia claiming PASS/FAIL/UNVERIFIABLE must mention @verifier`);
}

test("docs/changes entry: ## Evidencia is non-empty and cites the verifier when it claims a result", () => {
  assertEvidenciaSectionGenericRule(
    join(process.cwd(), "docs", "changes", "2026-12-03-docs-writer-agent.md"),
    "2026-12-03-docs-writer-agent.md",
  );
});

test("docs/changes entry: doc-writer-always-in-flow ## Evidencia follows the generic rule", () => {
  assertEvidenciaSectionGenericRule(
    join(process.cwd(), "docs", "changes", "2026-12-06-doc-writer-always-in-flow.md"),
    "2026-12-06-doc-writer-always-in-flow.md",
  );
});

test("docs/guides: the two new guides exist with a heading and a purpose", () => {
  for (const guide of ["documentation-writer.md", "parallel-reviews.md"]) {
    const path = join(GUIDES_DIR, guide);
    assert.ok(existsSync(path), `guide ${guide} must exist`);
    const content = readFileSync(path, "utf8");
    assert.ok(/^# /.test(content), `${guide} must have a level-one heading`);
    assert.ok(/## Qué hace la capacidad/.test(content), `${guide} must state what the capability does`);
  }
});

test("doc-writer bundle cap: clampToBudget never exceeds 60 KB", () => {
  const BUDGET = 60 * 1024;
  const huge = "x".repeat(200 * 1024);
  const clamped = lib.clampToBudget(huge, BUDGET);
  assert.ok(Buffer.byteLength(clamped, "utf8") <= BUDGET, "clamped output must fit the 60 KB budget");
  assert.ok(clamped.includes("... [bundle truncated to"), "clamped output must note truncation");
});

test("doc-writer bundle cap: buildDocWriterBundle stays within 60 KB", () => {
  const bundle = lib.buildDocWriterBundle("docs-writer-agent", "", []);
  assert.ok(Buffer.byteLength(bundle, "utf8") <= 60 * 1024, "doc-writer bundle must fit the 60 KB budget");
});

// ---------------------------------------------------------------------------
// 11. Zen model selection removal (regression)
// ---------------------------------------------------------------------------
const ZEN_SYMBOLS = [
  "ZEN_EMBEDDED_PRICING",
  "configureZenProvider",
  "selectModelFromList",
  "fetchZenData",
  "runModelSelection",
];

test("lib.mjs: does not export Zen symbols", () => {
  for (const symbol of ZEN_SYMBOLS) {
    assert.ok(!(symbol in lib), `lib.mjs must not export ${symbol}`);
  }
});

test("setup.mjs: TOTAL_STEPS is 9 (model selection step removed)", () => {
  const src = readFileSync(join(SCRIPTS, "setup.mjs"), "utf8");
  assert.ok(src.includes("const TOTAL_STEPS = 9;"), "expected TOTAL_STEPS === 9");
  assert.ok(!src.includes("TOTAL_STEPS = 10"), "TOTAL_STEPS must not be 10");
});

test("setup.mjs: no runModelSelection helper", () => {
  const src = readFileSync(join(SCRIPTS, "setup.mjs"), "utf8");
  assert.ok(!src.includes("runModelSelection"), "runModelSelection must be removed");
});

test("setup.mjs: does not import or reference Zen symbols", () => {
  const src = readFileSync(join(SCRIPTS, "setup.mjs"), "utf8");
  for (const symbol of ZEN_SYMBOLS) {
    assert.ok(!src.includes(symbol), `setup.mjs must not reference ${symbol}`);
  }
  assert.ok(!/zen/i.test(src), "setup.mjs must not reference Zen (case-insensitive)");
});

test("deleted spec: openspec/specs/model-selector/spec.md no longer exists", () => {
  assert.ok(
    !existsSync(join(process.cwd(), "openspec/specs/model-selector/spec.md")),
    "model-selector/spec.md must be deleted"
  );
});

test("added spec: openspec/specs/setup-wizard/spec.md exists", () => {
  assert.ok(
    existsSync(join(process.cwd(), "openspec/specs/setup-wizard/spec.md")),
    "setup-wizard/spec.md must exist"
  );
});

test("deleted spec: openspec/specs/zen-provider/spec.md no longer exists", () => {
  assert.ok(
    !existsSync(join(process.cwd(), "openspec/specs/zen-provider/spec.md")),
    "zen-provider/spec.md must be deleted"
  );
});

test("deleted doc: docs/changes/2026-10-26-zen-model-selection.md no longer exists", () => {
  assert.ok(
    !existsSync(
      join(process.cwd(), "docs/changes/2026-10-26-zen-model-selection.md")
    ),
    "zen-model-selection changelog entry must be deleted"
  );
});

test("CHANGELOG.md: no zen-model-selection entry", () => {
  const changelog = readFileSync(join(process.cwd(), "docs/CHANGELOG.md"), "utf8");
  assert.ok(
    !/\[2026-10-26\] zen-model-selection\*\*/m.test(changelog),
    "CHANGELOG.md must not reference the old zen-model-selection entry"
  );
});

// ---------------------------------------------------------------------------
// 12. designGate / validateProposalSections (orchestrate.mjs)
// ---------------------------------------------------------------------------

const DG_CHANGES_DIR = join(process.cwd(), "openspec", "changes");
const DG_CHANGE_NAME = "dg-test-change";

function makeDgChange(extraFiles = {}, configOverride = null) {
  const changeDir = join(DG_CHANGES_DIR, DG_CHANGE_NAME);
  rmSync(changeDir, { recursive: true, force: true });
  mkdirSync(changeDir, { recursive: true });

  writeFileSync(join(changeDir, "proposal.md"), `# Proposal\n\n## Intent\n## Why\n## What Changes\n`);
  writeFileSync(
    join(changeDir, "design.md"),
    `# Design\n\n## status\n## executive_summary\n## artifacts\n## risks\n## next_recommended\n`
  );
  writeFileSync(join(changeDir, "tasks.md"), `# Tasks\n\n- [ ] do it\n`);

  for (const [fileName, content] of Object.entries(extraFiles)) {
    const filePath = join(changeDir, fileName);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, content);
  }

  if (configOverride !== null) {
    writeFileSync(join(changeDir, ".openspec.yaml"), configOverride);
  } else {
    writeFileSync(join(changeDir, ".openspec.yaml"), "schema: spec-driven\n");
  }

  return changeDir;
}

function cleanupDgChange() {
  rmSync(join(DG_CHANGES_DIR, DG_CHANGE_NAME), { recursive: true, force: true });
}

test("designGate: blocks when change directory does not exist", () => {
  cleanupDgChange();
  assert.throws(
    () => designGate(DG_CHANGE_NAME),
    /Design gate failed: change directory.*does not exist/
  );
});

test("designGate: blocks when proposal.md is missing", () => {
  const changeDir = makeDgChange();
  try {
    rmSync(join(changeDir, "proposal.md"), { force: true });
    assert.throws(
      () => designGate(DG_CHANGE_NAME),
      /Design gate failed: required file.*proposal.md.*is missing/
    );
  } finally {
    cleanupDgChange();
  }
});

test("designGate: blocks when design.md is missing", () => {
  const changeDir = makeDgChange();
  try {
    rmSync(join(changeDir, "design.md"), { force: true });
    assert.throws(
      () => designGate(DG_CHANGE_NAME),
      /Design gate failed: required file.*design.md.*is missing/
    );
  } finally {
    cleanupDgChange();
  }
});

test("designGate: blocks when tasks.md is missing", () => {
  const changeDir = makeDgChange();
  try {
    rmSync(join(changeDir, "tasks.md"), { force: true });
    assert.throws(
      () => designGate(DG_CHANGE_NAME),
      /Design gate failed: required file.*tasks.md.*is missing/
    );
  } finally {
    cleanupDgChange();
  }
});

test("designGate: blocks when no spec files exist (skip_specs not set)", () => {
  const changeDir = makeDgChange();
  try {
    assert.throws(
      () => designGate(DG_CHANGE_NAME),
      /Design gate failed: no spec files found/
    );
  } finally {
    cleanupDgChange();
  }
});

test("designGate: bypasses spec check when skip_specs: true", () => {
  const changeDir = makeDgChange(
    {},
    "schema: spec-driven\nskip_specs: true\n"
  );
  try {
    assert.doesNotThrow(() => designGate(DG_CHANGE_NAME));
  } finally {
    cleanupDgChange();
  }
});

test("designGate: blocks when design.md missing required field", () => {
  const changeDir = makeDgChange(
    { "specs/foo/spec.md": "# Spec\n" }
  );
  try {
    writeFileSync(
      join(changeDir, "design.md"),
      `# Design\n\n## status\n## executive_summary\n## artifacts\n## risks\n`
    );
    assert.throws(
      () => designGate(DG_CHANGE_NAME),
      /Design gate failed: design.md is missing required field "## next_recommended"/
    );
  } finally {
    cleanupDgChange();
  }
});

test("designGate: blocks when proposal.md missing required section", () => {
  const changeDir = makeDgChange(
    { "specs/foo/spec.md": "# Spec\n" }
  );
  try {
    writeFileSync(
      join(changeDir, "proposal.md"),
      `# Proposal\n\n## Intent\n## Why\n`
    );
    assert.throws(
      () => designGate(DG_CHANGE_NAME),
      /Design gate failed: proposal.md is missing required section "## What Changes"/
    );
  } finally {
    cleanupDgChange();
  }
});

function writeMissingIntentProposal(changeDir) {
  writeFileSync(
    join(changeDir, "proposal.md"),
    `# Proposal\n\n## Why\n## What Changes\n`
  );
}

function assertIntentFailureStopsDeveloper() {
  const orchestration = run("orchestrate.mjs", [DG_CHANGE_NAME]);
  assert.notStrictEqual(orchestration.status, 0);
  assert.match(
    orchestration.stderr,
    /proposal\.md is missing required section "## Intent"/
  );
  assert.ok(!orchestration.stdout.includes("=== Running developer"));
}

function assertResumeFlagRejected(args) {
  const orchestration = run("orchestrate.mjs", args);
  assert.notStrictEqual(orchestration.status, 0);
  assert.match(orchestration.stderr, /--from has been removed/);
  assert.ok(!orchestration.stdout.includes("=== Running"));
  assert.ok(!orchestration.stdout.includes("openspec archive"));
}

test("orchestrate: dry-run shows sequential tests before parallel reviews", () => {
  makeDgChange({ "specs/foo/spec.md": "# Spec\n" });
  try {
    const orchestration = run("orchestrate.mjs", [DG_CHANGE_NAME, "--dry-run"]);
    assert.strictEqual(orchestration.status, 0, orchestration.stderr);
    assertPhaseOrder(orchestration.stdout);
  } finally {
    cleanupDgChange();
  }
});

function assertPhaseOrder(plan) {
  const phases = [
    "1. developer (sequential)",
    "2. [test-engineer ∥ doc-writer] (concurrent group 1)",
    "3. code-reviewer ∥ security-reviewer ∥ verifier (parallel)",
    "4. Ledger gate",
    "5. Gate validation (fingerprint)",
    "6. openspec validate",
    "7. openspec archive",
  ];
  const positions = phases.map((phase) => plan.indexOf(phase));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepStrictEqual(positions, [...positions].sort((left, right) => left - right));
}

const FAKE_NPX_SCRIPT = `const { appendFileSync, existsSync, mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const args = process.argv.slice(2);
const eventDir = process.env.ORCHESTRATION_EVENTS;
const record = (event) => appendFileSync(join(eventDir, "events.log"), event + "\\n");
if (args[0] === "opencode") {
  const phase = args[args.indexOf("--agent") + 1];
  const changeName = args[args.length - 1];
  record(phase + ":start");
  if (["code-reviewer", "security-reviewer"].includes(phase)) {
    writeFileSync(join(eventDir, phase + ".started"), "started");
    const markerPaths = ["code-reviewer", "security-reviewer"].map((name) => join(eventDir, name + ".started"));
    const deadline = Date.now() + 5000;
    while (!markerPaths.every(existsSync) && Date.now() < deadline) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
    }
    if (!markerPaths.every(existsSync)) process.exit(8);
  }
  const exitCode = process.env.FAIL_STAGE === phase ? 1 : 0;
  if (exitCode === 0) {
    const verdictDir = join(process.cwd(), ".opencode", "run", changeName);
    mkdirSync(verdictDir, { recursive: true });
    const verdict = { agent: phase, verdict: "PASS", findings: [], summary: "fake agent pass" };
    // Simulate a compliant doc-writer that declares coverage for touched
    // capabilities. With DOC_WRITER_COVERAGE=broken it emits a non-array
    // coverage to exercise the DOC-COVERAGE gate failure path.
    if (phase === "doc-writer") {
      if (process.env.DOC_WRITER_COVERAGE === "broken") {
        verdict.coverage = "not-an-array";
      } else {
        verdict.coverage = [{
          capability: join(process.cwd(), "openspec", "changes", changeName, "specs", "feature"),
          guide: "docs/guides/feature.md",
          action: "updated",
          reason: "capability guide updated in place",
        }];
      }
    }
    writeFileSync(join(verdictDir, phase + "-verdict.json"), JSON.stringify(verdict));
  }
  record(phase + ":end:" + exitCode);
  process.exit(exitCode);
}
const phase = args[0] === "openspec" ? args[1] : "unknown";
record(phase + ":start");
record(phase + ":end:0");
`;

function writeFakeNpx(binaryDirectory) {
  const scriptPath = join(binaryDirectory, "fake-npx.cjs");
  const shimPath = join(binaryDirectory, process.platform === "win32" ? "npx.cmd" : "npx");
  writeFileSync(scriptPath, FAKE_NPX_SCRIPT);
  writePlatformNpxShim(shimPath);
  writeFakeOpencode(binaryDirectory);
}

function writeFakeOpencode(binaryDirectory) {
  const scriptPath = join(binaryDirectory, "fake-opencode.cjs");
  const shimPath = join(binaryDirectory, process.platform === "win32" ? "opencode.cmd" : "opencode");
  const scriptContent = [
    `const { join } = require("node:path");`,
    `process.argv = [process.argv[0], join(__dirname, "fake-npx.cjs"), "opencode", ...process.argv.slice(2)];`,
    `require("./fake-npx.cjs");`,
  ].join("\n");
  writeFileSync(scriptPath, scriptContent);
  writePlatformOpencodeShim(shimPath);
}

function writePlatformNpxShim(shimPath) {
  const windowsShim = `@echo off\r\nnode "%~dp0fake-npx.cjs" %*\r\nexit /b %errorlevel%\r\n`;
  const posixShim = `#!/usr/bin/env node\n${FAKE_NPX_SCRIPT}`;
  writeFileSync(shimPath, process.platform === "win32" ? windowsShim : posixShim);
  if (process.platform !== "win32") {
    chmodSync(shimPath, 0o755);
  }
}

function writePlatformOpencodeShim(shimPath) {
  const windowsShim = `@echo off\r\nnode "%~dp0fake-opencode.cjs" %*\r\nexit /b %errorlevel%\r\n`;
  const posixShim = `#!/usr/bin/env node\n${readFileSync(join(dirname(shimPath), "fake-opencode.cjs"), "utf8")}`;
  writeFileSync(shimPath, process.platform === "win32" ? windowsShim : posixShim);
  if (process.platform !== "win32") {
    chmodSync(shimPath, 0o755);
  }
}

function createIsolatedChange(root, tasksContent = "# Tasks\n\n- [ ] Test runtime sequence\n") {
  const changeDir = join(root, "openspec", "changes", "runtime-sequencing-test");
  mkdirSync(join(changeDir, "specs", "feature"), { recursive: true });
  writeFileSync(join(changeDir, "proposal.md"), "# Proposal\n\n## Intent\n## Why\n## What Changes\n");
  writeFileSync(join(changeDir, "design.md"), "# Design\n\n## status\n## executive_summary\n## artifacts\n## risks\n## next_recommended\n");
  writeFileSync(join(changeDir, "tasks.md"), tasksContent);
  writeFileSync(join(changeDir, ".openspec.yaml"), "schema: spec-driven\n");
  writeFileSync(join(changeDir, "specs", "feature", "spec.md"), "# Feature\n");
}

function initializeIsolatedGit(root) {
  const init = spawnSync("git", ["init"], { cwd: root, encoding: "utf8" });
  const stage = spawnSync("git", ["add", "."], { cwd: root, encoding: "utf8" });
  const commit = spawnSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "--allow-empty", "-m", "fixture"], { cwd: root, encoding: "utf8" });
  for (const gitCommand of [init, stage, commit]) assert.strictEqual(gitCommand.status, 0, gitCommand.stderr);
}

function createIsolatedOrchestrationRepo(tasksContent) {
  const root = mkdtempSync(join(tmpdir(), "osm-orchestrate-runtime-"));
  mkdirSync(join(root, "scripts"), { recursive: true });
  mkdirSync(join(root, "bin"), { recursive: true });
  copyFileSync(join(SCRIPTS, "orchestrate.mjs"), join(root, "scripts", "orchestrate.mjs"));
  copyFileSync(join(SCRIPTS, "lib.mjs"), join(root, "scripts", "lib.mjs"));
  copyFileSync(join(SCRIPTS, "rollback.mjs"), join(root, "scripts", "rollback.mjs"));
  createIsolatedChange(root, tasksContent);
  writeFakeNpx(join(root, "bin"));
  initializeIsolatedGit(root);
  return root;
}

function runIsolatedOrchestration(root, failureStage = "") {
  const env = {
    ...process.env,
    PATH: `${join(root, "bin")}${delimiter}${process.env.PATH}`,
    ORCHESTRATION_EVENTS: join(root, "events"),
    FAIL_STAGE: failureStage,
  };
  mkdirSync(env.ORCHESTRATION_EVENTS, { recursive: true });
  return spawnSync("node", [join(root, "scripts", "orchestrate.mjs"), "runtime-sequencing-test"], {
    cwd: root,
    env,
    encoding: "utf8",
  });
}

function readOrchestrationEvents(root) {
  return readFileSync(join(root, "events", "events.log"), "utf8").trim().split("\n");
}

function runtimeEventIndex(events, event) {
  const index = events.indexOf(event);
  assert.ok(index >= 0, `missing runtime event: ${event}`);
  return index;
}

function assertSequentialPhasesComplete(events) {
  assert.ok(runtimeEventIndex(events, "developer:start") < runtimeEventIndex(events, "developer:end:0"));
  assert.ok(runtimeEventIndex(events, "developer:end:0") < runtimeEventIndex(events, "test-engineer:start"));
  assert.ok(runtimeEventIndex(events, "test-engineer:start") < runtimeEventIndex(events, "test-engineer:end:0"));
}

function assertReviewersOverlap(events) {
  assert.ok(runtimeEventIndex(events, "test-engineer:end:0") < runtimeEventIndex(events, "verifier:start"));
  assert.ok(runtimeEventIndex(events, "test-engineer:end:0") < runtimeEventIndex(events, "code-reviewer:start"));
  assert.ok(runtimeEventIndex(events, "test-engineer:end:0") < runtimeEventIndex(events, "security-reviewer:start"));
  assert.ok(runtimeEventIndex(events, "code-reviewer:start") < runtimeEventIndex(events, "code-reviewer:end:0"));
  assert.ok(runtimeEventIndex(events, "security-reviewer:start") < runtimeEventIndex(events, "security-reviewer:end:0"));
  assert.ok(runtimeEventIndex(events, "code-reviewer:start") < runtimeEventIndex(events, "security-reviewer:end:0"));
  assert.ok(runtimeEventIndex(events, "security-reviewer:start") < runtimeEventIndex(events, "code-reviewer:end:0"));
}

function assertPostReviewGates(events) {
  assert.ok(runtimeEventIndex(events, "code-reviewer:end:0") < runtimeEventIndex(events, "validate:start"));
  assert.ok(runtimeEventIndex(events, "security-reviewer:end:0") < runtimeEventIndex(events, "validate:start"));
  assert.ok(runtimeEventIndex(events, "verifier:end:0") < runtimeEventIndex(events, "validate:start"));
  // verifier runs in parallel with reviewers now
  assert.ok(runtimeEventIndex(events, "verifier:end:0") < runtimeEventIndex(events, "validate:start"));
  assert.ok(runtimeEventIndex(events, "validate:end:0") < runtimeEventIndex(events, "archive:start"));
  assert.ok(runtimeEventIndex(events, "archive:start") < runtimeEventIndex(events, "archive:end:0"));
}

function assertSuccessfulRuntimeSequence(events) {
  assertSequentialPhasesComplete(events);
  assertReviewersOverlap(events);
  assertPostReviewGates(events);
}

function assertTestEngineerFailureStopsPipeline(events) {
  // Transport failure retries exactly once (spec: "transport failure retries
  // once") => 1 initial attempt + 1 retry = 2 failing invocations.
  assert.strictEqual(events.filter((event) => event === "test-engineer:end:1").length, 2);
  assert.ok(!events.some((event) => /^(code-reviewer|security-reviewer|verifier|validate|archive):/.test(event)));
}

integrationTest("orchestrate: runtime phases wait for completion and reviewers overlap", () => {
  const isolatedRoot = createIsolatedOrchestrationRepo();
  try {
    const orchestration = runIsolatedOrchestration(isolatedRoot);
    assert.strictEqual(orchestration.status, 0, orchestration.stderr);
    assertSuccessfulRuntimeSequence(readOrchestrationEvents(isolatedRoot));
  } finally {
    rmSync(isolatedRoot, { recursive: true, force: true });
  }
});

function assertTestEngineerSkipped(events) {
  assert.ok(!events.some((event) => event.startsWith("test-engineer:")), "test-engineer must be skipped");
  assert.ok(runtimeEventIndex(events, "doc-writer:start") >= 0, "doc-writer still runs when test-engineer is skipped");
  assert.ok(runtimeEventIndex(events, "doc-writer:end:0") >= 0, "doc-writer completes when test-engineer is skipped");
  assert.ok(runtimeEventIndex(events, "developer:end:0") < runtimeEventIndex(events, "doc-writer:start"), "doc-writer runs after developer");
  assert.ok(runtimeEventIndex(events, "doc-writer:end:0") < runtimeEventIndex(events, "code-reviewer:start"), "reviews start after doc-writer finishes");
  assert.ok(runtimeEventIndex(events, "developer:end:0") < runtimeEventIndex(events, "code-reviewer:start"));
  assert.ok(runtimeEventIndex(events, "verifier:end:0") < runtimeEventIndex(events, "validate:start"));
  assert.ok(runtimeEventIndex(events, "validate:end:0") < runtimeEventIndex(events, "archive:start"));
}

integrationTest("orchestrate: standard profile skips test-engineer on full coverage", () => {
  const fullCoverageTasks = [
    "# Tasks",
    "",
    "## Coverage Map",
    "",
    "| Scenario | Test File | Test Case | Status |",
    "|----------|-----------|-----------|--------|",
    "| s1 | a.test.ts | covers s1 | covered |",
    "| s2 | a.test.ts | covers s2 | covered |",
    "",
  ].join("\n");
  const isolatedRoot = createIsolatedOrchestrationRepo(fullCoverageTasks);
  try {
    const orchestration = runIsolatedOrchestration(isolatedRoot);
    assert.strictEqual(orchestration.status, 0, orchestration.stderr);
    assertTestEngineerSkipped(readOrchestrationEvents(isolatedRoot));
  } finally {
    rmSync(isolatedRoot, { recursive: true, force: true });
  }
});

integrationTest("orchestrate: test-engineer failure blocks all later phases in an isolated git repo", () => {
  const isolatedRoot = createIsolatedOrchestrationRepo();
  try {
    const orchestration = runIsolatedOrchestration(isolatedRoot, "test-engineer");
    assert.notStrictEqual(orchestration.status, 0);
    assert.match(orchestration.stderr, /Restart the full pipeline with: node scripts\/orchestrate\.mjs runtime-sequencing-test/);
    assert.strictEqual(spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd: isolatedRoot, encoding: "utf8" }).stdout.trim(), isolatedRoot);
    assertTestEngineerFailureStopsPipeline(readOrchestrationEvents(isolatedRoot));
  } finally {
    rmSync(isolatedRoot, { recursive: true, force: true });
  }
});

integrationTest("orchestrate: doc-writer failure blocks the parallel reviews (never a skip)", () => {
  const isolatedRoot = createIsolatedOrchestrationRepo();
  try {
    const orchestration = runIsolatedOrchestration(isolatedRoot, "doc-writer");
    assert.notStrictEqual(orchestration.status, 0, "orchestration must fail when doc-writer fails");
    assert.match(orchestration.stderr, /Concurrent group failed|fix required/, "stderr must report the concurrent group failure");
    const events = readOrchestrationEvents(isolatedRoot);
    // doc-writer actually ran and failed (transport failure retried the group once) -> it is not a skip
    assert.strictEqual(
      events.filter((e) => e === "doc-writer:end:1").length,
      2,
      "doc-writer must run and fail twice (initial attempt + group retry)",
    );
    // parallel reviews must never start
    assert.ok(
      !events.some((e) => /^(code-reviewer|security-reviewer|verifier):/.test(e)),
      "reviews must not start when doc-writer fails",
    );
  } finally {
    rmSync(isolatedRoot, { recursive: true, force: true });
  }
});

integrationTest("orchestrate: doc-writer non-array coverage is a recorded DOC-COVERAGE failure, never swallowed", () => {
  const isolatedRoot = createIsolatedOrchestrationRepo();
  try {
    const env = {
      ...process.env,
      PATH: `${join(isolatedRoot, "bin")}${delimiter}${process.env.PATH}`,
      ORCHESTRATION_EVENTS: join(isolatedRoot, "events"),
      DOC_WRITER_COVERAGE: "broken",
    };
    mkdirSync(env.ORCHESTRATION_EVENTS, { recursive: true });
    const orchestration = spawnSync("node", [join(isolatedRoot, "scripts", "orchestrate.mjs"), "runtime-sequencing-test"], {
      cwd: isolatedRoot,
      env,
      encoding: "utf8",
    });
    assert.notStrictEqual(orchestration.status, 0, "orchestration must fail when coverage is not an array");
    assert.match(orchestration.stderr, /DOC-COVERAGE/, "stderr must report the DOC-COVERAGE gate failure");
    const events = readOrchestrationEvents(isolatedRoot);
    assert.ok(events.some((e) => e.startsWith("doc-writer:")), "doc-writer must have run");
    assert.ok(
      !events.some((e) => /^(code-reviewer|security-reviewer|verifier|validate|archive):/.test(e)),
      "reviews and post-review gates must not start when the doc-writer coverage gate fails",
    );
  } finally {
    rmSync(isolatedRoot, { recursive: true, force: true });
  }
});

test("orchestrate: rejects separated --from before agents start", () => {
  makeDgChange({ "specs/foo/spec.md": "# Spec\n" });
  try { assertResumeFlagRejected([DG_CHANGE_NAME, "--from", "verifier"]); }
  finally { cleanupDgChange(); }
});

test("orchestrate: rejects equals --from before agents start", () => {
  makeDgChange({ "specs/foo/spec.md": "# Spec\n" });
  try { assertResumeFlagRejected([DG_CHANGE_NAME, "--from=verifier"]); }
  finally { cleanupDgChange(); }
});

test("orchestrate: rejects a proposal missing Intent before running agents", () => {
  const changeDir = makeDgChange({ "specs/foo/spec.md": "# Spec\n" });
  try {
    writeMissingIntentProposal(changeDir);
    assertIntentFailureStopsDeveloper();
  } finally {
    cleanupDgChange();
  }
});

test("designGate: passes for a complete change with skip_specs: true", () => {
  const changeDir = makeDgChange(
    { "specs/foo/spec.md": "# Spec\n" },
    "schema: spec-driven\nskip_specs: true\n"
  );
  try {
    assert.doesNotThrow(() => designGate(DG_CHANGE_NAME));
  } finally {
    cleanupDgChange();
  }
});

test("validateProposalSections: blocks when section missing", () => {
  const changeDir = makeDgChange();
  try {
    writeFileSync(
      join(changeDir, "proposal.md"),
      `# Proposal\n\n## Intent\n## Why\n`
    );
    assert.throws(
      () => validateProposalSections(changeDir),
      /proposal.md is missing required section "## What Changes"/
    );
  } finally {
    cleanupDgChange();
  }
});

test("validateProposalSections: passes when all sections present", () => {
  const changeDir = makeDgChange();
  try {
    assert.doesNotThrow(() => validateProposalSections(changeDir));
  } finally {
    cleanupDgChange();
  }
});

// ---------------------------------------------------------------------------
// 13. Correction-round governance contract regression
//       Reads both prompt copies and both guides.
// ---------------------------------------------------------------------------

const CORRECTION_ROUND_FILES = Object.freeze([
  join(process.cwd(), "opencode", "agents", "architect.md"),
  join(process.cwd(), ".opencode", "agents", "architect.md"),
  join(process.cwd(), "docs", "guides", "agent-workflow.md"),
  join(process.cwd(), "docs", "guides", "independent-verification.md"),
]);

// The behaviour-preserving / proportional re-verification clause only appears in
// the English sources (architect review loop 1.2 and agent-workflow guide); the
// Spanish approval paragraph (1.1) and Spanish verification guide cover the
// other four clauses but not this one.
const ENGLISH_SOURCES = Object.freeze([
  join(process.cwd(), "opencode", "agents", "architect.md"),
  join(process.cwd(), "docs", "guides", "agent-workflow.md"),
]);

// Reviewer classification text (RF-004) only exists in the two architect.md
// copies (Spanish approval paragraph + English review section), not in the guides.
const ARCHITECT_PROMPT_FILES = Object.freeze([
  join(process.cwd(), "opencode", "agents", "architect.md"),
  join(process.cwd(), ".opencode", "agents", "architect.md"),
]);

function readCorrectionRoundFile(path) {
  return readFileSync(path, "utf8");
}

function assertContains(text, pattern, message) {
  assert.match(text, pattern, message);
}

function assertAbsent(text, pattern, message) {
  assert.ok(!pattern.test(text), message);
}

function assertAcceptanceBlockingConsumption(text, where) {
  assertContains(text, /CRITICAL/i, `${where}: CRITICAL findings consume a round`);
  assertContains(
    text,
    /WARNING.{0,80}(acceptance|criterion|scenario|criterio|escenario)|(acceptance|criterion|scenario|criterio|escenario).{0,80}WARNING/i,
    `${where}: WARNING linked to acceptance criterion or scenario`,
  );
  assertContains(text, /consumes a round|consumir ronda|consumen ronda/i, `${where}: blocking findings consume a round`);
}

function assertDeclaredAllowance(text, where) {
  assertContains(text, /correction_rounds/i, `${where}: declared allowance key present`);
  assertContains(text, /default.{0,40}(three|tres)|por defecto.{0,40}(three|tres)/i, `${where}: default of three stated`);
  assertContains(
    text,
    /correction allowance|allowance de correcciones/i,
    `${where}: described as a correction allowance`,
  );
}

function assertNonConvergenceStop(text, where) {
  assertContains(
    text,
    /resolved finding|hallazgo.{0,40}resuelto|reaparece|returns without new evidence|sin evidencia nueva/i,
    `${where}: non-convergence stop present`,
  );
  assertContains(text, /ledger/i, `${where}: ledger reported on stop`);
}

function assertProportionalSourceAgentAndChecks(text, where) {
  assertContains(
    text,
    /source agent|agente origen|source.{0,40}confirm|origen.{0,40}confirm/i,
    `${where}: source agent confirms closure`,
  );
  assertContains(
    text,
    /affected checks|comprobaciones.{0,40}afectadas|re-run|re.ejecut/i,
    `${where}: affected checks re-run`,
  );
}

function assertProportionalCorrectionPathAndRestart(text, where) {
  assertContains(
    text,
    /behaviour-preserving|comportamiento.{0,40}preservad|comentarios|documentation|documentación|ledger evidence|evidencia.{0,30}ledger/i,
    `${where}: behaviour-preserving correction path`,
  );
  assertContains(
    text,
    /changes behaviour|changes tests|changes specifications|cambia.{0,40}comportam|pruebas|especificaciones/i,
    `${where}: behaviour-changing correction restarts full sequence`,
  );
}

function assertDeveloperReviewerDisagreement(text, where) {
  assertContains(
    text,
    /cannot agree on the same finding|developer y un revisor no se ponen de acuerdo/i,
    `${where}: developer-reviewer disagreement stops and reports to user`,
  );
}

function assertReviewerClassification(text, where) {
  assertContains(text, /declares whether it is linked to an acceptance criterion|declara si está ligado a un criterio o escenario/i, `${where}: reviewer declares classification linked to acceptance`);
  assertContains(text, /MUST NOT change that classification without new evidence|no puede cambiar esa clasificación sin evidencia nueva/i, `${where}: architect cannot change classification without evidence`);
  assertContains(text, /reviewer that insists without new evidence triggers|revisor que insista sin evidencia nueva dispara/i, `${where}: reviewer insisting triggers non-convergence stop`);
}

function assertAgentRetryDistinction(text, where) {
  assertContains(
    text,
    /agent-retry limit|límite de reintentos|reintentos del orquestador|MAX_RETRIES|orchestrator/i,
    `${where}: distinction from agent retry limit stated`,
  );
}

function assertNonBlockingFinding(text, where) {
  assertContains(text, /SUGGESTION/i, `${where}: SUGGESTION findings are non-blocking`);
  assertContains(text, /never consume|no impide/i, `${where}: non-blocking findings never consume a round`);
  assertContains(text, /disposición|disposition/i, `${where}: non-blocking findings recorded with disposition`);
}

function assertRetiredWordingAbsent(text, where) {
  assertAbsent(text, /maximum of three/i, `${where}: "maximum of three" must be gone`);
  assertAbsent(text, /after three correction rounds/i, `${where}: "after three correction rounds" must be gone`);
  assertAbsent(
    text,
    /at most one correction attempt/i,
    `${where}: "at most one correction attempt" must be gone`,
  );
  assertAbsent(text, /como máximo tres/i, `${where}: "como máximo tres" must be gone`);
  assertAbsent(
    text,
    /at most three correction rounds/i,
    `${where}: "at most three correction rounds" must be gone`,
  );
}

test("correction-round governance: acceptance-blocking consumption rule present in all four sources", () => {
  for (const path of CORRECTION_ROUND_FILES) {
    const text = readCorrectionRoundFile(path);
    assertAcceptanceBlockingConsumption(text, path);
  }
});

test("correction-round governance: declared allowance with default of three present in all four sources", () => {
  for (const path of CORRECTION_ROUND_FILES) {
    const text = readCorrectionRoundFile(path);
    assertDeclaredAllowance(text, path);
  }
});

test("correction-round governance: non-convergence stop present in all four sources", () => {
  for (const path of CORRECTION_ROUND_FILES) {
    const text = readCorrectionRoundFile(path);
    assertNonConvergenceStop(text, path);
  }
});

test("correction-round governance: proportional re-verification present in the English sources", () => {
  for (const path of ENGLISH_SOURCES) {
    const text = readCorrectionRoundFile(path);
    assertProportionalSourceAgentAndChecks(text, path);
    assertProportionalCorrectionPathAndRestart(text, path);
  }
});

test("correction-round governance: agent-retry distinction stated in all four sources", () => {
  for (const path of CORRECTION_ROUND_FILES) {
    const text = readCorrectionRoundFile(path);
    assertAgentRetryDistinction(text, path);
  }
});

test("correction-round governance: retired wording absent from all four sources", () => {
  for (const path of CORRECTION_ROUND_FILES) {
    const text = readCorrectionRoundFile(path);
    assertRetiredWordingAbsent(text, path);
  }
});

test("correction-round governance: non-blocking findings do not consume a round in all four sources", () => {
  for (const path of CORRECTION_ROUND_FILES) {
    const text = readCorrectionRoundFile(path);
    assertNonBlockingFinding(text, path);
  }
});

test("correction-round governance: developer-reviewer disagreement stops without new bundle in all four sources", () => {
  for (const path of CORRECTION_ROUND_FILES) {
    const text = readCorrectionRoundFile(path);
    assertDeveloperReviewerDisagreement(text, path);
  }
});

test("correction-round governance: reviewer classification stands without new evidence in both architect copies", () => {
  for (const path of ARCHITECT_PROMPT_FILES) {
    const text = readCorrectionRoundFile(path);
    assertReviewerClassification(text, path);
  }
});

// Applies a list of { pattern, message } checks to both architect prompt
// copies, prefixing every failure message with the offending file path so a
// failing assertion still identifies which copy broke the contract.
function assertPromptCopiesContain(scope, checks) {
  for (const path of ARCHITECT_PROMPT_FILES) {
    const text = readCorrectionRoundFile(path);
    for (const { pattern, message } of checks) {
      assertContains(text, pattern, `${scope} — ${path}: ${message}`);
    }
  }
}

// ---------------------------------------------------------------------------
// 13.5. Architect prompt contract regression: architect-openspec-first
//       Hardened OpenSpec-first rules in both prompt copies.
// ---------------------------------------------------------------------------

function assertFrontmatterPermissionsUnchanged(prompt, where) {
  const frontmatter = extractFrontmatter(prompt);
  assert.strictEqual(
    countOccurrences(frontmatter, /^permissions:\s*$/m),
    1,
    `${where}: frontmatter must declare exactly one permissions block`,
  );
  assert.ok(
    /action: edit\s+resource: "\*"\s+effect: deny/.test(frontmatter),
    `${where}: frontmatter must deny edit on resource: "*"`,
  );
  assert.ok(
    /action: edit\s+resource: "openspec\/\*\*"\s+effect: allow/.test(frontmatter),
    `${where}: frontmatter must allow edit on openspec/**`,
  );
}

test("architect-openspec-first: preflight-before-inspection clause in both prompt copies", () => {
  assertPromptCopiesContain("preflight-before-inspection", [
    {
      pattern: /before ANY inspection, discovery, or delegation action/,
      message: "preflight must run before any inspection, discovery, or delegation",
    },
  ]);
});

test("architect-openspec-first: skill-declaration clause in both prompt copies", () => {
  assertPromptCopiesContain("skill-declaration", [
    {
      pattern: /loaded, or that none was available/i,
      message: "architect must declare the loaded OpenSpec skill or that none was available",
    },
  ]);
});

test("architect-openspec-first: CLI-as-state-source clause in both prompt copies", () => {
  assertPromptCopiesContain("CLI-as-state-source", [
    {
      pattern: /OpenSpec CLI.{0,200}?authoritative source/s,
      message: "OpenSpec CLI must be the authoritative source of spec and change state",
    },
    {
      pattern: /Raw file reads must not substitute the CLI for state/,
      message: "raw reads only remain allowed for content work, never for state reporting",
    },
  ]);
});

test("architect-openspec-first: frontmatter permission blocks unchanged in both prompt copies", () => {
  for (const path of ARCHITECT_PROMPT_FILES) {
    const text = readCorrectionRoundFile(path);
    assertNoBodyPermissions(text, path);
    assertFrontmatterPermissionsUnchanged(text, path);
  }
});

// ---------------------------------------------------------------------------
// 13.6. Architect prompt contract regression: preflight stop, skill selection
//       and content-work allowance (scenarios 2, 3 and 6)
// ---------------------------------------------------------------------------

test("architect-openspec-first: preflight failure stops the workflow in both prompt copies", () => {
  assertPromptCopiesContain("preflight failure stops workflow", [
    {
      pattern: /STOP, report the concrete fix/,
      message: "preflight failure requires stopping and reporting the concrete fix",
    },
    {
      pattern: /do not fall back to ad-hoc file editing/,
      message: "preflight failure must not be worked around with ad-hoc edits",
    },
  ]);
});

test("architect-openspec-first: matching skill loaded before guiding in both prompt copies", () => {
  assertPromptCopiesContain("matching skill loaded before guiding", [
    {
      pattern: /openspec-explore/,
      message: "names openspec-explore for ambiguous or incomplete requirements",
    },
    {
      pattern: /openspec-propose/,
      message: "names openspec-propose once the intent is clear",
    },
    {
      pattern: /before guiding specification\s+or design/,
      message: "skill must be loaded before guiding specification or design",
    },
  ]);
});

test("architect-openspec-first: direct file reads remain allowed for content work in both prompt copies", () => {
  assertPromptCopiesContain("direct file reads allowed", [
    {
      pattern: /direct file reads remain allowed/,
      message: "direct reads remain allowed for code inspection and artifact content work",
    },
  ]);
});

// ---------------------------------------------------------------------------
// 13.7. AGENTS.md documentation regression
//       The OpenSpec-first rules must be documented in AGENTS.md
// ---------------------------------------------------------------------------

const AGENTS_MD = join(process.cwd(), "AGENTS.md");
const AGENTS_OPEN_SPEC_FIRST_HEADING = "## OpenSpec primero en cada sesión";

function assertAgentsMdOpenSpecFirst(text, where) {
  assert.strictEqual(
    countOccurrences(text, AGENTS_OPEN_SPEC_FIRST_HEADING),
    1,
    `${where}: the "## OpenSpec primero en cada sesión" heading must appear exactly once`,
  );
  assertContains(
    text,
    /preflight de OpenSpec una vez|antes de la primera inspecci/,
    `${where}: documents the preflight-before-any-action rule`,
  );
  assertContains(
    text,
    /declara qué habilidad cargó|ninguna estaba disponible/,
    `${where}: documents the skill-declaration rule`,
  );
  assertContains(
    text,
    /CLI de OpenSpec|openspec list|openspec show/,
    `${where}: documents the CLI-as-state-source rule`,
  );
}

test("AGENTS.md: OpenSpec primero en cada sesión section present exactly once", () => {
  const text = readFileSync(AGENTS_MD, "utf8");
  assertAgentsMdOpenSpecFirst(text, AGENTS_MD);
});

// ---------------------------------------------------------------------------
// 13.8. Docs entry regression
//       The change entry exists with the six required sections and is linked
//       from docs/CHANGELOG.md
// ---------------------------------------------------------------------------

const CHANGE_ENTRY = join(
  process.cwd(),
  "docs",
  "changes",
  "2026-12-03-architect-openspec-first.md",
);
const CHANGELOG_MD = join(process.cwd(), "docs", "CHANGELOG.md");

const REQUIRED_CHANGE_SECTIONS = Object.freeze([
  "## Contexto",
  "## Qué cambió",
  "## Por qué",
  "## Cómo se usa",
  "## Impacto / Migración",
  "## Evidencia",
]);

function assertChangeEntryHasRequiredSections(text, where) {
  for (const section of REQUIRED_CHANGE_SECTIONS) {
    assert.strictEqual(
      countOccurrences(text, section),
      1,
      `${where}: required section "${section}" must appear exactly once`,
    );
  }
}

test("docs/changes entry exists with the six required sections", () => {
  const text = readFileSync(CHANGE_ENTRY, "utf8");
  assertChangeEntryHasRequiredSections(text, CHANGE_ENTRY);
});

test("docs/CHANGELOG.md links the architect-openspec-first change entry", () => {
  const changelog = readFileSync(CHANGELOG_MD, "utf8");
  assertContains(
    changelog,
    /\[2026-12-03\] architect-openspec-first\*\*/,
    "CHANGELOG.md must link the architect-openspec-first entry",
  );
  assertContains(
    changelog,
    /changes\/2026-12-03-architect-openspec-first\.md/,
    "CHANGELOG.md must link the change entry file",
  );
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log("");
console.log(`Results: ${passed} passed, ${failed} failed, ${skipped} skipped`);
if (failed > 0) {
  process.exit(1);
}
