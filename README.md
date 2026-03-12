# knowledge-keeper

A Claude Code skill for building and querying persistent, file-system-based knowledge bases. Everything is stored as human-readable Markdown files with YAML frontmatter, organized by entity type, and searchable via included scripts.

## What it does

Knowledge Keeper gives Claude Code a structured memory system that persists across conversations. It captures information into an inbox, processes it into typed entity files, and provides search, audit, and maintenance tools to keep the knowledge base healthy over time.

## Key features

- **13 entity types** -- people, events, topics, responsibilities, facts, decisions, projects, systems, meeting series, links, deferred execution plans, modules (libraries/packages/SDKs), and snippets (reusable code fragments)
- **Inbox-first capture** -- new knowledge goes to `_inbox.md` immediately, no searching or template-fitting required. Filing happens in a separate processing step.
- **Drop directory** -- `_drops/` accepts one-file-per-entry inputs from external tools (CI hooks, alerting systems, etc.) with no write collisions
- **Automated inbox** -- `_automated_inbox.md` provides an append-only channel for machine-generated entries
- **Search and audit scripts** -- Node.js scripts for full-text search, tag-based lookup, related-entity traversal, health audits, and link verification
- **Git audit trail** -- optional git sub-repo inside `knowledge/` for commit-per-write history and time-travel queries
- **Archive system** -- completed projects, old events, and superseded decisions move to `_archive/` and stay queryable with `--include-archive`
- **Tracked events** -- deadlines, launches, and milestones displayed with days-until/days-since counters in status checks and daily briefings
- **Working context** -- set a focus area to auto-tag captures with project/topic context
- **Sub-agent parallelization** -- inbox processing, audits, and status checks dispatch concurrent sub-agents for speed
- **Self meta-update** -- a reflective workflow that examines how the knowledge base is used and proposes improvements to the skill itself

## Knowledge base structure

The skill creates and manages a `knowledge/` directory in the user's working directory:

```
knowledge/
├── _inbox.md                # Fast-capture inbox
├── _automated_inbox.md      # Machine-written entries awaiting review
├── _drops/                  # External writer drop directory
├── _archive/                # Archived files (mirrors main structure)
├── _index.md                # Master index
├── _tracked.md              # Tracked events (deadlines, milestones)
├── _meta.json               # Search index (generated)
├── _tags.json               # Tag index (generated)
├── people/
├── events/
├── topics/
├── responsibilities/
├── facts/
├── decisions/
├── projects/
├── systems/
├── meetings/
├── links/
├── plans/
├── modules/
└── snippets/
```

Each entity file uses YAML frontmatter for structured metadata and Markdown for human-readable content.

## Installation

Copy (or symlink) this directory into your Claude Code skills directory:

```bash
cp -r knowledge-keeper ~/.claude/skills/knowledge-keeper
```

Or clone it directly:

```bash
git clone <repo-url> ~/.claude/skills/knowledge-keeper
```

The skill activates automatically when Claude Code detects trigger phrases like "remember that", "add to my knowledge base", "process inbox", "knowledge status", "daily briefing", and others listed in `SKILL.md`.

## Scripts

All scripts live in `scripts/` and operate on a `knowledge/` directory passed as their first argument.

| Script | Purpose |
|---|---|
| `search.js` | Full-text and tag-based search with `--related`, `--include-archive`, and `--archive-only` flags |
| `audit.js` | Health checks: missing frontmatter, orphaned links, large files, stale entries, archive candidates, unverified links |
| `list-files.js` | List all knowledge files with type breakdown and optional `--include-archive` |
| `build-index.js` | Regenerate `_meta.json` and `_tags.json` search indexes |
| `verify-links.js` | Check URLs stored in link entities for liveness (`--dry-run` available) |
| `extract.js` | Scan an external directory for people, decisions, URLs, systems, topics, and action items. Use `--focus` to filter and `--json` for machine-readable output |

Example usage:

```bash
node scripts/search.js ./knowledge "deployment process"
node scripts/audit.js ./knowledge
node scripts/list-files.js ./knowledge
node scripts/build-index.js ./knowledge
node scripts/verify-links.js ./knowledge --dry-run
node scripts/extract.js /path/to/source-dir --json
```

## Reference files

- `references/templates.md` -- frontmatter and content templates for all 13 entity types
- `references/types.ts` -- TypeScript interfaces for frontmatter validation
- `references/inboxes.md` -- detailed inbox, drops, and automated inbox documentation
- `references/maintenance.md` -- review, archive, and link verification workflows
- `references/self-meta-update.md` -- self-reflective skill improvement workflow
- `references/git-workflows.md` -- git patterns for the knowledge sub-repo
