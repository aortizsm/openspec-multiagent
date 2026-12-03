#!/usr/bin/env node
// scripts/docs-audit.mjs - Informational audit: lists every capability under
// openspec/specs/ that has no docs/guides/<capability>.md, and reports guides
// that lack a leading `#` heading or a one-line purpose. Exits 0 always
// (unless the specs dir is unreadable). Missing guides do NOT gate the suite.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { extractGuideInfo } from "./lib.mjs";

const REPO_DIR = process.cwd();
const SPECS_DIR = join(REPO_DIR, "openspec", "specs");
const GUIDES_DIR = join(REPO_DIR, "docs", "guides");

function listCapabilities(specsDir) {
  const entries = readdirSync(specsDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function hasGuide(capability) {
  return existsSync(join(GUIDES_DIR, `${capability}.md`));
}

function listGuides() {
  if (!existsSync(GUIDES_DIR)) return [];
  return readdirSync(GUIDES_DIR).filter((f) => f.endsWith(".md")).sort();
}

function guideInfo(guide) {
  const content = readFileSync(join(GUIDES_DIR, guide), "utf8");
  return extractGuideInfo(content);
}

function main() {
  if (!existsSync(SPECS_DIR)) {
    console.error(`Error: specs directory not readable: ${SPECS_DIR}`);
    process.exit(1);
  }

  const capabilities = listCapabilities(SPECS_DIR);
  const missing = capabilities.filter((capability) => !hasGuide(capability));

  if (missing.length === 0) {
    console.log("All capabilities have a documentation guide.");
  } else {
    console.log("Capabilities without a documentation guide:");
    for (const capability of missing) {
      console.log(`- ${capability}`);
    }
    const word = missing.length === 1 ? "capability" : "capabilities";
    console.log(`\n${missing.length} ${word} without a guide.`);
  }

  // Guide-quality check: every guide must start with a `#` heading and provide
  // a one-line purpose (first sentence of the first paragraph after it).
  const guides = listGuides();
  const malformed = [];
  for (const guide of guides) {
    const info = guideInfo(guide);
    if (!info) malformed.push(guide);
  }

  if (malformed.length > 0) {
    console.log("\nGuides missing a leading `#` heading or a one-line purpose:");
    for (const guide of malformed) {
      console.log(`- ${guide}`);
    }
    console.log(`\n${malformed.length} guide(s) do not follow the page convention.`);
  }

  // Informational only: never fails the suite.
  process.exit(0);
}

main();
