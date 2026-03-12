# Knowledge Keeper: Scalability Improvements Plan

## Context

The knowledge-keeper skill needs to scale for high-throughput, multi-writer use. Multiple tools and humans write throughout the day, and the system must stay fast to query, safe from write collisions, and low-maintenance. This plan covers 8 improvements prioritized by impact and dependency order.

## Implementation Order

Improvements are grouped into tiers. Tier 1 is foundational — later tiers depend on it.

### Tier 1: Write Safety & Fast Lookups (do first)

These two changes remove the biggest bottlenecks: write collisions on `_automated_inbox.md` and O(n) full-text search on every query.

### Tier 2: Workflow Automation (do after Tier 1)

Daily briefing, auto-process, and working context make the system usable at speed without constant manual intervention.

### Tier 3: Maintenance & Hygiene (do anytime)

Archive, tags index, and link verification are independent of each other and can be done in any order.

### Cross-cutting: Sub-Agent Parallelization

Every workflow that touches multiple files should dispatch sub-agents for concurrent work. This is not a separate feature — it's a execution strategy baked into the workflows above.

---

## 0. Sub-Agent Parallelization (apply to all workflows)

**Problem:** Workflows like review, inbox processing, status check, and daily briefing read many files sequentially. This wastes time when the files are independent and could be read/analyzed in parallel.

**Solution:** Add explicit guidance in SKILL.md telling the system to use sub-agents (via the Agent tool) for any operation that touches 3+ independent files. Sub-agents run concurrently, each handling a slice of work, and their results are aggregated by the parent.

### Where sub-agents apply

| Workflow | What to parallelize |
|---|---|
| **Processing inbox** | Each inbox item is independent after the read step. Dispatch one sub-agent per item to search for duplicates, determine type, and draft the filed entry. Parent reviews and commits. |
| **Review (deep clean)** | Dispatch sub-agents per directory (people/, topics/, systems/, etc.). Each agent scans its directory for wrong types, duplicates, stale data, weak cross-refs. Parent aggregates findings. |
| **Status check** | Dispatch 3 sub-agents in parallel: (1) read both inboxes + count drops, (2) scan for pending items across person/meeting files, (3) run list-files.js for stats + health flags. Parent formats the report. |
| **Daily briefing** | Same parallel structure as status check, plus a sub-agent checking meeting-series files for today's date. |
| **Processing drops/automated inbox** | Each drop file or automated inbox entry is independent. Dispatch sub-agents to classify and draft entries. Parent presents summary for user approval. |
| **Link verification** | Each link file is independent. Dispatch sub-agents to check URLs concurrently (respect rate limits — cap at 5 concurrent). |
| **Building search index** | Sub-agents can each handle a directory, extracting frontmatter and summaries. Parent merges into `_meta.json` and `_tags.json`. |

### SKILL.md changes

Add a new section "Execution Strategy: Sub-Agent Parallelization" after Core Philosophy:

```markdown
## Execution Strategy: Sub-Agent Parallelization

Speed matters. When a workflow touches 3 or more independent files, use sub-agents
(via the Agent tool) to process them concurrently. This applies to:

- **Inbox processing:** One sub-agent per inbox item for duplicate search and classification.
- **Review/deep clean:** One sub-agent per directory to scan for issues.
- **Status check / daily briefing:** Parallel reads of inboxes, pending items, and stats.
- **Drop processing:** One sub-agent per drop file for classification.
- **Link verification:** Concurrent URL checks (cap at 5 parallel).

Each sub-agent should be given a focused, self-contained task with clear output format.
The parent agent aggregates results and handles user interaction. Sub-agents should NOT
ask the user questions — only the parent does that.

Do NOT use sub-agents for:
- Fast capture (single append, no parallelism needed)
- Reading a single file
- Operations with sequential dependencies (file A's result determines file B's action)
```

Also update each workflow section to include a note about when to parallelize:

