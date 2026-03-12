#!/usr/bin/env node
/**
 * knowledge-keeper: audit.js
 *
 * Comprehensive health check for the knowledge directory.
 * Checks for: missing frontmatter, orphaned related-links, large files,
 * stale entries, missing index entries, tag consistency, and duplicate names.
 *
 * Usage:
 *   node audit.js <knowledge-dir> [options]
 *
 * Options:
 *   --fix-index     Regenerate _index.md from existing files (safe, non-destructive)
 *   --json          Output JSON report
 *
 * Examples:
 *   node audit.js ./knowledge
 *   node audit.js ./knowledge --fix-index
 */

const fs = require('fs');
const path = require('path');
const { collectMarkdownFiles, parseFrontmatter, daysSince, getOneLineSummary } = require('./lib/utils');

// -- Argument parsing ----------------------------------------------------------

const args = process.argv.slice(2);

if (args.length < 1 || args[0] === '--help' || args[0] === '-h') {
  console.log(`
Knowledge Keeper — Audit

Usage:
  node audit.js <knowledge-dir> [options]

Options:
  --fix-index   Regenerate _index.md from all existing files
  --json        Output JSON report

Examples:
  node audit.js ./knowledge
  node audit.js ./knowledge --fix-index
`);
  process.exit(0);
}

const knowledgeDir = path.resolve(args[0]);
let fixIndex = false;
let jsonOutput = false;

for (let i = 1; i < args.length; i++) {
  if (args[i] === '--fix-index') fixIndex = true;
  else if (args[i] === '--json') jsonOutput = true;
}

const LARGE_THRESHOLD = 500;
const STALE_DAYS = 90;

// -- --fix-index ---------------------------------------------------------------

function generateIndex(allFiles, knowledgeDir) {
  const typeGroups = { person: [], event: [], topic: [], responsibility: [], fact: [], decision: [], project: [], system: [], 'meeting-series': [], link: [], plan: [], module: [], snippet: [], other: [] };

  for (const filePath of allFiles) {
    const relToKnowledge = path.relative(knowledgeDir, filePath);
    if (relToKnowledge === '_index.md') continue;

    const content = fs.readFileSync(filePath, 'utf8');
    const meta = parseFrontmatter(content) || {};
    const type = meta.type || 'other';
    const name = meta.name || path.basename(filePath, '.md');
    const summary = getOneLineSummary(content);
    const group = typeGroups[type] || typeGroups.other;
    group.push({ name, file: relToKnowledge, summary });
  }

  const now = new Date().toISOString().split('T')[0];
  let index = `---\ntype: index\nlast-updated: ${now}\n---\n\n# Knowledge Base Index\n\n`;

  const sections = [
    ['People', typeGroups.person],
    ['Events', typeGroups.event],
    ['Topics', typeGroups.topic],
    ['Responsibilities', typeGroups.responsibility],
    ['Facts', typeGroups.fact],
    ['Decisions', typeGroups.decision],
    ['Projects', typeGroups.project],
    ['Systems', typeGroups.system],
    ['Meetings', typeGroups['meeting-series']],
    ['Links', typeGroups.link],
    ['Plans', typeGroups.plan],
    ['Modules', typeGroups.module],
    ['Snippets', typeGroups.snippet],
    ['Other', typeGroups.other],
  ];

  for (const [title, entries] of sections) {
    if (entries.length === 0) continue;
    index += `## ${title}\n`;
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      const summary = e.summary ? ` — ${e.summary}` : '';
      index += `- [${e.name}](${e.file})${summary}\n`;
    }
    index += '\n';
  }

  return index;
}

// -- Main audit ----------------------------------------------------------------

if (!fs.existsSync(knowledgeDir)) {
  console.error(`Error: Knowledge directory not found: ${knowledgeDir}`);
  process.exit(1);
}

const allFiles = collectMarkdownFiles(knowledgeDir, [], ['_drops']);

const report = {
  totalFiles: allFiles.length,
  issues: {
    missingFrontmatter: [],
    orphanedRelatedLinks: [],
    largeFiles: [],
    staleFiles: [],
    missingIndexEntries: [],
    duplicateNames: [],
    invalidDates: [],
    staleDrops: [],
    staleMetaIndex: false,
    archiveCandidates: [],
    staleLinks: [],
  },
  stats: {
    byType: {},
    totalLines: 0,
    avgLines: 0,
    tagsUsed: {},
  },
};

const allFilenames = new Set(allFiles.map(f => path.basename(f, '.md')));
const nameToFiles = {};
const allEntries = [];

