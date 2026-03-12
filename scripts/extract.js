#!/usr/bin/env node
/**
 * knowledge-keeper: extract.js
 *
 * Scan a directory and extract potential knowledge items from its files.
 * Produces a structured report of people, decisions, topics, links, events,
 * systems, facts, and action items found in the source material.
 *
 * Usage:
 *   node extract.js <source-dir> [options]
 *
 * Options:
 *   --ext <extensions>    Comma-separated file extensions to scan (default: md,txt,rst,org,json,yaml,yml,toml)
 *   --max-depth <n>       Maximum directory depth to recurse (default: 10)
 *   --max-size <kb>       Skip files larger than this (default: 500)
 *   --focus <types>       Comma-separated types to prioritize (e.g. person,decision,topic)
 *   --exclude <dirs>      Comma-separated directory names to skip (default: node_modules,.git,__pycache__,dist,build)
 *   --json                Output as JSON instead of human-readable
 *   --verbose             Show per-file details
 *
 * Examples:
 *   node extract.js ./project-docs
 *   node extract.js ./meeting-notes --focus person,decision
 *   node extract.js ./wiki --ext md,txt --max-depth 3
 *   node extract.js ./docs --json
 */

const fs = require('fs');
const path = require('path');

// -- Argument parsing ----------------------------------------------------------

const args = process.argv.slice(2);

if (args.length < 1 || args[0] === '--help' || args[0] === '-h') {
  console.log(`
Knowledge Keeper -- Extract

Scan a directory and extract potential knowledge items.

Usage:
  node extract.js <source-dir> [options]

Options:
  --ext <extensions>    File extensions to scan (default: md,txt,rst,org,json,yaml,yml,toml)
  --max-depth <n>       Max directory depth (default: 10)
  --max-size <kb>       Skip files larger than N kb (default: 500)
  --focus <types>       Prioritize these types (e.g. person,decision,topic)
  --exclude <dirs>      Directories to skip (default: node_modules,.git,__pycache__,dist,build)
  --json                Output as JSON
  --verbose             Show per-file breakdown

Examples:
  node extract.js ./project-docs
  node extract.js ./meeting-notes --focus person,decision
  node extract.js ./wiki --ext md --json
`);
  process.exit(0);
}

const sourceDir = path.resolve(args[0]);
if (!fs.existsSync(sourceDir) || !fs.statSync(sourceDir).isDirectory()) {
  console.error(`Error: "${args[0]}" is not a valid directory.`);
  process.exit(1);
}

function getArg(flag, defaultVal) {
  const idx = args.indexOf(flag);
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : defaultVal;
}

const extensions = getArg('--ext', 'md,txt,rst,org,json,yaml,yml,toml').split(',').map(e => '.' + e.replace(/^\./, ''));
const maxDepth = parseInt(getArg('--max-depth', '10'), 10);
const maxSizeKb = parseInt(getArg('--max-size', '500'), 10);
const focusTypes = getArg('--focus', '').split(',').filter(Boolean);
const excludeDirs = new Set(getArg('--exclude', 'node_modules,.git,__pycache__,dist,build,.next,.venv,venv,vendor').split(','));
const jsonOutput = args.includes('--json');
const verbose = args.includes('--verbose');

// -- File collection -----------------------------------------------------------

function collectFiles(dir, depth = 0) {
  const files = [];
  if (depth > maxDepth) return files;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (excludeDirs.has(entry.name) || entry.name.startsWith('.')) continue;
      files.push(...collectFiles(full, depth + 1));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!extensions.includes(ext)) continue;
      try {
        const stat = fs.statSync(full);
        if (stat.size > maxSizeKb * 1024) continue;
        files.push({ path: full, size: stat.size, ext });
      } catch {
        // skip unreadable files
      }
    }
  }
  return files;
}

// -- Extraction patterns -------------------------------------------------------

// People: capitalized multi-word names on a single line, @handles, email-like patterns
// Requires at least one word to be 3+ chars to filter out noise like "A B"
const NAME_PATTERN = /\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){1,3})\b/g;
const HANDLE_PATTERN = /@([a-zA-Z][\w-]{1,30})\b/g;
const EMAIL_PATTERN = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;