**"Workflow: Processing the Inbox"** — add after step 1:
> If there are 3+ items, dispatch sub-agents to handle steps 2-4 in parallel (one per item). Each sub-agent searches for duplicates, determines type, and prepares the data file content. The parent reviews results, asks follow-up questions, and commits changes.

**"Workflow: Review (Deep Clean)"** — add at the top of "What to check":
> Dispatch one sub-agent per entity directory (people/, topics/, events/, etc.) to scan for issues. Each sub-agent checks its directory for all 8 categories (wrong type, duplicates, misplaced content, etc.) and returns a structured list of findings. The parent aggregates and presents to the user.

**"Workflow: Status Check"** — add at the top:
> Run these checks in parallel using sub-agents: (1) inbox + drops count, (2) pending items scan, (3) list-files stats. Aggregate results into the status report.

**"Workflow: Daily Briefing"** — add at the top:
> Gather all data in parallel using sub-agents: inbox status, today's meetings, pending items, stale alerts, recent activity. Aggregate into the briefing.

### Key rules for sub-agent use

These go in the SKILL.md section:

1. **Sub-agents are read-only analysts.** They read files, run searches, classify data, and return structured results. They do NOT write files, edit the inbox, or update the index. Only the parent writes.
2. **Sub-agents do not interact with the user.** If a sub-agent encounters ambiguity, it flags it in its output. The parent presents ambiguities to the user.
3. **Cap concurrency at 5.** More than 5 parallel sub-agents creates diminishing returns and context pressure. Batch if needed.
4. **Give each sub-agent a clear output format.** Example: "Return a JSON object with fields: `file`, `issues[]`, `suggestions[]`." This makes aggregation clean.
5. **Prefer sub-agents over sequential reads.** If you're about to read 4+ files in a loop, stop and dispatch sub-agents instead.

---

## 1. Drop Directory for External Writers

**Problem:** Multiple external tools appending to a single `_automated_inbox.md` creates write collisions — concurrent appends can corrupt the file or lose data.

**Solution:** Replace single-file automated inbox with a `_drops/` directory. Each external writer creates a new file per entry. Processing reads all files in the directory and deletes them as they're filed.

### File changes

**New directory:** `knowledge/_drops/`

**SKILL.md** — update directory structure (line ~27-53):
- Add `_drops/` to the tree:
  ```
  knowledge/
  ├── _inbox.md
  ├── _automated_inbox.md       # Keep as legacy / manual machine entries
  ├── _drops/                   # External writer drop directory
  │   ├── deploy-hook-2025-03-05T14-32.md
  │   └── sentry-alert-2025-03-05T15-01.md
  ```

**SKILL.md** — new section "Drop Directory (`_drops/`)":
- External tools create one file per entry in `_drops/`
- Filename format: `<source>-<ISO-timestamp>.md` (e.g. `deploy-hook-2025-03-05T14-32-00.md`)
- File content: same format as automated inbox entries (source, captured, raw)
- No locking needed — each file is written atomically by one process
- Processing: "process drops" or "process automated inbox" reads all `_drops/*.md`, presents summary, user decides per-item, filed items are deleted
- `_automated_inbox.md` still works for tools that can only append to a file — both are checked during processing

**SKILL.md** — update "Automated Inbox" section (~line 227):
- Add note: "For tools that can create files (preferred), use `_drops/` instead of appending to `_automated_inbox.md`. This avoids write collisions."
- Update processing workflow to scan `_drops/` directory first, then `_automated_inbox.md`

**SKILL.md** — update init workflow (~line 500):
- Add `knowledge/_drops/` to the directory creation list

**scripts/audit.js** — add `_drops/` awareness:
- Count files in `_drops/` and report in health check
- Flag any `.md` files in `_drops/` that are older than 7 days as "stale drops"

### Drop file format

```markdown
---
source: deploy-hook
captured: 2025-03-05T14:32:00Z
---

Deployment api-v2@3.1.0 completed successfully to production.
Commit: abc1234 "fix pagination on /users endpoint"
Duration: 2m34s
```

