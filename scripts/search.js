#!/usr/bin/env node
/**
 * knowledge-keeper: search.js
 *
 * Search the knowledge directory for text, tags, or related entities.
 *
 * Usage:
 *   node search.js <knowledge-dir> "<query>" [options]
 *
 * Options:
 *   --tag <tagname>       Filter results to files with this tag in frontmatter
 *   --type <type>         Filter by entity type (person, event, topic, responsibility, fact)
 *   --related             Also return files that list a matched file in their 'related:' field
 *   --context <n>         Lines of context around each match (default: 3)
 *   --json                Output as JSON instead of human-readable
 *
 * Examples:
 *   node search.js ./knowledge "alice"
 *   node search.js ./knowledge "deployment" --tag backend
 *   node search.js ./knowledge "alice-chen" --related
 *   node search.js ./knowledge "" --type person --tag vendor
 */

const fs = require('fs');
const path = require('path');
const { collectMarkdownFiles, parseFrontmatter } = require('./lib/utils');

// ── Argument parsing ──────────────────────────────────────────────────────────

const args = process.argv.slice(2);

if (args.length < 2 || args[0] === '--help' || args[0] === '-h') {
  console.log(`
Knowledge Keeper — Search

Usage:
  node search.js <knowledge-dir> "<query>" [options]

Options:
  --tag <tagname>   Filter to files with this tag
  --type <type>     Filter by type (person, event, topic, responsibility, fact, decision, project, system, meeting-series, link, plan, module, snippet)
  --related         Also surface files that reference matched files in 'related:'
  --context <n>     Lines of context around matches (default: 3)
  --include-archive Include archived files in search
  --archive-only    Search only archived files
  --fast            Search index only (default when _meta.json exists)
  --full            Force full-file search even when index exists
  --json            Output JSON

Examples:
  node search.js ./knowledge "alice"
  node search.js ./knowledge "" --type person --tag backend
  node search.js ./knowledge "alice-chen" --related
  node search.js ./knowledge "" --tag backend --fast
`);
  process.exit(0);
}

const knowledgeDir = path.resolve(args[0]);
const query = args[1] || '';

let filterTag = null;
let filterType = null;
let includeRelated = false;
let contextLines = 3;
let jsonOutput = false;
let includeArchive = false;
let archiveOnly = false;
let forceFast = false;
let forceFull = false;

for (let i = 2; i < args.length; i++) {
  if (args[i] === '--tag') filterTag = args[++i];
  else if (args[i] === '--type') filterType = args[++i];
  else if (args[i] === '--related') includeRelated = true;
  else if (args[i] === '--context') contextLines = parseInt(args[++i], 10);
  else if (args[i] === '--json') jsonOutput = true;
  else if (args[i] === '--include-archive') includeArchive = true;
  else if (args[i] === '--archive-only') archiveOnly = true;
  else if (args[i] === '--fast') forceFast = true;
  else if (args[i] === '--full') forceFull = true;
}

function getContextLines(lines, matchIndex, n) {
  const start = Math.max(0, matchIndex - n);
  const end = Math.min(lines.length - 1, matchIndex + n);
  return lines.slice(start, end + 1).map((line, i) => ({
    lineNo: start + i + 1,
    text: line,
    isMatch: start + i === matchIndex,
  }));
}

// ── Main search ───────────────────────────────────────────────────────────────

if (!fs.existsSync(knowledgeDir)) {
  console.error(`Error: Knowledge directory not found: ${knowledgeDir}`);
  console.error(`Create it first, or check the path.`);
  process.exit(1);
}

// Determine which directories to exclude
let excludeDirs;
if (archiveOnly) {
  // Only search archive — collect from _archive, exclude _drops
  excludeDirs = ['_drops'];
} else if (includeArchive) {
  excludeDirs = ['_drops'];
} else {
  excludeDirs = ['_archive', '_drops'];
}

// Fast path: use _meta.json index for metadata-only queries
const metaPath = path.join(knowledgeDir, '_meta.json');
const tagsPath = path.join(knowledgeDir, '_tags.json');
const metaExists = fs.existsSync(metaPath);
const useFastPath = metaExists && !forceFull && (forceFast || !query);