// URLs
const URL_PATTERN = /https?:\/\/[^\s<>"')\]]+/g;

// Dates: YYYY-MM-DD, Month Day Year, etc.
const ISO_DATE_PATTERN = /\b(\d{4}-\d{2}-\d{2})\b/g;
const PROSE_DATE_PATTERN = /\b((?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\.?\s+\d{1,2}(?:(?:st|nd|rd|th))?(?:,?\s+\d{4})?)\b/g;

// Decision signals
const DECISION_PATTERNS = [
  /\b(?:we\s+)?decided\s+(?:to|that|on)\b/i,
  /\bdecision\s*:/i,
  /\b(?:the\s+)?decision\s+(?:was|is)\b/i,
  /\bchose\s+(?:to|over)\b/i,
  /\bagreed\s+(?:to|that|on)\b/i,
  /\bapproved\b/i,
  /\brejected\b.*\bin\s+favor\b/i,
  /\bgoing\s+(?:with|forward\s+with)\b/i,
  /\bADR[-\s]?\d+/i,
];

// Action items / TODOs
const ACTION_PATTERNS = [
  /^[-*]\s*\[\s*[x ]?\s*\]\s*(.+)/gm,
  /\bTODO\b[:\s]*(.+)/gm,
  /\bFIXME\b[:\s]*(.+)/gm,
  /\bACTION\b[:\s]*(.+)/gm,
  /\bfollow[- ]up\b[:\s]*(.+)/gim,
];

// System / infrastructure signals
const SYSTEM_PATTERNS = [
  /\b(?:API|api)\s+(?:endpoint|server|gateway|service)\b/i,
  /\b(?:database|DB|datastore|redis|postgres|mysql|mongo|dynamo)\b/i,
  /\b(?:kubernetes|k8s|docker|container|pod|deployment|helm)\b/i,
  /\b(?:AWS|GCP|Azure|cloud)\s+\w+/i,
  /\b(?:CI|CD|pipeline|Jenkins|GitHub\s+Actions|CircleCI|GitLab\s+CI)\b/i,
  /\b(?:Grafana|Prometheus|Datadog|Sentry|PagerDuty|Slack)\b/i,
];

// Topic signals (headings, bolded terms)
const HEADING_PATTERN = /^#{1,4}\s+(.+)/gm;
const BOLD_TERM_PATTERN = /\*\*([^*]+)\*\*/g;

// -- Extraction engine ---------------------------------------------------------

function extractFromContent(content, filePath) {
  const result = {
    file: path.relative(sourceDir, filePath),
    people: [],
    urls: [],
    dates: [],
    decisions: [],
    actionItems: [],
    systems: [],
    headings: [],
    topics: [],
  };

  // People -- extract from non-heading, non-code lines only
  const names = new Set();
  let match;
  const contentLines = content.split('\n');
  const proseLines = contentLines.filter(l => {
    const trimmed = l.trim();
    return trimmed && !trimmed.startsWith('#') && !trimmed.startsWith('```') &&
      !trimmed.startsWith('|') && !trimmed.startsWith('//') && !trimmed.startsWith('*');
  }).join('\n');
  while ((match = NAME_PATTERN.exec(proseLines)) !== null) {
    const name = match[1];
    // Skip names that span a newline (regex artifact)
    if (name.includes('\n')) continue;
    if (!isCommonPhrase(name) && name.split(/\s+/).length >= 2) {
      names.add(name);
    }
  }
  while ((match = HANDLE_PATTERN.exec(content)) !== null) {
    names.add('@' + match[1]);
  }
  while ((match = EMAIL_PATTERN.exec(content)) !== null) {
    names.add(match[0]);
  }
  result.people = [...names];

  // URLs
  const urls = new Set();
  while ((match = URL_PATTERN.exec(content)) !== null) {
    // Clean trailing punctuation
    let url = match[0].replace(/[.,;:!?)]+$/, '');
    urls.add(url);
  }
  result.urls = [...urls];

  // Dates
  const dates = new Set();
  while ((match = ISO_DATE_PATTERN.exec(content)) !== null) {
    dates.add(match[1]);
  }
  while ((match = PROSE_DATE_PATTERN.exec(content)) !== null) {
    dates.add(match[1]);
  }
  result.dates = [...dates].sort();

  // Decisions
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const pattern of DECISION_PATTERNS) {
      if (pattern.test(line)) {
        const context = lines.slice(Math.max(0, i - 1), Math.min(lines.length, i + 2))
          .map(l => l.trim()).filter(Boolean).join(' ');
        result.decisions.push(context.slice(0, 200));
        break;
      }
    }
  }

  // Action items
  for (const pattern of ACTION_PATTERNS) {
    pattern.lastIndex = 0;
    while ((match = pattern.exec(content)) !== null) {
      result.actionItems.push(match[1] ? match[1].trim().slice(0, 150) : match[0].trim().slice(0, 150));
    }
  }

  // Systems
  const systemHits = new Set();
  for (const pattern of SYSTEM_PATTERNS) {
    if (pattern.test(content)) {
      const m = content.match(pattern);
      if (m) systemHits.add(m[0]);
    }
  }
  result.systems = [...systemHits];

  // Headings (topic candidates)
  HEADING_PATTERN.lastIndex = 0;
  while ((match = HEADING_PATTERN.exec(content)) !== null) {
    result.headings.push(match[1].trim());
  }

  // Bold terms as potential topic keywords
  const boldTerms = new Set();
  BOLD_TERM_PATTERN.lastIndex = 0;
  while ((match = BOLD_TERM_PATTERN.exec(content)) !== null) {
    const term = match[1].trim();
    if (term.length > 2 && term.length < 60) {
      boldTerms.add(term);
    }
  }
  result.topics = [...boldTerms];

  return result;
}

