---
name: knowledge-keeper
description: Track and manage persistent knowledge across sessions using a structured file system. Use this skill whenever the user wants to record, look up, or manage any kind of knowledge — people, events, facts, topics, responsibilities, decisions, projects, systems, meeting series, links, plans (deferred execution plans for future sessions), modules (libraries, packages, frameworks, SDKs), or snippets (reusable code fragments, command recipes, config patterns). Trigger on phrases like "remember that", "keep track of", "note that", "who is responsible for", "what do we know about", "log this", "add to my knowledge base", "look up", "track this person", "record this decision", "save this link", "bookmark this", "process inbox", "process drops", "knowledge status", "daily briefing", "morning briefing", "init knowledge base", "save this plan", "defer this", "execute plan", "pick up plan", "self-meta-update", "track event", "tracked events", "what's coming up", "upcoming events", "days until", "days since", "extract knowledge from", "scan this directory", "import knowledge from", "track this module", "save this snippet", or any request to record or retrieve structured information.
---

# Knowledge Keeper

A skill for building and querying a persistent, file-system-based knowledge base. Everything is stored as human-readable Markdown files in a `knowledge/` directory, organized by entity type, searchable by script, and maintainable across many conversations.

**"kb" is shorthand for "knowledge base".** Any user reference to "the kb" means the `knowledge/` directory managed by this skill. Examples: "search the kb for X" = run search.js, "commit the kb" = commit changes in the knowledge sub-repo, "add this to the kb" = capture to inbox, "init the kb" = initialize the knowledge base.

## Core Philosophy

- **Capture fast, file later.** New knowledge goes to `_inbox.md` first. No searching, no template-fitting, no index updates. Just get it written down. Filing into structured data files happens in a separate processing step.
- **One file per entity.** A person gets one file. A topic gets one file. Events on a specific date can share a file or be split — use your judgment based on volume.
- **Markdown + YAML frontmatter.** Every file has structured metadata at the top and human-readable content below. This makes files simultaneously machine-parseable and pleasant to read.
- **The `knowledge/` directory is sacred.** All files go there — never scatter notes into ad-hoc locations. The skill always writes relative to the user's current working directory.
- **Search before creating.** When processing the inbox, always run a search before creating a new entry to avoid duplicates.
- **Audit regularly.** Files over 500 lines are candidates for splitting. Run the audit script when things feel unwieldy.

## Execution Strategy: Sub-Agent Parallelization

When a workflow touches 3 or more independent files, use sub-agents (via the Agent tool) to process them concurrently:

- **Inbox processing:** One sub-agent per inbox item for duplicate search and classification.
- **Review/deep clean:** One sub-agent per directory to scan for issues.
- **Status check / daily briefing:** Parallel reads of inboxes, pending items, and stats.
- **Drop processing:** One sub-agent per drop file for classification.
- **Link verification:** Concurrent URL checks (cap at 5 parallel).

Each sub-agent gets a focused, self-contained task with clear output format. The parent agent aggregates results and handles user interaction. Sub-agents do NOT ask the user questions — only the parent does that.

Do NOT use sub-agents for:
- Fast capture (single append, no parallelism needed)
- Reading a single file
- Operations with sequential dependencies

---

## Directory Structure