Uses YAML frontmatter (consistent with everything else) rather than the inline metadata format. This makes parsing uniform.

---

## 2. Search Index (`_meta.json`)

**Problem:** Every search runs `search.js` which reads every `.md` file, parses frontmatter, and scans content. At 50+ files this is fine. At 200+ files it gets slow. At 500+ files it's a bottleneck.

**Solution:** Maintain a `_meta.json` file that contains extracted frontmatter + first-line summary for every entity. Search hits the index first for metadata queries; only reads full files when content search is needed.

### File changes

**New file:** `knowledge/_meta.json`

**New script:** `scripts/build-index.js`
- Walks all `.md` files (excluding `_inbox.md`, `_automated_inbox.md`, `_index.md`, `_drops/`)
- Extracts: filename, relative path, all frontmatter fields, first non-heading content line (summary), line count
- Writes `_meta.json` as a flat array of objects
- Idempotent — always regenerates from scratch
- Usage: `node build-index.js <knowledge-dir>`

**Update script:** `scripts/search.js`
- Add `--fast` flag (default when `_meta.json` exists): search frontmatter fields + summary from index only
- Fall back to full-file search for content queries or when `--full` is passed
- If `_meta.json` is missing or stale (mtime older than newest .md file), warn and fall back to full search

**SKILL.md** — update "Workflow: Processing the Inbox" step 6:
- After creating/updating a data file and updating `_index.md`, also run `build-index.js` to refresh `_meta.json`
- Or: append the new entry to `_meta.json` inline (faster, but risks drift)

**SKILL.md** — update "Workflow: Querying Knowledge":
- Note that search uses the index by default for fast lookups
- `--full` flag for deep content search when index results aren't sufficient

**scripts/audit.js** — add `_meta.json` freshness check:
- Compare `_meta.json` mtime against newest `.md` file
- If stale, flag as "search index outdated — run build-index.js"

### `_meta.json` format

```json
[
  {
    "file": "people/alice-chen.md",
    "type": "person",
    "name": "Alice Chen",
    "tags": ["engineering", "backend", "team-lead"],
    "related": ["bob-martinez", "deployment-process"],
    "last-updated": "2025-03-01",
    "summary": "Senior backend engineer, team lead for Platform.",
    "lines": 42
  }
]
```

---

## 3. Daily Briefing Workflow

**Problem:** The user starts each day without context on what's pending, what's stale, and what needs attention.

**Solution:** A "daily briefing" workflow that runs on first interaction of the day (or on demand) and gives a quick summary of what matters today.

### File changes

**SKILL.md** — new section "Workflow: Daily Briefing":
- Triggered by: "daily briefing", "morning briefing", "what's on my plate", or auto-suggested on first interaction if `_meta.json` exists and `last-briefing` in `_meta.json` is not today
- Content:
  1. **Inbox status** — count of items in `_inbox.md` and `_drops/`
  2. **Today's meetings** — scan meeting-series files for `next:` date matching today
  3. **Pending items due** — items tagged with dates that are today or overdue
  4. **Stale alerts** — files not updated in 90+ days (top 3 only)
  5. **Recent activity** — files updated in the last 3 days
- Keep it to 10-15 lines max. No deep analysis.

**SKILL.md** — update description (line 3):
- Add trigger phrases: "daily briefing", "morning briefing", "what's on my plate"

**scripts/build-index.js** — add `last-briefing` field to `_meta.json` root:
- Track last briefing date so the system can suggest it once per day

---

## 4. Auto-Process for Clear Inbox Items

**Problem:** Many inbox items are unambiguous — a URL is obviously a link, a "remember that Alice knows X" is obviously a person update. Making the user confirm every single item is slow.

**Solution:** Add a `process inbox --auto` mode that files unambiguous items without confirmation and only pauses for ambiguous ones.

### File changes