// Common phrases that look like names but aren't
const COMMON_PHRASES = new Set([
  // Geography
  'New York', 'San Francisco', 'Los Angeles', 'United States', 'North America',
  'South America', 'East Coast', 'West Coast', 'Puerto Rico',
  // Tech jargon
  'Open Source', 'Machine Learning', 'Deep Learning', 'Natural Language',
  'Pull Request', 'Code Review', 'Data Model', 'Web App', 'Best Practice',
  'Getting Started', 'Table Contents', 'Key Value', 'High Level', 'Real Time',
  'Third Party', 'End User', 'Use Case', 'Action Item', 'Next Steps',
  'Known Issues', 'Release Notes', 'Change Log', 'Quick Start', 'Deep Dive',
  'Last Updated', 'Due Date', 'Status Update', 'Meeting Notes', 'Standing Agenda',
  'Knowledge Base', 'Knowledge Keeper', 'File System', 'Source Code',
  'Version Control', 'Error Handling', 'Unit Test', 'Full Name',
  'Primary Owner', 'Decision Name', 'Project Name', 'System Name',
  'Event Name', 'Topic Name', 'Plan Name', 'Link Name', 'Fact Name',
  'Meeting Name', 'Responsibility Area', 'Area Name',
  // Document structure
  'Table Contents', 'Executive Summary', 'Technical Overview',
  'Implementation Details', 'Design Document', 'Architecture Decision',
  // Misc
  'Important Note', 'Please Note', 'For Example', 'See Also',
  'Read Only', 'Write Only', 'Clean State', 'Dry Run',
  'Parent Agent', 'Skill Analyst', 'Knowledge Analyst',
  'Update Proposals', 'High Impact', 'Medium Impact', 'Low Impact',
  'Skill Capability Profile', 'Knowledge Base Usage Profile',
  'Responsibility Area Name',
]);

// Additional filter: reject names where all words are common English words
// that appear frequently in technical writing
const TECHNICAL_WORDS = new Set([
  'abstract', 'access', 'action', 'active', 'add', 'after', 'all', 'also',
  'any', 'archive', 'area', 'auto', 'base', 'batch', 'before', 'branch',
  'build', 'bulk', 'cache', 'change', 'check', 'clean', 'code', 'commit',
  'common', 'compare', 'config', 'context', 'control', 'copy', 'core',
  'create', 'current', 'custom', 'data', 'date', 'deep', 'default',
  'delete', 'deploy', 'detail', 'diff', 'direct', 'directory', 'display',
  'document', 'drop', 'edit', 'end', 'entry', 'error', 'event', 'exact',
  'execute', 'export', 'extend', 'extra', 'extract', 'fact', 'field',
  'file', 'filter', 'final', 'find', 'first', 'fix', 'format', 'from',
  'full', 'general', 'global', 'group', 'handle', 'head', 'help', 'high',
  'history', 'hook', 'import', 'include', 'index', 'info', 'init', 'input',
  'internal', 'item', 'keep', 'key', 'knowledge', 'last', 'level', 'line',
  'link', 'list', 'load', 'local', 'log', 'long', 'main', 'manual',
  'match', 'merge', 'meta', 'method', 'missing', 'mode', 'model', 'move',
  'name', 'new', 'next', 'node', 'normal', 'note', 'null', 'number',
  'object', 'old', 'only', 'open', 'option', 'order', 'other', 'output',
  'over', 'owner', 'page', 'parent', 'parse', 'partial', 'pass', 'path',
  'pattern', 'pending', 'plan', 'point', 'post', 'power', 'primary',
  'process', 'project', 'public', 'pull', 'push', 'query', 'queue',
  'quick', 'raw', 'read', 'real', 'recent', 'record', 'reference',
  'related', 'release', 'remote', 'remove', 'report', 'request', 'reset',
  'resolve', 'response', 'result', 'return', 'review', 'root', 'rule',
  'run', 'safe', 'save', 'scan', 'scope', 'search', 'section', 'seed',
  'select', 'self', 'series', 'server', 'service', 'session', 'set',
  'show', 'simple', 'single', 'size', 'skip', 'sort', 'source', 'split',
  'stale', 'standard', 'start', 'state', 'static', 'status', 'step',
  'stop', 'store', 'string', 'style', 'sub', 'summary', 'system', 'table',
  'tag', 'target', 'task', 'template', 'test', 'text', 'time', 'title',
  'tool', 'topic', 'total', 'track', 'tree', 'trigger', 'type', 'union',
  'unit', 'update', 'upper', 'url', 'use', 'user', 'util', 'valid',
  'value', 'version', 'view', 'walk', 'web', 'work', 'write',
]);