All files live under `./knowledge/` (relative to the user's working directory):

```
knowledge/
├── _inbox.md                          # Fast-capture inbox
├── _automated_inbox.md                # Machine-written entries awaiting review
├── _drops/                            # External writer drop directory
│   ├── deploy-hook-2025-03-05T14-32.md
│   └── sentry-alert-2025-03-05T15-01.md
├── _archive/                          # Archived files (mirrors main structure)
│   ├── projects/
│   ├── decisions/
│   └── events/
├── _index.md                          # Master index
├── _tracked.md                        # Tracked events (dates the user cares about)
├── _meta.json                         # Search index (generated)
├── _tags.json                         # Tag index (generated)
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

**Naming rules:**
- Use lowercase, hyphen-separated names: `alice-chen.md`, `q1-planning.md`
- Events always start with ISO date: `YYYY-MM-DD-description.md`
- No spaces, no special characters except hyphens
- Be descriptive enough that filenames are self-explanatory

---

## File Format

Every file MUST begin with YAML frontmatter. Use the appropriate template from [references/templates.md](references/templates.md).

### Minimal example (person):
```markdown
---
type: person
name: Alice Chen
tags: [engineering, backend, team-lead]
related: [bob-martinez, deployment-process]
last-updated: 2025-03-01
---

# Alice Chen

## At a Glance
Senior backend engineer, team lead for Platform.

## Responsibilities
- Owns the deployment pipeline
- On-call rotation lead
```

---

## Workflow: Recording New Knowledge (Fast Capture)

**Default mode: write to the inbox.** Do NOT search, do NOT create data files, do NOT update the index. Just append to `_inbox.md` and move on.

### Step 1: Capture to inbox

Append a new entry to `knowledge/_inbox.md`. Each entry is a fenced block:

```markdown
## <brief title>
- **captured:** YYYY-MM-DD
- **intent:** <best-guess type: person | event | topic | responsibility | fact | decision | project | system | meeting-series | link | plan | module | snippet>
- **target:** <existing filename if updating, or "new" if creating>

<raw content>
```

**What to do during capture:**
- Ask clarifying questions if the user's input is genuinely ambiguous. Keep questions short.
- Tag the `intent` with your best guess at entity type.
- If the user mentions a name/entity that likely already exists, note it in `target`. Do NOT read the file to confirm.
- If the user gives you a URL, capture it with `intent: link`.
- If the user says "ask X about Y in the next meeting", capture with `intent: pending-item`.
- If working context is set (see below), auto-add `related: [focus entity]` to the entry.
- Include all raw details. More is better at capture time.

**What NOT to do during capture:**
- Do NOT run search scripts
- Do NOT read existing data files (unless also answering a query)
- Do NOT create or edit files in entity directories
- Do NOT update `_index.md`

### Step 2: Confirm

After appending, confirm briefly: "Got it, added to inbox." If you tagged it as a pending-item, say who/what meeting it's queued for.

If `_inbox.md` has more than ~10 unprocessed items, mention it: "You have N items in the inbox — want me to process them?"

---

## Workflow: Processing the Inbox

Triggered by "process inbox", "file my notes", "process knowledge", "clean up inbox", or similar.

### Step 1: Read the inbox
Read `knowledge/_inbox.md` in full. Count the items.

> **Parallelization:** If there are 3+ items, dispatch sub-agents to handle steps 2-4 in parallel (one per item). Each sub-agent searches for duplicates, determines type, and prepares the data file content. The parent reviews results, asks follow-up questions, and commits changes.

### Step 2: Process each item

For each inbox entry:

1. **Determine entity type.** Use the `intent` tag as a starting point, but verify:

   | What you're recording | Directory | Template |
   |---|---|---|
   | A person | `people/` | person |
   | Something that happened on a date | `events/` | event |
   | A body of knowledge / how-to | `topics/` | topic |
   | Who owns what | `responsibilities/` | responsibility |
   | A standalone fact / reference | `facts/` | fact |
   | A choice between alternatives | `decisions/` | decision |
   | Ongoing work with a team and timeline | `projects/` | project |
   | A service, tool, or infrastructure | `systems/` | system |
   | A recurring meeting | `meetings/` | meeting-series |
   | A web resource, URL, or bookmark | `links/` | link |
   | A deferred execution plan | `plans/` | plan |
   | A library, package, framework, or SDK | `modules/` | module |
   | A reusable code fragment or command recipe | `snippets/` | snippet |
   | A pending item for a person/meeting | append to existing file | n/a |

2. **Search for duplicates:**
   ```bash
   node /path/to/skill/scripts/search.js ./knowledge "search terms"
   ```

3. **Ask follow-up questions** if the captured data is missing required fields. Group questions.

4. **Create or update the data file.** Read the template from [references/templates.md](references/templates.md), apply it, fill in all fields. Update `last-updated`. Add `related:` cross-references.

5. **Remove the item from `_inbox.md`.** Only after the data file is confirmed written.

6. **Update `_index.md`** if a new file was created. Run `build-index.js` to refresh `_meta.json` and `_tags.json`.

### Auto-processing mode

Triggered by "auto-process inbox", "quick process", or "process inbox --auto". Files unambiguous items without confirmation and pauses only for ambiguous ones. See [references/inboxes.md](references/inboxes.md) for detailed rules.

### Step 3: Confirm completion
Report what was processed: "Processed 5 inbox items: created 2 new files (person, link), updated 3 existing files. Inbox is empty."

---

## Inboxes, Drops & Automated Inbox

Three input channels exist for knowledge capture:

- **`_inbox.md`** — Manual captures. Process with "process inbox".
- **`_drops/`** — One file per entry from external tools. No write collisions. Process with "process drops" or "process automated inbox".
- **`_automated_inbox.md`** — Append-only fallback for tools that can't create files. Never auto-processed, never nudged.

For detailed format, processing workflows, and auto-processing rules, see [references/inboxes.md](references/inboxes.md).

---

## Workflow: Status Check

Triggered by "status", "knowledge status", "how's my knowledge base", or similar.

> **Parallelization:** Run these checks in parallel using sub-agents: (1) inbox + drops count, (2) pending items scan, (3) list-files stats. Aggregate results into the status report.

Read both inbox files, scan `_drops/`, and the index, then report:

1. **Inbox:** N items awaiting processing. If empty, say so.
2. **Drops:** N files in `_drops/` awaiting review.
3. **Automated Inbox:** N items awaiting review (list sources). If empty, say so.
4. **Knowledge Base:** total files, breakdown by type (from `list-files.js`), health flags.
5. **Pending Items:** scan person and meeting-series files for unchecked `- [ ]` items. Report count and who/what they're queued for.
6. **Tracked Events:** if `_tracked.md` exists, parse and display upcoming/past events with days-until/days-since. Move any past-due upcoming events to the Past section.

Keep the output concise:

```
Knowledge Base Status:
- Inbox: 3 items (Alice K8s knowledge, Grafana link, Q2 headcount question)
- Drops: 2 files (deploy-hook, sentry-alert)
- Automated inbox: empty
- Files: 24 total (8 people, 4 topics, 3 events, 3 links, 2 decisions, 2 systems, 1 project, 1 meeting)
- Pending items: 5 across 3 people and 1 meeting
- Health: 1 file over 500 lines, 2 stale (90+ days)
- Tracked events:
    [in 10d] Mar 15 -- Product launch
    [in 3d]  Mar 08 -- Design review deadline
    [2d ago] Mar 03 -- Last deploy to prod
```

---

## Workflow: Daily Briefing

Triggered by "daily briefing", "morning briefing", "what's on my plate", or similar.

> **Parallelization:** Gather all data in parallel using sub-agents: inbox status, today's meetings, pending items, stale alerts, recent activity. Aggregate into the briefing.

A concise summary of what matters today (10-15 lines max):

1. **Inbox status** -- count of items in `_inbox.md` and `_drops/`
2. **Tracked events** -- upcoming events within 14 days, any past events within 7 days
3. **Today's meetings** -- scan meeting-series files for `next:` date matching today
4. **Pending items due** -- items tagged with dates that are today or overdue
5. **Stale alerts** -- files not updated in 90+ days (top 3 only)
6. **Recent activity** -- files updated in the last 3 days

---

## Workflow: Querying Knowledge

### Finding a person or topic
```bash
node /path/to/skill/scripts/search.js ./knowledge "query terms"
```
Returns file paths + context. Read matching files in full for comprehensive answers. Search uses `_meta.json` by default for fast lookups when available; use `--full` for deep content search.

### Finding by tag
```bash
node /path/to/skill/scripts/search.js ./knowledge "" --tag backend
```
Uses `_tags.json` for fast tag-based lookups when available.

### Finding everything about an entity
```bash
node /path/to/skill/scripts/search.js ./knowledge "alice-chen" --related
```
The `--related` flag also returns files that reference this entity in `related:` frontmatter.

### Searching the archive
```bash
node /path/to/skill/scripts/search.js ./knowledge "query" --include-archive
node /path/to/skill/scripts/search.js ./knowledge "query" --archive-only
```

### Listing all entries
```bash
node /path/to/skill/scripts/list-files.js ./knowledge
node /path/to/skill/scripts/list-files.js ./knowledge --include-archive
```

### Full audit
```bash
node /path/to/skill/scripts/audit.js ./knowledge
```
Checks for: missing frontmatter, orphaned related-links, large files, stale entries, missing index entries, stale drops, archive candidates, unverified links, and outdated search index.

### Building the search index
```bash
node /path/to/skill/scripts/build-index.js ./knowledge
```
Generates `_meta.json` and `_tags.json`. Run after creating/updating files.

### Verifying links
```bash
node /path/to/skill/scripts/verify-links.js ./knowledge --dry-run
```

### Extracting knowledge from a directory
```bash
node /path/to/skill/scripts/extract.js /path/to/source-dir
node /path/to/skill/scripts/extract.js /path/to/source-dir --focus person,decision
node /path/to/skill/scripts/extract.js /path/to/source-dir --json
```
Scans files for people, decisions, URLs, systems, topics, action items, and dates. Use `--focus` to prioritize certain types. Use `--json` for machine-readable output. See "Workflow: Extracting Knowledge from a Directory" below.

---

## The `_index.md` File

The index is the front door to the knowledge base. Maintain it after every meaningful change.

```markdown
---
type: index
last-updated: 2025-03-01
---

# Knowledge Base Index

## People
- [Alice Chen](people/alice-chen.md) -- Backend engineer, Platform team lead

## Events
- [2024-03-15 Q1 Offsite](events/2024-03-15-q1-offsite.md) -- Team planning session

## Topics
- [Deployment Process](topics/deployment-process.md) -- How we ship code
```

_(One section per entity type. Use `--fix-index` on the audit script to regenerate.)_

---

## Working Context

Set a focus area to auto-tag captures with project/topic context.

- **Set:** "I'm working on [project/topic/system]", "focus on [X]", "context: [X]"
- **Clear:** "clear context", "stop focusing on [X]"
- **Stored in:** `knowledge/_context.json` (ephemeral, not committed)

```json
{
  "focus": "projects/api-v2-migration",
  "set-at": "2025-03-05T09:00:00Z",
  "expires": "2025-03-05T23:59:59Z"
}
```

Expires at end of day or after 8 hours. During fast capture, if context is set:
- Auto-add `related: [focus entity]` to the inbox entry
- Mention in confirmation: "Got it, added to inbox (tagged with API v2 Migration context)."

Working context is informational — it adds tags, not constraints. The user can always override.

---

## Pending Items & Proactive Recommendations

Person files and meeting-series files both have a `## Pending Items` section.

**When recording knowledge, proactively suggest adding pending items:**
- If the user mentions needing to ask someone about something
- If a decision needs input from someone not present
- If an action item comes up during a conversation

**When querying about a person or meeting, surface their pending items.**

When a pending item is addressed, check it off (`- [x]`) and add the date. Clean up completed items older than 30 days.

---

## Tracked Events

Important dates the user wants to keep visible -- deadlines, launches, milestones, anniversaries, incidents. Both future and past. Stored in `knowledge/_tracked.md`.

### File format

```markdown
# Tracked Events

## Upcoming
- YYYY-MM-DD | Label | optional notes
- YYYY-MM-DD | Label | optional notes

## Past
- YYYY-MM-DD | Label | optional notes
```

Each line is `- YYYY-MM-DD | label | notes`. The date is always first. Sections split future from past for readability, but the code determines direction from the date itself.

### Managing tracked events

- **Add:** "track March 15 product launch", "track that the last outage was Feb 1"
- **Remove:** "stop tracking product launch", "remove outage from tracked events"
- **List:** "show tracked events", "what's coming up"

When adding, parse the date and label, append to the appropriate section. If the user gives a past date, put it in `## Past`. Future dates go in `## Upcoming`. When an upcoming event's date passes, move it to `## Past` during the next status check or processing run.

### When to display tracked events

**Always show tracked events in these contexts:**

1. **Status check** -- after the standard status output, append a tracked events summary.
2. **After a knowledge commit** -- if `_tracked.md` exists and has entries, append a brief summary after the commit confirmation.
3. **Daily briefing** -- include tracked events between inbox status and pending items.

### Display format

Show each tracked event with its distance from today:

```
Tracked Events:
  [in 10d] Mar 15 -- Product launch
  [in 3d]  Mar 08 -- Design review deadline
  [2d ago] Mar 03 -- Last deploy to prod
  [33d ago] Jan 31 -- Major outage
```

Sort upcoming events nearest-first, past events most-recent-first. If there are more than 8 entries, show the 4 nearest upcoming and 4 most recent past.

---

## File Size Management

When `list-files.js` shows a file over 500 lines:

| Original file | Split into |
|---|---|
| `people/alice-chen.md` (huge) | Keep summary, move verbose sections to `people/alice-chen/` directory |
| `topics/deployment.md` (huge) | Split into `deployment-overview.md` + `deployment-kubernetes.md` + etc. |
| `modules/react.md` (huge) | Split into `modules/react/` directory with `overview.md`, `hooks.md`, `patterns.md`, etc. |
| `snippets/docker-recipes.md` (huge) | Split into individual snippet files: `docker-build.md`, `docker-compose-dev.md`, etc. |
| `events/2024-q1-offsite.md` (huge) | Extract action items to `responsibilities/`, keep event as summary |

Always add a `see-also` note in the original file pointing to new files.

---

## Archiving

The `_archive/` directory mirrors the main structure. Archived files are excluded from default searches but queryable with `--include-archive`.

Archive candidates: completed/cancelled projects (>30d), superseded decisions (>30d), events older than 6 months, dead/deprecated links.

For detailed archiving workflow, see [references/maintenance.md](references/maintenance.md).

---

## Workflow: Extracting Knowledge from a Directory

Triggered by "extract knowledge from", "scan this directory", "import knowledge from", "what knowledge is in", or when the user points at a directory and asks to find learnings.

### Step 1: Scan

Run `extract.js` against the target directory:
```bash
node /path/to/skill/scripts/extract.js /path/to/source-dir --json
```
If the user specifies a focus (e.g. "focus on people and decisions"), add `--focus person,decision`.

### Step 2: Review with user

Present the extraction report grouped by category. For each category with findings, show the top items and ask the user which ones to file. The script's output is a starting point -- use your own judgment to:
- Merge duplicate entries (same person referenced different ways)
- Discard obvious false positives
- Read source files for richer context when an item looks promising but the extract is thin
- Suggest entity types the script might have missed (e.g. a paragraph describing a project that the script only flagged as "topics")

### Step 3: File approved items

For each item the user approves:
1. If the knowledge base has an inbox, append to `_inbox.md` with proper intent/target metadata
2. If the user wants items filed directly, create knowledge files using the standard templates
3. After filing, run `build-index.js` to update the search index

The user controls what gets filed. Never auto-import without confirmation.

---

## Workflow: Self Meta-Update

Triggered by "self-meta-update", "improve knowledge skill", "reflect on knowledge base", or "meta update".

A reflective workflow that examines how the knowledge base is actually being used and proposes improvements to the skill itself. Three agents work in parallel, then the parent synthesizes:

1. **Knowledge Base Analyst** (sub-agent) -- Reads the knowledge base (runs `list-files.js`, `audit.js --json`, reads inboxes/drops/tags/archive) and builds a usage profile: entity distribution, inbox patterns, tag landscape, cross-reference density, stale files, pending item backlog.

2. **Skill Analyst** (sub-agent) -- Reads the skill's own files (SKILL.md, references/, scripts/, templates) and builds a capability profile: line counts, template coverage, script capabilities, trigger coverage, workflow gaps, consistency issues.

3. **Parent: Synthesis** -- Receives both profiles, matches usage to capability, identifies friction points, and generates prioritized proposals (template improvements, new workflows, trigger gaps, script enhancements, SKILL.md edits). Presents proposals grouped by impact.

All changes require user approval. This workflow reads knowledge files but only modifies skill files. For the full agent prompts and output formats, see [references/self-meta-update.md](references/self-meta-update.md).

---

## Workflow: Review (Deep Clean)

Triggered by "review knowledge", "clean up knowledge", "review data", or similar. A thorough pass through every file checking for wrong types, duplicates, misplaced content, stale data, weak cross-references, incomplete entries, resolved pending items, index drift, archive candidates, and dead links.

> **Parallelization:** Dispatch one sub-agent per entity directory to scan for issues. Each returns a structured list of findings. The parent aggregates and presents to the user.

For the full checklist and presentation format, see [references/maintenance.md](references/maintenance.md).

---

## Workflow: Initializing a Knowledge Base

Triggered by "init knowledge base", "set up knowledge", or when the first capture is attempted and `knowledge/` doesn't exist.

Create the following structure:

```bash
knowledge/
knowledge/_inbox.md
knowledge/_automated_inbox.md
knowledge/_index.md
knowledge/_drops/
knowledge/_archive/
knowledge/people/
knowledge/events/
knowledge/topics/
knowledge/responsibilities/
knowledge/facts/
knowledge/decisions/
knowledge/projects/
knowledge/systems/
knowledge/meetings/
knowledge/links/
knowledge/plans/
knowledge/modules/
knowledge/snippets/
knowledge/_tracked.md
```

**Seed `_inbox.md`:**
```markdown
# Inbox

Items captured for later processing. Run "process inbox" to file these into the knowledge base.
```

**Seed `_automated_inbox.md`:**
```markdown
# Automated Inbox

Machine-generated entries awaiting human review. Say "process automated inbox" to review.
```

**Seed `_index.md`:**
```markdown
---
type: index
last-updated: YYYY-MM-DD
---

# Knowledge Base Index

_No entries yet. Capture some knowledge and process the inbox to populate this index._
```

**Seed `_tracked.md`:**
```markdown
# Tracked Events

## Upcoming

## Past
```

After init, confirm: "Knowledge base initialized at ./knowledge/ with all directories and seed files. Ready to capture."

If `knowledge/` already exists, do NOT overwrite. Check for missing directories and create only those that are absent.

### Optional: Exclude from parent repo

If the user asks to exclude the knowledge base from the parent project's git repo, add `knowledge/` to the project's `.gitignore`.

### Optional: Git-tracked knowledge base

If the user asks to track the knowledge base with its own git repo, run `git init` inside `knowledge/` during init (or on request for an existing knowledge base). This creates a self-contained repo for the knowledge base.

**After creating the sub-repo** (whether during init or on an existing knowledge base), immediately stage and commit all existing content as the initial commit:
```bash
cd knowledge && git add -A && git commit -m "Initial commit: knowledge base"
```
If the knowledge base already has files, tell the user what was committed: "Initialized git repo in knowledge/ and committed N existing files as the initial commit." This ensures the full history starts from the moment tracking was enabled — nothing is left uncommitted.

When the knowledge sub-repo exists (`knowledge/.git/` is present):

- **Commit on every write operation.** After creating, updating, or deleting a knowledge file (including inbox appends, processing, archiving, and index rebuilds), commit the changes to the knowledge repo. Each commit is a transaction that can be rolled back.
- **Commit messages should be descriptive.** Use the operation as the subject: "Add person: alice-chen", "Process inbox: 4 items filed", "Archive project: api-v2-migration", "Update topic: deployment-process".
- **Commit when the user asks.** If the user says "commit knowledge", "save knowledge", or similar, commit all pending changes.
- **After every commit, show tracked events.** If `_tracked.md` exists and has entries, read it and display the tracked events summary (see "Tracked Events" section) after confirming the commit. This keeps important dates visible without the user needing to ask.
- **Never force-push or rebase.** The history is the audit trail.
- **Add a `.gitignore` inside `knowledge/`** during init to exclude `_context.json` (ephemeral working context).

The sub-repo is independent of the parent project's git repo. If the user also asked to exclude `knowledge/` from the parent repo, both options work together naturally.

### Time-Travel Queries (Git-tracked only)

When the user asks a question about the knowledge base at a point in the past — "what did we know about X on March 1st?", "what was the project status last month?", "show me the state of alice-chen.md two weeks ago" — use the git history to answer it.

**This workflow is read-only. You must never leave the knowledge base on a detached HEAD or non-main branch.** Follow these steps exactly:

1. **Commit any pending changes first.** Before doing anything, ensure the working tree is clean:
   ```bash
   cd knowledge && git add -A && git commit -m "Auto-commit before time-travel query" || true
   ```
   The `|| true` handles the case where there's nothing to commit. This is critical — uncommitted work would be lost on checkout.

2. **Record the current HEAD** so you can return to it no matter what:
   ```bash
   cd knowledge && git rev-parse HEAD
   ```
   Save this SHA in a variable. This is your safety net.

3. **Find the right commit.** Use `git log` with `--before` to find the latest commit at or before the target date:
   ```bash
   cd knowledge && git log --before="2025-03-01T23:59:59" --format="%H %ai %s" -1
   ```
   If no commits exist before that date, tell the user the knowledge base didn't exist yet at that time and stop.

4. **Check out the historical state.** Use `git checkout` on the target commit:
   ```bash
   cd knowledge && git checkout <target-sha>
   ```
   You are now in detached HEAD state. **Do not write, edit, or commit anything while in this state.**

5. **Run your query.** Read files, run search/list/audit scripts — whatever the user asked for. Gather all the information you need. **Copy or memorize the results before proceeding** — once you restore HEAD, the historical files will be gone.

6. **Return to HEAD immediately.** This is the most important step. Do it as soon as you have your answer, before writing any output:
   ```bash
   cd knowledge && git checkout <saved-sha-from-step-2>
   ```
   Then verify you're back:
   ```bash
   cd knowledge && git rev-parse HEAD
   ```
   Confirm this matches the SHA from step 2.

7. **Present the results.** Only now report your findings to the user. Include the date and commit SHA you queried so the user knows exactly what state they're looking at.

**Error recovery:** If anything goes wrong during steps 4-6 (checkout fails, script errors, etc.), always run step 6 before doing anything else. The saved SHA from step 2 is your recovery point. If even that fails, run:
```bash
cd knowledge && git checkout main || git checkout master
```

**Never use `git stash`** for this workflow — it adds complexity and failure modes. The commit-first approach in step 1 is safer.

**Never run time-travel queries if `knowledge/.git/` does not exist.** Tell the user they need to enable git tracking first.

---

## IMPORTANT: Path Rules

- The `knowledge/` directory is ALWAYS placed in the **user's current working directory** — not inside the skill directory
- Script paths use the **absolute path to the skill's `scripts/` directory**
- Knowledge paths use **relative paths from CWD**

Scripts are called like:
```bash
node /absolute/path/to/skill/scripts/search.js ./knowledge "query"
```

Never put knowledge files inside the skill directory itself.

---

## Reference Files

- [references/templates.md](references/templates.md) -- All frontmatter + content templates for each entity type
- [references/types.ts](references/types.ts) -- TypeScript interfaces and ArkType schemas for frontmatter validation
- [references/inboxes.md](references/inboxes.md) -- Detailed inbox, drops, and automated inbox documentation
- [references/maintenance.md](references/maintenance.md) -- Review, archive, and link verification workflows
- [references/self-meta-update.md](references/self-meta-update.md) -- Self-reflective skill improvement workflow (agent prompts and output formats)
- [references/git-workflows.md](references/git-workflows.md) -- Git power-user patterns for the knowledge sub-repo
