#!/usr/bin/env node
/**
 * knowledge-keeper: verify-links.js
 *
 * Checks URLs in link files (and optionally all files) for liveness.
 * Updates status and last-verified fields in frontmatter.
 *
 * Usage:
 *   node verify-links.js <knowledge-dir> [options]
 *
 * Options:
 *   --dry-run     Report status without modifying files
 *   --scan-all    Also scan non-link files for URLs in content
 *   --json        Output JSON report
 *
 * Examples:
 *   node verify-links.js ./knowledge
 *   node verify-links.js ./knowledge --dry-run
 *   node verify-links.js ./knowledge --scan-all --dry-run
 */

const fs = require('fs');
const path = require('path');
const { collectMarkdownFiles, parseFrontmatter } = require('./lib/utils');

const args = process.argv.slice(2);

if (args.length < 1 || args[0] === '--help' || args[0] === '-h') {
  console.log(`
Knowledge Keeper — Verify Links

Usage:
  node verify-links.js <knowledge-dir> [options]

Options:
  --dry-run     Report without modifying files
  --scan-all    Also scan non-link files for URLs
  --json        Output JSON report

Examples:
  node verify-links.js ./knowledge
  node verify-links.js ./knowledge --dry-run
`);
  process.exit(0);
}

const knowledgeDir = path.resolve(args[0]);
let dryRun = false;
let scanAll = false;
let jsonOutput = false;

for (let i = 1; i < args.length; i++) {
  if (args[i] === '--dry-run') dryRun = true;
  else if (args[i] === '--scan-all') scanAll = true;
  else if (args[i] === '--json') jsonOutput = true;
}

if (!fs.existsSync(knowledgeDir)) {
  console.error(`Error: Knowledge directory not found: ${knowledgeDir}`);
  process.exit(1);
}

const today = new Date().toISOString().split('T')[0];

async function checkUrl(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': 'knowledge-keeper-link-checker/1.0' },
    });
    clearTimeout(timeout);

    if (response.ok) {
      return { status: 'active', code: response.status };
    } else if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      return { status: 'moved', code: response.status, newUrl: location };
    } else {
      return { status: 'dead', code: response.status };
    }
  } catch (err) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') {
      return { status: 'dead', code: 0, error: 'timeout' };
    }
    return { status: 'dead', code: 0, error: err.message };
  }
}

function updateFrontmatterField(content, field, value) {
  const fmMatch = content.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
  if (!fmMatch) return content;

  const prefix = fmMatch[1];
  let body = fmMatch[2];
  const suffix = fmMatch[3];
  const rest = content.slice(fmMatch[0].length);

  const fieldRegex = new RegExp(`^(${field}:)\\s*.*$`, 'm');
  if (fieldRegex.test(body)) {
    body = body.replace(fieldRegex, `$1 ${value}`);
  } else {
    body += `\n${field}: ${value}`;
  }

  return prefix + body + suffix + rest;
}

async function main() {
  const results = [];

  // Check link files (files in links/ directory with url in frontmatter)
  const linksDir = path.join(knowledgeDir, 'links');
  if (fs.existsSync(linksDir)) {
    const linkFiles = collectMarkdownFiles(linksDir, [], []);

    for (const filePath of linkFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      const meta = parseFrontmatter(content);
      if (!meta || !meta.url) continue;

      const url = meta.url.replace(/^["']|["']$/g, '');
      const relPath = path.relative(knowledgeDir, filePath);
      const oldStatus = meta.status || 'unknown';

      const check = await checkUrl(url);
      const changed = check.status !== oldStatus;

      results.push({
        file: relPath,
        url,
        oldStatus,
        newStatus: check.status,
        code: check.code,
        changed,
        newUrl: check.newUrl || null,
        error: check.error || null,
      });

      if (!dryRun && (changed || meta['last-verified'] !== today)) {
        let updated = content;
        updated = updateFrontmatterField(updated, 'status', check.status);
        updated = updateFrontmatterField(updated, 'last-verified', today);
        fs.writeFileSync(filePath, updated, 'utf8');
      }
    }
  }

  // Optionally scan all files for URLs in content
  if (scanAll) {
    const allFiles = collectMarkdownFiles(knowledgeDir, [], ['_archive', '_drops']);
    const urlRegex = /https?:\/\/[^\s)>\]"']+/g;

    for (const filePath of allFiles) {
      const relPath = path.relative(knowledgeDir, filePath);
      // Skip link files already checked
      if (relPath.startsWith('links/')) continue;

      const content = fs.readFileSync(filePath, 'utf8');
      const urls = content.match(urlRegex);
      if (!urls) continue;

      const unique = [...new Set(urls)];
      for (const url of unique) {
        const check = await checkUrl(url);
        if (check.status !== 'active') {
          results.push({
            file: relPath,
            url,
            oldStatus: 'inline',
            newStatus: check.status,
            code: check.code,
            changed: true,
            error: check.error || null,
          });
        }
      }
    }
  }

  if (jsonOutput) {
    console.log(JSON.stringify(results, null, 2));
    return;
  }

  const changedResults = results.filter(r => r.changed);
  const activeCount = results.filter(r => r.newStatus === 'active').length;
  const deadCount = results.filter(r => r.newStatus === 'dead').length;
  const movedCount = results.filter(r => r.newStatus === 'moved').length;

  console.log(`\nLink Verification Report`);
  console.log(`${'-'.repeat(60)}`);
  console.log(`  Checked: ${results.length} URLs`);
  console.log(`  Active: ${activeCount}  |  Dead: ${deadCount}  |  Moved: ${movedCount}`);
  if (dryRun) console.log(`  Mode: dry-run (no files modified)`);
  console.log(`${'-'.repeat(60)}`);

  if (changedResults.length === 0) {
    console.log(`\n  No status changes detected.\n`);
    return;
  }

  console.log(`\n  Status changes:`);
  for (const r of changedResults) {
    const arrow = `${r.oldStatus} -> ${r.newStatus}`;
    console.log(`    ${r.file}`);
    console.log(`      ${r.url}`);
    console.log(`      ${arrow}${r.code ? ` (HTTP ${r.code})` : ''}${r.error ? ` [${r.error}]` : ''}`);
    if (r.newUrl) console.log(`      Redirected to: ${r.newUrl}`);
  }
  console.log('');
}

main().catch(err => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
