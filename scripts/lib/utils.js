/**
 * knowledge-keeper: shared utilities
 *
 * Common functions used across search, list-files, audit, build-index,
 * and verify-links scripts.
 */

const fs = require('fs');
const path = require('path');

/**
 * Recursively collect all .md files under a directory.
 * @param {string} dir - Directory to scan
 * @param {string[]} files - Accumulator (internal)
 * @param {string[]} excludeDirs - Directory names to skip (default: ['_archive', '_drops'])
 * @returns {string[]} Array of absolute file paths
 */
function collectMarkdownFiles(dir, files = [], excludeDirs = ['_archive', '_drops']) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (excludeDirs.includes(entry.name)) continue;
      collectMarkdownFiles(full, files, excludeDirs);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      files.push(full);
    }
  }
  return files;
}

/**
 * Parse YAML frontmatter from markdown content.
 * Returns an object of key-value pairs, or null if no frontmatter found.
 * YAML arrays like [a, b, c] are parsed into JS arrays.
 */
function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const raw = match[1];
  const meta = {};
  for (const line of raw.split('\n')) {
    const kv = line.match(/^(\w[\w-]*):\s*(.*)$/);
    if (kv) {
      const key = kv[1];
      let val = kv[2].trim();
      if (val.startsWith('[') && val.endsWith(']')) {
        val = val.slice(1, -1).split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
      }
      meta[key] = val;
    }
  }
  return meta;
}

/**
 * Calculate the number of days between a date string and now.
 * Returns null if the date is invalid or missing.
 */
function daysSince(dateStr) {
  if (!dateStr) return null;
  const then = new Date(dateStr);
  if (isNaN(then)) return null;
  const now = new Date();
  return Math.floor((now - then) / (1000 * 60 * 60 * 24));
}

/**
 * Extract the first non-empty, non-frontmatter, non-heading line from content.
 * Used for one-line summaries in indexes and search results.
 */
function getOneLineSummary(content) {
  const lines = content.split('\n');
  let inFrontmatter = false;
  let fmCount = 0;
  for (const line of lines) {
    if (line.trim() === '---') { fmCount++; inFrontmatter = fmCount < 2; continue; }
    if (inFrontmatter) continue;
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    return trimmed.slice(0, 80);
  }
  return '';
}

module.exports = {
  collectMarkdownFiles,
  parseFrontmatter,
  daysSince,
  getOneLineSummary,
};