function isCommonPhrase(name) {
  if (COMMON_PHRASES.has(name)) return true;
  // Reject if every word (lowercased) is a common technical word
  const words = name.toLowerCase().split(/\s+/);
  if (words.every(w => TECHNICAL_WORDS.has(w))) return true;
  return false;
}

// -- Aggregation ---------------------------------------------------------------

function aggregate(fileResults) {
  const agg = {
    filesScanned: fileResults.length,
    people: {},       // name -> [files]
    urls: {},         // url -> [files]
    dates: {},        // date -> [files]
    decisions: [],    // { text, file }
    actionItems: [],  // { text, file }
    systems: {},      // system -> [files]
    topics: {},       // heading/term -> [files]
  };

  for (const r of fileResults) {
    for (const p of r.people) {
      (agg.people[p] = agg.people[p] || []).push(r.file);
    }
    for (const u of r.urls) {
      (agg.urls[u] = agg.urls[u] || []).push(r.file);
    }
    for (const d of r.dates) {
      (agg.dates[d] = agg.dates[d] || []).push(r.file);
    }
    for (const d of r.decisions) {
      agg.decisions.push({ text: d, file: r.file });
    }
    for (const a of r.actionItems) {
      agg.actionItems.push({ text: a, file: r.file });
    }
    for (const s of r.systems) {
      (agg.systems[s] = agg.systems[s] || []).push(r.file);
    }
    for (const h of r.headings) {
      (agg.topics[h] = agg.topics[h] || []).push(r.file);
    }
    for (const t of r.topics) {
      (agg.topics[t] = agg.topics[t] || []).push(r.file);
    }
  }

  return agg;
}

// -- Output formatting ---------------------------------------------------------

function sortByCount(obj) {
  return Object.entries(obj)
    .sort((a, b) => b[1].length - a[1].length);
}

function dedup(arr) {
  return [...new Set(arr)];
}