**SKILL.md** — update "Workflow: Processing the Inbox":
- Add sub-section "Auto-processing mode"
- Triggered by: "process inbox --auto", "auto-process inbox", "quick process"
- Rules for auto-filing (no confirmation needed):
  - `intent: link` with a URL present -> create link file
  - `intent: pending-item` with a clear target -> append to target file
  - `intent: person` with `target:` pointing to existing file -> append to existing file
  - Entry has both `intent` and `target` set, and target file exists -> update target
- Rules for pausing (confirmation required):
  - `intent` is missing or ambiguous
  - `target: new` (creating a new file always needs confirmation)
  - Content is sparse (fewer than 2 lines of raw content)
  - Multiple possible matches found during duplicate search
- After auto-processing, report: "Auto-filed 4 items, 2 need your input." Then present the remaining items normally.

---

## 5. Working Context

**Problem:** When the user says "I'm working on project X today", subsequent captures should auto-tag with that project context. Currently every item requires manual tagging.

**Solution:** A lightweight "working context" that auto-tags captures with the current focus area.

### File changes

**New file:** `knowledge/_context.json` (transient, not committed)

**SKILL.md** — new section "Working Context":
- Set with: "I'm working on [project/topic/system]", "focus on [X]", "context: [X]"
- Stored in `knowledge/_context.json`:
  ```json
  {
    "focus": "projects/api-v2-migration",
    "set-at": "2025-03-05T09:00:00Z",
    "expires": "2025-03-05T23:59:59Z"
  }
  ```
- Expires at end of day (or after 8 hours, whichever is shorter)
- During fast capture, if working context is set:
  - Auto-add `related: [focus entity]` to the inbox entry
  - Mention in confirmation: "Got it, added to inbox (tagged with API v2 Migration context)."
- Clear with: "clear context", "stop focusing on [X]"
- Working context is informational — it adds tags, not constraints. The user can always override.

**SKILL.md** — update init workflow:
- Do NOT create `_context.json` during init — it's created on first use

**Add to `.gitignore` guidance:**
- `_context.json` should be in `.gitignore` since it's ephemeral per-session state

---

## 6. Archive Directory

**Problem:** Completed projects, superseded decisions, and old events clutter the active knowledge base. They slow searches and make the index noisy.

**Solution:** An `_archive/` directory that mirrors the main structure. Archived files are excluded from default searches but can be queried explicitly.

### File changes

**New directory:** `knowledge/_archive/` (mirrors main structure inside)

**SKILL.md** — update directory structure:
```
knowledge/
├── _archive/
│   ├── projects/
│   │   └── old-migration.md
│   ├── decisions/
│   │   └── 2024-01-15-old-decision.md
│   └── events/
│       └── 2023-q4-offsite.md
```

**SKILL.md** — new section "Archiving":
- Candidates for archiving:
  - Projects with `status: completed` or `status: cancelled` older than 30 days
  - Decisions with `status: superseded` older than 30 days
  - Events older than 6 months (unless actively referenced)
  - Links with `status: dead` or `status: deprecated`
- Archive command: "archive [filename]" or "archive completed projects"
- Moves file from `<type>/file.md` to `_archive/<type>/file.md`
- Updates `_index.md` to remove the entry
- Updates `_meta.json` to mark as archived
- Files keep all their content and frontmatter — archiving is just a move

**scripts/search.js** — update:
- Default search excludes `_archive/` directory
- `--include-archive` flag searches everything
- `--archive-only` flag searches only archived files

**scripts/list-files.js** — update:
- Default listing excludes `_archive/`
- `--include-archive` flag includes everything

**scripts/audit.js** — update:
- Suggest archiving for files matching the criteria above
- Count archived files in stats

**SKILL.md** — update review workflow:
- Add archiving candidates to the review checklist

---

## 7. Tags Index (`_tags.json`)

**Problem:** Finding all files with a specific tag requires full-text search across all frontmatter. Tags are useful for cross-cutting queries ("show me everything tagged `backend`") but there's no efficient way to look them up.

