#!/usr/bin/env node
/**
 * knowledge-keeper: list-files.js
 *
 * Lists all files in the knowledge directory with line counts, type, and health flags.
 * Files over 500 lines are flagged as split candidates with suggestions.
 *
 * Usage:
 *   node list-files.js <knowledge-dir> [options]
 *
 * Options:
 *   --sort size         Sort by file size (default: by path)
 *   --sort updated      Sort by last-updated date (newest first)
 *   --type <type>       Filter by entity type
 *   --large-only        Only show files over 500 lines
 *   --json              Output as JSON
 *
 * Examples:
 *   node list-files.js ./knowledge
 *   node list-files.js ./knowledge --sort size
 *   node list-files.js ./knowledge --large-only
 */

const fs = require('fs');
const path = require('path');
const { collectMarkdownFiles, parseFrontmatter, daysSince } = require('./lib/utils');

// ── Argument parsing ──────────────────────────────────────────────────────────

const args = process.argv.slice(2);

if (args.length < 1 || args[0] === '--help' || args[0] === '-h') {
  console.log(`
Knowledge Keeper — List Files

Usage:
  node list-files.js <knowledge-dir> [options]

Options:
  --sort size       Sort by line count (largest first)
  --sort updated    Sort by last-updated date (newest first)
  --type <type>     Filter by entity type
  --large-only      Only show files over 500 lines
  --include-archive Include archived files
  --json            Output JSON
`);
  process.exit(0);
}

const knowledgeDir = path.resolve(args[0]);
let sortBy = 'path';
let filterType = null;
let largeOnly = false;
let jsonOutput = false;
let includeArchive = false;

for (let i = 1; i < args.length; i++) {
  if (args[i] === '--sort') sortBy = args[++i];
  else if (args[i] === '--type') filterType = args[++i];
  else if (args[i] === '--large-only') largeOnly = true;
  else if (args[i] === '--json') jsonOutput = true;
  else if (args[i] === '--include-archive') includeArchive = true;
}

const LARGE_THRESHOLD = 500;

// ── Utilities ─────────────────────────────────────────────────────────────────

function splitSuggestion(meta, lineCount, relPath) {
  const type = meta.type || 'unknown';
  const name = path.basename(relPath, '.md');
  const dir = path.dirname(relPath);

  const suggestions = [];

  switch (type) {
    case 'person':
      suggestions.push(`Split ${name}.md into a directory: ${dir}/${name}/`);
      suggestions.push(`  → ${dir}/${name}/overview.md  (At a Glance, Contact)`);
      suggestions.push(`  → ${dir}/${name}/responsibilities.md`);
      suggestions.push(`  → ${dir}/${name}/knowledge-areas.md`);
      suggestions.push(`  → ${dir}/${name}/notes.md  (history, observations)`);
      break;
    case 'topic':
      suggestions.push(`Split ${name}.md into sub-topic files in topics/`);
      suggestions.push(`  → Keep ${name}.md as an overview`);
      suggestions.push(`  → Extract major sections into ${name}-<section>.md`);
      break;
    case 'event':
      suggestions.push(`Extract action items → responsibilities/${name}-actions.md`);
      suggestions.push(`Keep ${name}.md as a summary/decisions-only file`);
      break;
    case 'responsibility':
      suggestions.push(`Split into sub-area files within a directory: responsibilities/${name}/`);
      break;
    case 'module':
      suggestions.push(`Split ${name}.md into a directory: ${dir}/${name}/`);
      suggestions.push(`  → ${dir}/${name}/overview.md  (Overview, Installation)`);
      suggestions.push(`  → ${dir}/${name}/api.md  (Key API reference)`);
      suggestions.push(`  → ${dir}/${name}/patterns.md  (Usage patterns, configuration)`);
      break;
    case 'snippet':
      suggestions.push(`Split into individual snippet files in snippets/`);
      suggestions.push(`  → Extract each variant or recipe into its own file`);
      break;
    default:
      suggestions.push(`Consider splitting into a directory: ${dir}/${name}/`);
      suggestions.push(`  → Extract logical sections into separate files`);
  }

  return suggestions;
}

function formatDate(dateStr) {
  if (!dateStr) return 'unknown';
  return dateStr;
}

// ── Main ──────────────────────────────────────────────────────────────────────

if (!fs.existsSync(knowledgeDir)) {
  console.error(`Error: Knowledge directory not found: ${knowledgeDir}`);
  process.exit(1);
}

const excludeDirs = includeArchive ? ['_drops'] : ['_archive', '_drops'];
const allFiles = collectMarkdownFiles(knowledgeDir, [], excludeDirs);

if (allFiles.length === 0) {
  console.log('No markdown files found in knowledge directory.');
  process.exit(0);
}