for (const filePath of allFiles) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const meta = parseFrontmatter(content);
  const relPath = path.relative(process.cwd(), filePath);
  const filename = path.basename(filePath, '.md');
  const lineCount = lines.length;

  report.stats.totalLines += lineCount;

  // Track names for duplicate detection
  const displayName = meta?.name || filename;
  if (!nameToFiles[displayName]) nameToFiles[displayName] = [];
  nameToFiles[displayName].push(relPath);

  // Missing frontmatter
  if (!meta) {
    report.issues.missingFrontmatter.push(relPath);
    allEntries.push({ file: relPath, filename, meta: {}, lineCount });
    continue;
  }

  allEntries.push({ file: relPath, filename, meta, lineCount });

  // Type stats
  const type = meta.type || 'unknown';
  report.stats.byType[type] = (report.stats.byType[type] || 0) + 1;

  // Tag stats
  const tags = Array.isArray(meta.tags) ? meta.tags : (meta.tags ? [meta.tags] : []);
  for (const tag of tags) {
    report.stats.tagsUsed[tag] = (report.stats.tagsUsed[tag] || 0) + 1;
  }

  // Large files
  if (lineCount > LARGE_THRESHOLD) {
    report.issues.largeFiles.push({ file: relPath, lineCount, type });
  }

  // Stale files (skip index)
  if (type !== 'index') {
    const age = daysSince(meta['last-updated']);
    if (age === null) {
      report.issues.invalidDates.push({ file: relPath, lastUpdated: meta['last-updated'] || 'missing' });
    } else if (age > STALE_DAYS) {
      report.issues.staleFiles.push({ file: relPath, ageDays: age, lastUpdated: meta['last-updated'] });
    }
  }

  // Orphaned related links
  const related = Array.isArray(meta.related) ? meta.related : (meta.related ? [meta.related] : []);
  for (const ref of related) {
    const cleanRef = ref.replace(/\.md$/, '');
    if (!allFilenames.has(cleanRef)) {
      report.issues.orphanedRelatedLinks.push({ file: relPath, brokenRef: ref });
    }
  }
}

report.stats.avgLines = allFiles.length > 0 ? Math.round(report.stats.totalLines / allFiles.length) : 0;

// Duplicate names
for (const [name, files] of Object.entries(nameToFiles)) {
  if (files.length > 1) {
    report.issues.duplicateNames.push({ name, files });
  }
}

// Index check
const indexPath = path.join(knowledgeDir, '_index.md');
if (fs.existsSync(indexPath)) {
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  for (const entry of allEntries) {
    if (entry.filename === '_index') continue;
    if (entry.meta.type === 'index') continue;
    // Check if this file is mentioned in the index
    if (!indexContent.includes(entry.filename)) {
      report.issues.missingIndexEntries.push(entry.file);
    }
  }
} else {
  report.issues.missingIndexEntries.push('_index.md does not exist — run with --fix-index to create it');
}

// -- Drops directory check ----------------------------------------------------

const dropsDir = path.join(knowledgeDir, '_drops');
if (fs.existsSync(dropsDir)) {
  const dropFiles = fs.readdirSync(dropsDir).filter(f => f.endsWith('.md'));
  for (const dropFile of dropFiles) {
    const dropPath = path.join(dropsDir, dropFile);
    const stat = fs.statSync(dropPath);
    const ageMs = Date.now() - stat.mtimeMs;
    const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
    if (ageDays > 7) {
      report.issues.staleDrops.push({ file: `_drops/${dropFile}`, ageDays });
    }
  }
  report.stats.dropCount = dropFiles.length;
}

// -- _meta.json freshness check ----------------------------------------------

const metaPath = path.join(knowledgeDir, '_meta.json');
if (fs.existsSync(metaPath)) {
  const metaMtime = fs.statSync(metaPath).mtimeMs;
  const newestMd = allFiles.reduce((max, f) => {
    const mtime = fs.statSync(f).mtimeMs;
    return mtime > max ? mtime : max;
  }, 0);
  if (newestMd > metaMtime) {
    report.issues.staleMetaIndex = true;
  }
}

// -- Archive candidates ------------------------------------------------------

for (const entry of allEntries) {
  if (!entry.meta || !entry.meta.type) continue;
  const type = entry.meta.type;
  const age = daysSince(entry.meta['last-updated']);

  if (type === 'project' && (entry.meta.status === 'completed' || entry.meta.status === 'cancelled') && age !== null && age > 30) {
    report.issues.archiveCandidates.push({ file: entry.file, reason: `${type} with status ${entry.meta.status}, ${age}d old` });
  } else if (type === 'decision' && entry.meta.status === 'superseded' && age !== null && age > 30) {
    report.issues.archiveCandidates.push({ file: entry.file, reason: `superseded decision, ${age}d old` });
  } else if (type === 'link' && (entry.meta.status === 'dead' || entry.meta.status === 'deprecated')) {
    report.issues.archiveCandidates.push({ file: entry.file, reason: `${entry.meta.status} link` });
  } else if (type === 'event') {
    const eventAge = daysSince(entry.meta.date);
    if (eventAge !== null && eventAge > 180) {
      report.issues.archiveCandidates.push({ file: entry.file, reason: `event older than 6 months (${eventAge}d)` });
    }
  }
}

