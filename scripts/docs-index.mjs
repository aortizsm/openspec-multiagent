#!/usr/bin/env node
// scripts/docs-index.mjs - Generates the capability index block in docs/README.md
// from the guides under docs/guides/*.md.
//
// For each guide it extracts the leading `#` heading and its one-line purpose
// (the first sentence of the first non-empty paragraph after the heading) and
// rewrites ONLY the block between the managed markers
// `<!-- docs:index:start -->` / `<!-- docs:index:end -->`, preserving everything
// outside the markers byte-for-byte.
//
// Default: print the regenerated block to stdout (no tree mutation).
// --write: persist the block in docs/README.md.

import { readFileSync, existsSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { extractGuideInfo } from "./lib.mjs";

const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const README_PATH = join(REPO_DIR, "docs", "README.md");
const GUIDES_DIR = join(REPO_DIR, "docs", "guides");
const MARKER_START = "<!-- docs:index:start -->";
const MARKER_END = "<!-- docs:index:end -->";

function listGuides() {
  if (!existsSync(GUIDES_DIR)) return [];
  return readdirSync(GUIDES_DIR)
    .filter((f) => f.endsWith(".md"))
    .sort();
}

function readGuide(file) {
  return readFileSync(join(GUIDES_DIR, file), "utf8");
}

function generateBlock() {
  const files = listGuides();
  const lines = [];
  lines.push(MARKER_START);
  lines.push("");
  lines.push(...indexPreamble());
  lines.push("");
  if (files.length === 0) {
    lines.push("*No hay guías de capacidad registradas.*");
  } else {
    lines.push(...guideEntries(files));
  }
  lines.push("");
  lines.push(MARKER_END);
  return lines.join("\n");
}

/** Introductory lines of the generated index block. */
function indexPreamble() {
  return [
    "## Índice de capacidades",
    "",
    "Este índice se genera automáticamente con `npm run docs:index` a partir de",
    "las guías de `docs/guides/`. Cada entrada enlaza su guía y resume su",
    "propósito en una línea. Se regenera cada vez que se añade o modifica una",
    "guía; todo lo que queda fuera de estos marcadores se conserva.",
  ];
}

/** One index entry per guide file. */
function guideEntries(files) {
  const lines = [];
  for (const file of files) {
    const info = extractGuideInfo(readGuide(file));
    const name = file.replace(/\.md$/, "");
    if (!info) {
      lines.push(`- ${name} — (sin heading # ni propósito de una línea)`);
      continue;
    }
    const displayHeading = info.heading.replace(/`/g, "");
    lines.push(`- [${displayHeading}](guides/${file}) — ${info.purpose}`);
  }
  return lines;
}

function readCurrentFile() {
  if (!existsSync(README_PATH)) return "";
  return readFileSync(README_PATH, "utf8");
}

function replaceBlock(current, block) {
  const startIdx = current.indexOf(MARKER_START);
  const endIdx = current.lastIndexOf(MARKER_END);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return current.endsWith("\n") ? current + block : current + "\n" + block;
  }
  const before = current.slice(0, startIdx).replace(/\n+$/, "");
  const after = current.slice(endIdx + MARKER_END.length).replace(/^\n+/, "");
  return `${before}\n${block}\n${after}`;
}

function main() {
  const write = process.argv.includes("--write");
  const block = generateBlock();

  if (write) {
    const current = readCurrentFile();
    const next = replaceBlock(current, block);
    const dir = dirname(README_PATH);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(README_PATH, next);
    console.log(`Wrote generated index block to ${README_PATH}`);
  } else {
    process.stdout.write(block);
  }
}

main();