// Fast path: metadata-only queries using _meta.json
if (useFastPath && metaExists) {
  const metaIndex = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  let metaResults = metaIndex;

  // Apply type filter
  if (filterType) {
    metaResults = metaResults.filter(e => e.type === filterType);
  }

  // Apply tag filter (use _tags.json if available for speed)
  if (filterTag) {
    if (fs.existsSync(tagsPath)) {
      const tagsIndex = JSON.parse(fs.readFileSync(tagsPath, 'utf8'));
      const tagFiles = new Set(tagsIndex[filterTag.toLowerCase()] || tagsIndex[filterTag] || []);
      metaResults = metaResults.filter(e => tagFiles.has(e.file));
    } else {
      metaResults = metaResults.filter(e =>
        Array.isArray(e.tags) && e.tags.map(t => t.toLowerCase()).includes(filterTag.toLowerCase())
      );
    }
  }

  // Apply text query against indexed metadata (name, tags, summary)
  if (query) {
    const lowerQuery = query.toLowerCase();
    metaResults = metaResults.filter(e =>
      (e.name && e.name.toLowerCase().includes(lowerQuery)) ||
      (e.summary && e.summary.toLowerCase().includes(lowerQuery)) ||
      (e.file && e.file.toLowerCase().includes(lowerQuery)) ||
      (Array.isArray(e.tags) && e.tags.some(t => t.toLowerCase().includes(lowerQuery))) ||
      (Array.isArray(e.related) && e.related.some(r => r.toLowerCase().includes(lowerQuery)))
    );
  }

  if (metaResults.length === 0) {
    if (jsonOutput) { console.log('[]'); } else { console.log(`No results found.`); }
    process.exit(0);
  }

  if (jsonOutput) {
    console.log(JSON.stringify(metaResults, null, 2));
    process.exit(0);
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log(`  Knowledge Search Results (index)`);
  if (query) console.log(`  Query: "${query}"`);
  if (filterTag) console.log(`  Tag: ${filterTag}`);
  if (filterType) console.log(`  Type: ${filterType}`);
  console.log(`  Found: ${metaResults.length} match(es)`);
  console.log(`${'='.repeat(60)}\n`);

  for (const r of metaResults) {
    const typeLabel = `[${r.type}]`.padEnd(18);
    console.log(`${typeLabel} ${r.name}`);
    console.log(`   File: ${r.file}`);
    if (r.tags && r.tags.length) console.log(`   Tags: ${r.tags.join(', ')}`);
    if (r['last-updated']) console.log(`   Last updated: ${r['last-updated']}`);
    if (r.summary) console.log(`   ${r.summary}`);
    console.log('');
  }
  process.exit(0);
}

const allFiles = collectMarkdownFiles(knowledgeDir, [], excludeDirs);

// If archive-only, filter to only files under _archive/
const searchFiles = archiveOnly
  ? collectMarkdownFiles(path.join(knowledgeDir, '_archive'), [], [])
  : allFiles;

if (allFiles.length === 0) {
  console.log('No markdown files found in knowledge directory.');
  process.exit(0);
}

const results = [];
const matchedFilenames = new Set();

for (const filePath of searchFiles) {
  const content = fs.readFileSync(filePath, 'utf8');
  const meta = parseFrontmatter(content) || {};
  const relPath = path.relative(process.cwd(), filePath);

  // Apply --type filter
  if (filterType && meta.type !== filterType) continue;

  // Apply --tag filter
  if (filterTag) {
    const tags = Array.isArray(meta.tags) ? meta.tags : (meta.tags ? [meta.tags] : []);
    if (!tags.map(t => t.toLowerCase()).includes(filterTag.toLowerCase())) continue;
  }

  // Text search
  const lines = content.split('\n');
  const fileMatches = [];

  if (query) {
    const lowerQuery = query.toLowerCase();
    lines.forEach((line, i) => {
      if (line.toLowerCase().includes(lowerQuery)) {
        fileMatches.push(getContextLines(lines, i, contextLines));
      }
    });
  }

  const hasTextMatch = query === '' || fileMatches.length > 0;
  if (!hasTextMatch) continue;

  const filename = path.basename(filePath, '.md');
  matchedFilenames.add(filename);

  results.push({
    file: relPath,
    filename,
    type: meta.type || 'unknown',
    name: meta.name || filename,
    tags: Array.isArray(meta.tags) ? meta.tags : (meta.tags ? [meta.tags] : []),
    related: Array.isArray(meta.related) ? meta.related : (meta.related ? [meta.related] : []),
    lastUpdated: meta['last-updated'] || null,
    matches: fileMatches,
    meta,
  });
}

// ── --related expansion ───────────────────────────────────────────────────────

const relatedResults = [];

if (includeRelated && matchedFilenames.size > 0) {
  for (const filePath of searchFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const meta = parseFrontmatter(content);
    const relPath = path.relative(process.cwd(), filePath);
    const filename = path.basename(filePath, '.md');

    // Skip files already in results
    if (results.find(r => r.file === relPath)) continue;

    const related = Array.isArray(meta.related) ? meta.related : (meta.related ? [meta.related] : []);
    const overlaps = related.filter(r => matchedFilenames.has(r));

    if (overlaps.length > 0) {
      relatedResults.push({
        file: relPath,
        filename,
        type: meta.type || 'unknown',
        name: meta.name || filename,
        tags: Array.isArray(meta.tags) ? meta.tags : (meta.tags ? [meta.tags] : []),
        relatedVia: overlaps,
        matches: [],
        meta,
      });
    }
  }
}

// ── Output ────────────────────────────────────────────────────────────────────

const allResults = [...results, ...relatedResults];

if (jsonOutput) {
  console.log(JSON.stringify(allResults, null, 2));
  process.exit(0);
}

if (allResults.length === 0) {
  console.log(`No results found.`);
  if (query) console.log(`Query: "${query}"`);
  if (filterTag) console.log(`Tag filter: ${filterTag}`);
  if (filterType) console.log(`Type filter: ${filterType}`);
  process.exit(0);
}

console.log(`\n${'='.repeat(60)}`);
console.log(`  Knowledge Search Results (full)`);
if (query) console.log(`  Query: "${query}"`);
if (filterTag) console.log(`  Tag: ${filterTag}`);
if (filterType) console.log(`  Type: ${filterType}`);
console.log(`  Found: ${results.length} direct match(es)${relatedResults.length > 0 ? `, ${relatedResults.length} related` : ''}`);
console.log(`${'='.repeat(60)}\n`);

for (const result of results) {
  const typeLabel = `[${result.type}]`.padEnd(18);
  console.log(`${typeLabel} ${result.name}`);
  console.log(`   File: ${result.file}`);
  if (result.tags.length) console.log(`   Tags: ${result.tags.join(', ')}`);
  if (result.lastUpdated) console.log(`   Last updated: ${result.lastUpdated}`);

  if (result.matches.length > 0) {
    console.log(`   Matches: ${result.matches.length}`);
    // Show first 3 match contexts
    for (const ctx of result.matches.slice(0, 3)) {
      console.log(`   ---`);
      for (const ctxLine of ctx) {
        const prefix = ctxLine.isMatch ? '>' : ' ';
        console.log(`   ${prefix} ${ctxLine.lineNo.toString().padStart(4)}: ${ctxLine.text}`);
      }
    }
    if (result.matches.length > 3) {
      console.log(`   ... and ${result.matches.length - 3} more match(es)`);
    }
  }
  console.log('');
}

if (relatedResults.length > 0) {
  console.log(`${'-'.repeat(60)}`);
  console.log(`  Related (mention matched entities):`);
  console.log(`${'-'.repeat(60)}\n`);

  for (const result of relatedResults) {
    const typeLabel = `[${result.type}]`.padEnd(18);
    console.log(`${typeLabel} ${result.name}`);
    console.log(`   File: ${result.file}`);
    console.log(`   Related via: ${result.relatedVia.join(', ')}`);
    console.log('');
  }
}