**Solution:** A generated `_tags.json` mapping tags to file lists. Rebuilt alongside `_meta.json`.

### File changes

**New file:** `knowledge/_tags.json`

**scripts/build-index.js** — extend:
- After building `_meta.json`, also generate `_tags.json`
- Format:
  ```json
  {
    "backend": ["people/alice-chen.md", "topics/deployment-process.md"],
    "engineering": ["people/alice-chen.md", "people/bob-martinez.md"],
    "vendor": ["facts/vendor-contract-details.md"]
  }
  ```
- Sorted by tag name, file lists sorted alphabetically

**scripts/search.js** — update `--tag` search:
- If `_tags.json` exists, use it for tag lookups instead of scanning all files
- Fall back to full scan if missing

**SKILL.md** — update querying section:
- Mention tags index for fast tag-based lookups
- Note that `build-index.js` regenerates both `_meta.json` and `_tags.json`

---

## 8. Link Verification

**Problem:** Links go stale — URLs change, services move, dashboards get decommissioned. The `link` type has a `last-verified` field but nothing checks it.

**Solution:** A link verification step that runs during review, checking URLs and updating status.

### File changes

**New script:** `scripts/verify-links.js`
- Reads all files in `links/` directory
- For each file with `url:` in frontmatter:
  - Sends a HEAD request (with timeout of 5s, following redirects up to 3)
  - If 2xx: mark `status: active`, update `last-verified` to today
  - If 3xx (permanent redirect): mark `status: moved`, note new URL in the file body
  - If 4xx/5xx or timeout: mark `status: dead`
  - If connection refused / DNS failure: mark `status: dead`
- Also scans non-link files for URLs in content (optional, with `--scan-all` flag)
- Outputs a report of status changes
- Usage: `node verify-links.js <knowledge-dir> [--scan-all] [--dry-run]`
- `--dry-run` reports what would change without modifying files

**SKILL.md** — update review workflow:
- Add link verification as step in the deep clean
- "Run verify-links.js during review to check for dead links"

**SKILL.md** — update description triggers:
- Add: "verify links", "check links", "find dead links"

**scripts/audit.js** — update:
- Flag link files where `last-verified` is older than 30 days
- Suggest running `verify-links.js`

---

## Verification Checklist

After implementing all 8 items (0-7):

- [ ] Sub-agent parallelization section in SKILL.md, workflow sections annotated with parallelization notes
- [ ] `_drops/` directory created during init, processed during "process automated inbox"
- [ ] `_meta.json` generated by `build-index.js`, used by search with `--fast`
- [ ] `_tags.json` generated alongside `_meta.json`
- [ ] Daily briefing surfaces inbox counts, today's meetings, pending items, stale alerts
- [ ] Auto-process files unambiguous items, pauses for ambiguous ones
- [ ] Working context auto-tags captures, expires after 8h or end of day
- [ ] `_archive/` excludes from default search, includes with flag
- [ ] `verify-links.js` checks URLs and updates status/last-verified
- [ ] All new trigger phrases added to SKILL.md description
- [ ] Init workflow creates `_drops/` directory
- [ ] Audit script checks `_meta.json` freshness, `_drops/` age, link verification dates, archive candidates
- [ ] Scripts handle `_archive/` exclusion consistently
- [ ] Review, status, briefing, and inbox processing workflows use sub-agents for 3+ file operations

## Files to create
- `scripts/build-index.js` (generates `_meta.json` and `_tags.json`)
- `scripts/verify-links.js` (checks link URLs)

## Files to modify
- `SKILL.md` (sub-agent strategy section, new workflow sections, updated existing workflows with parallelization notes, new triggers)
- `scripts/search.js` (index-first search, archive exclusion, tag index)
- `scripts/list-files.js` (archive exclusion)
- `scripts/audit.js` (drops age, meta freshness, archive candidates, link verification dates)