const entries = allFiles.map(filePath => {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const meta = parseFrontmatter(content) || {};
  const relPath = path.relative(process.cwd(), filePath);
  const lineCount = lines.length;
  const isLarge = lineCount > LARGE_THRESHOLD;
  const age = daysSince(meta['last-updated']);
  const isStale = age !== null && age > 90;

  return {
    file: relPath,
    filename: path.basename(filePath, '.md'),
    type: meta.type || 'unknown',
    name: meta.name || path.basename(filePath, '.md'),
    tags: Array.isArray(meta.tags) ? meta.tags : (meta.tags ? [meta.tags] : []),
    lastUpdated: meta['last-updated'] || null,
    lineCount,
    isLarge,
    isStale,
    ageDays: age,
    splitSuggestions: isLarge ? splitSuggestion(meta, lineCount, relPath) : [],
    hasFrontmatter: !!content.match(/^---\r?\n[\s\S]*?\r?\n---/),
  };
});

// Filter
let filtered = filterType ? entries.filter(e => e.type === filterType) : entries;
if (largeOnly) filtered = filtered.filter(e => e.isLarge);

// Sort
if (sortBy === 'size') {
  filtered.sort((a, b) => b.lineCount - a.lineCount);
} else if (sortBy === 'updated') {
  filtered.sort((a, b) => {
    if (!a.lastUpdated) return 1;
    if (!b.lastUpdated) return -1;
    return b.lastUpdated.localeCompare(a.lastUpdated);
  });
} else {
  filtered.sort((a, b) => a.file.localeCompare(b.file));
}

// ── Output ────────────────────────────────────────────────────────────────────

if (jsonOutput) {
  console.log(JSON.stringify(filtered, null, 2));
  process.exit(0);
}

const totalLines = filtered.reduce((s, e) => s + e.lineCount, 0);
const largeCount = filtered.filter(e => e.isLarge).length;
const staleCount = filtered.filter(e => e.isStale).length;
const noFrontmatterCount = filtered.filter(e => !e.hasFrontmatter).length;

const typeGroups = {};
for (const e of filtered) {
  typeGroups[e.type] = (typeGroups[e.type] || 0) + 1;
}

console.log(`\n${'='.repeat(68)}`);
console.log(`  Knowledge Base -- File Listing`);
console.log(`  Directory: ${knowledgeDir}`);
console.log(`${'-'.repeat(68)}`);
console.log(`  Total files: ${filtered.length}  |  Total lines: ${totalLines.toLocaleString()}`);

const typeSummary = Object.entries(typeGroups).map(([t, n]) => `${n} ${t}`).join(', ');
if (typeSummary) console.log(`  By type: ${typeSummary}`);

const flags = [];
if (largeCount) flags.push(`[!] ${largeCount} file(s) over ${LARGE_THRESHOLD} lines`);
if (staleCount) flags.push(`[!] ${staleCount} file(s) not updated in 90+ days`);
if (noFrontmatterCount) flags.push(`[!] ${noFrontmatterCount} file(s) missing frontmatter`);
if (flags.length) {
  console.log(`${'-'.repeat(68)}`);
  for (const f of flags) console.log(`  ${f}`);
}

console.log(`${'='.repeat(68)}\n`);

// Group by directory for display
const byDir = {};
for (const e of filtered) {
  const dir = path.dirname(e.file);
  if (!byDir[dir]) byDir[dir] = [];
  byDir[dir].push(e);
}

for (const [dir, dirEntries] of Object.entries(byDir)) {
  console.log(`  ${dir}/`);

  for (const e of dirEntries) {
    const typeLabel = `[${e.type}]`.padEnd(18);
    const sizeStr = e.lineCount.toString().padStart(4) + ' lines';
    const sizeFlag = e.isLarge ? ' [!] LARGE' : '';
    const staleFlag = e.isStale ? ` [stale: ${e.ageDays}d]` : '';
    const fmFlag = !e.hasFrontmatter ? ' [!] no frontmatter' : '';
    const tags = e.tags.length ? `  [${e.tags.join(', ')}]` : '';

    console.log(`   ${typeLabel} ${path.basename(e.file)}`);
    console.log(`      ${sizeStr}${sizeFlag}${staleFlag}${fmFlag}   ${e.name}${tags}`);
    console.log(`      Last updated: ${formatDate(e.lastUpdated)}`);

    if (e.isLarge && e.splitSuggestions.length > 0) {
      console.log(`      Split suggestions:`);
      for (const s of e.splitSuggestions) {
        console.log(`        ${s}`);
      }
    }
    console.log('');
  }
}

// Summary table (when sorting by size)
if (sortBy === 'size' && filtered.length > 5) {
  console.log(`${'-'.repeat(68)}`);
  console.log(`  Top 10 largest files:`);
  for (const e of filtered.slice(0, 10)) {
    const bar = '#'.repeat(Math.round(e.lineCount / 50)).slice(0, 20);
    const flag = e.isLarge ? '[!]' : '   ';
    console.log(`  ${flag} ${e.lineCount.toString().padStart(5)} |${bar}  ${e.file}`);
  }
  console.log('');
}