function printReport(agg, fileResults) {
  const hr = '='.repeat(70);
  const thinHr = '-'.repeat(70);

  console.log(hr);
  console.log('  Knowledge Extraction Report');
  console.log(`  Source: ${sourceDir}`);
  console.log(`  Files scanned: ${agg.filesScanned}`);
  if (focusTypes.length) console.log(`  Focus: ${focusTypes.join(', ')}`);
  console.log(hr);

  const sections = [
    { key: 'people', title: 'People', type: 'map' },
    { key: 'decisions', title: 'Decisions', type: 'list' },
    { key: 'urls', title: 'Links / URLs', type: 'map' },
    { key: 'systems', title: 'Systems / Infrastructure', type: 'map' },
    { key: 'topics', title: 'Topics / Concepts', type: 'map' },
    { key: 'actionItems', title: 'Action Items / TODOs', type: 'list' },
    { key: 'dates', title: 'Dates Referenced', type: 'map' },
  ];

  // If focus is set, reorder to put focused types first
  if (focusTypes.length) {
    const typeToKey = {
      person: 'people', decision: 'decisions', link: 'urls',
      system: 'systems', topic: 'topics', event: 'dates',
      fact: 'topics', project: 'topics',
    };
    const focused = new Set(focusTypes.map(t => typeToKey[t]).filter(Boolean));
    sections.sort((a, b) => {
      const aF = focused.has(a.key) ? 0 : 1;
      const bF = focused.has(b.key) ? 0 : 1;
      return aF - bF;
    });
  }

  for (const section of sections) {
    const data = agg[section.key];
    if (section.type === 'map') {
      const entries = sortByCount(data);
      if (entries.length === 0) continue;
      console.log(`\n${thinHr}`);
      console.log(`  ${section.title} (${entries.length})`);
      console.log(thinHr);
      const limit = 30;
      for (const [item, files] of entries.slice(0, limit)) {
        const fileList = dedup(files);
        if (fileList.length > 2) {
          console.log(`  ${item}`);
          console.log(`    found in ${fileList.length} files: ${fileList.slice(0, 3).join(', ')}${fileList.length > 3 ? '...' : ''}`);
        } else {
          console.log(`  ${item}`);
          console.log(`    found in: ${fileList.join(', ')}`);
        }
      }
      if (entries.length > limit) {
        console.log(`  ... and ${entries.length - limit} more`);
      }
    } else if (section.type === 'list') {
      if (data.length === 0) continue;
      console.log(`\n${thinHr}`);
      console.log(`  ${section.title} (${data.length})`);
      console.log(thinHr);
      const limit = 20;
      for (const item of data.slice(0, limit)) {
        console.log(`  - ${item.text}`);
        console.log(`    source: ${item.file}`);
      }
      if (data.length > limit) {
        console.log(`  ... and ${data.length - limit} more`);
      }
    }
  }

  // Verbose: per-file breakdown
  if (verbose) {
    console.log(`\n${hr}`);
    console.log('  Per-File Breakdown');
    console.log(hr);
    for (const r of fileResults) {
      const signals = r.people.length + r.urls.length + r.decisions.length +
        r.actionItems.length + r.systems.length + r.headings.length;
      if (signals === 0) continue;
      console.log(`\n  ${r.file}`);
      if (r.people.length) console.log(`    people: ${r.people.join(', ')}`);
      if (r.urls.length) console.log(`    urls: ${r.urls.length}`);
      if (r.decisions.length) console.log(`    decisions: ${r.decisions.length}`);
      if (r.actionItems.length) console.log(`    action items: ${r.actionItems.length}`);
      if (r.systems.length) console.log(`    systems: ${r.systems.join(', ')}`);
      if (r.headings.length) console.log(`    headings: ${r.headings.slice(0, 5).join(', ')}`);
    }
  }

  // Summary / suggestions
  console.log(`\n${hr}`);
  console.log('  Suggested Next Steps');
  console.log(hr);

  const suggestions = [];
  const peopleCount = Object.keys(agg.people).length;
  const urlCount = Object.keys(agg.urls).length;
  const decisionCount = agg.decisions.length;
  const systemCount = Object.keys(agg.systems).length;
  const actionCount = agg.actionItems.length;

  if (peopleCount > 0) suggestions.push(`  ${peopleCount} people detected -- review and file as person entries`);
  if (decisionCount > 0) suggestions.push(`  ${decisionCount} decisions detected -- review and file as decision entries`);
  if (urlCount > 0) suggestions.push(`  ${urlCount} URLs found -- review and file as link entries`);
  if (systemCount > 0) suggestions.push(`  ${systemCount} system references found -- review and file as system entries`);
  if (actionCount > 0) suggestions.push(`  ${actionCount} action items found -- review and add as pending items`);

  if (suggestions.length) {
    suggestions.forEach(s => console.log(s));
  } else {
    console.log('  No significant knowledge items detected.');
  }

  console.log('');
}

// -- Main ----------------------------------------------------------------------

const files = collectFiles(sourceDir);

if (files.length === 0) {
  console.error(`No matching files found in "${sourceDir}".`);
  console.error(`Extensions searched: ${extensions.join(', ')}`);
  process.exit(1);
}

const fileResults = [];
for (const file of files) {
  try {
    const content = fs.readFileSync(file.path, 'utf8');
    fileResults.push(extractFromContent(content, file.path));
  } catch {
    // skip unreadable files
  }
}

const agg = aggregate(fileResults);

if (jsonOutput) {
  console.log(JSON.stringify(agg, null, 2));
} else {
  printReport(agg, fileResults);
}