// -- Stale link verification check -------------------------------------------

for (const entry of allEntries) {
  if (entry.meta && entry.meta.type === 'link' && entry.meta['last-verified']) {
    const verifiedAge = daysSince(entry.meta['last-verified']);
    if (verifiedAge !== null && verifiedAge > 30) {
      report.issues.staleLinks.push({ file: entry.file, lastVerified: entry.meta['last-verified'], ageDays: verifiedAge });
    }
  }
}

// -- --fix-index ---------------------------------------------------------------

if (fixIndex) {
  const indexContent = generateIndex(allFiles, knowledgeDir);
  fs.writeFileSync(indexPath, indexContent, 'utf8');
  console.log(`[ok] Regenerated _index.md with ${allFiles.length - 1} entries.`);
  if (!jsonOutput) {
    console.log(`   Written to: ${indexPath}`);
  }
}

// -- Output --------------------------------------------------------------------

if (jsonOutput) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

const totalIssues = Object.values(report.issues).reduce((s, v) => s + (Array.isArray(v) ? v.length : 0), 0) + (report.issues.staleMetaIndex ? 1 : 0);

console.log(`\n${'='.repeat(68)}`);
console.log(`  Knowledge Base — Health Audit`);
console.log(`  Directory: ${knowledgeDir}`);
console.log(`${'-'.repeat(68)}`);
console.log(`  Files: ${report.totalFiles}  |  Total lines: ${report.stats.totalLines.toLocaleString()}  |  Avg: ${report.stats.avgLines} lines/file`);

const typeSummary = Object.entries(report.stats.byType).map(([t, n]) => `${n} ${t}`).join(', ');
if (typeSummary) console.log(`  Types: ${typeSummary}`);

const topTags = Object.entries(report.stats.tagsUsed).sort((a, b) => b[1] - a[1]).slice(0, 8);
if (topTags.length) console.log(`  Top tags: ${topTags.map(([t, n]) => `${t}(${n})`).join(', ')}`);

console.log(`${'-'.repeat(68)}`);
console.log(`  Health: ${totalIssues === 0 ? '[ok] All good!' : `[!]  ${totalIssues} issue(s) found`}\n`);

function section(title, items, renderer) {
  if (items.length === 0) {
    console.log(`  [ok] ${title}: none`);
  } else {
    console.log(`  [!]  ${title}: ${items.length}`);
    for (const item of items.slice(0, 10)) {
      renderer(item);
    }
    if (items.length > 10) console.log(`     ... and ${items.length - 10} more`);
  }
  console.log('');
}

section('Missing frontmatter', report.issues.missingFrontmatter, f => {
  console.log(`     -${f}`);
});

section('Orphaned related-links', report.issues.orphanedRelatedLinks, o => {
  console.log(`     -${o.file}`);
  console.log(`       Broken ref: "${o.brokenRef}"`);
});

section(`Large files (>${LARGE_THRESHOLD} lines)`, report.issues.largeFiles, f => {
  console.log(`     -${f.file}  (${f.lineCount} lines, type: ${f.type})`);
});

section(`Stale files (>${STALE_DAYS} days since update)`, report.issues.staleFiles, f => {
  console.log(`     -${f.file}  (${f.ageDays} days, last: ${f.lastUpdated})`);
});

section('Missing from _index.md', report.issues.missingIndexEntries, f => {
  console.log(`     -${f}`);
});

section('Duplicate names', report.issues.duplicateNames, d => {
  console.log(`     Name: "${d.name}"`);
  for (const f of d.files) console.log(`       -${f}`);
});

section('Invalid/missing dates', report.issues.invalidDates, d => {
  console.log(`     -${d.file}  (last-updated: "${d.lastUpdated}")`);
});

section('Stale drops (>7 days in _drops/)', report.issues.staleDrops, d => {
  console.log(`     -${d.file}  (${d.ageDays} days old)`);
});

section('Archive candidates', report.issues.archiveCandidates, c => {
  console.log(`     -${c.file}  (${c.reason})`);
});

section('Links needing verification (>30 days)', report.issues.staleLinks, l => {
  console.log(`     -${l.file}  (last verified: ${l.lastVerified}, ${l.ageDays}d ago)`);
});

if (report.issues.staleMetaIndex) {
  console.log(`  [!]  Search index outdated: _meta.json is older than newest .md file`);
  console.log(`     Run: node build-index.js ${args[0]}`);
  console.log('');
}

if (report.issues.missingIndexEntries.length > 0 && !fixIndex) {
  console.log(`  Tip: Run with --fix-index to auto-regenerate _index.md`);
}

if (totalIssues === 0 && !report.issues.staleMetaIndex) {
  console.log(`  Your knowledge base is in great shape!`);
}

console.log(`${'='.repeat(68)}\n`);
