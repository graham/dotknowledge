#!/usr/bin/env node
/**
 * knowledge-keeper: build-index.js
 *
 * Generates _meta.json (file metadata index) and _tags.json (tag -> files map)
 * from all markdown files in the knowledge directory. These indexes enable fast
 * search and tag lookups without reading every file.
 *
 * Usage:
 *   node build-index.js <knowledge-dir> [options]
 *
 * Options:
 *   --json    Output generated data to stdout instead of writing files
 *
 * Examples:
 *   node build-index.js ./knowledge
 *   node build-index.js ./knowledge --json
 */

const fs = require('fs');
const path = require('path');
const { collectMarkdownFiles, parseFrontmatter, getOneLineSummary } = require('./lib/utils');

const args = process.argv.slice(2);

if (args.length < 1 || args[0] === '--help' || args[0] === '-h') {
  console.log(`
Knowledge Keeper — Build Index

Usage:
  node build-index.js <knowledge-dir> [options]

Options:
  --json    Output to stdout as JSON instead of writing files

Examples:
  node build-index.js ./knowledge
  node build-index.js ./knowledge --json
`);
  process.exit(0);
}

const knowledgeDir = path.resolve(args[0]);
let jsonOutput = false;

for (let i = 1; i < args.length; i++) {
  if (args[i] === '--json') jsonOutput = true;
}

if (!fs.existsSync(knowledgeDir)) {
  console.error(`Error: Knowledge directory not found: ${knowledgeDir}`);
  process.exit(1);
}

// Collect all files, excluding _drops and _archive from the index
const skipFiles = new Set(['_inbox.md', '_automated_inbox.md', '_index.md']);
const allFiles = collectMarkdownFiles(knowledgeDir, [], ['_drops', '_archive']);

const meta = [];
const tags = {};

for (const filePath of allFiles) {
  const relPath = path.relative(knowledgeDir, filePath);

  if (skipFiles.has(relPath)) continue;

  const content = fs.readFileSync(filePath, 'utf8');
  const fm = parseFrontmatter(content);
  if (!fm) continue;

  const lineCount = content.split('\n').length;
  const summary = getOneLineSummary(content);
  const fileTags = Array.isArray(fm.tags) ? fm.tags : (fm.tags ? [fm.tags] : []);
  const related = Array.isArray(fm.related) ? fm.related : (fm.related ? [fm.related] : []);

  meta.push({
    file: relPath,
    type: fm.type || 'unknown',
    name: fm.name || path.basename(filePath, '.md'),
    tags: fileTags,
    related,
    'last-updated': fm['last-updated'] || null,
    summary,
    lines: lineCount,
  });

  for (const tag of fileTags) {
    const key = tag.toLowerCase();
    if (!tags[key]) tags[key] = [];
    tags[key].push(relPath);
  }
}

// Sort tags alphabetically, file lists alphabetically within each tag
const sortedTags = {};
for (const key of Object.keys(tags).sort()) {
  sortedTags[key] = tags[key].sort();
}

if (jsonOutput) {
  console.log(JSON.stringify({ meta, tags: sortedTags }, null, 2));
  process.exit(0);
}

const metaPath = path.join(knowledgeDir, '_meta.json');
const tagsPath = path.join(knowledgeDir, '_tags.json');

fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');
fs.writeFileSync(tagsPath, JSON.stringify(sortedTags, null, 2) + '\n', 'utf8');

console.log(`Built index: ${meta.length} files indexed`);
console.log(`  _meta.json: ${metaPath}`);
console.log(`  _tags.json: ${tagsPath} (${Object.keys(sortedTags).length} tags)`);
