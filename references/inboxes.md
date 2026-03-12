# Inboxes, Drops & Automated Inbox — Detailed Reference

This file covers the three input channels for knowledge capture: the manual inbox, the drop directory, and the automated inbox.

---

## Manual Inbox (`_inbox.md`)

The primary inbox for human-captured items. Lives at `knowledge/_inbox.md`.

### Format

```markdown
# Inbox

Items captured for later processing. Run "process inbox" to file these into the knowledge base.

## <brief title>
- **captured:** YYYY-MM-DD
- **intent:** <best-guess type: person | event | topic | responsibility | fact | decision | project | system | meeting-series | link | plan>
- **target:** <existing filename if updating, or "new" if creating>

<raw content>
```

### Example entries

```markdown
## Alice knows about Kubernetes networking
- **captured:** 2025-03-05
- **intent:** person
- **target:** people/alice-chen

Alice mentioned she did the CNI migration last year and knows the Calico config well.
She's also the one who set up the network policies for prod.

## Grafana dashboard for API latency
- **captured:** 2025-03-05
- **intent:** link
- **target:** new

https://grafana.internal.example.com/d/abc123/api-latency
Main dashboard for monitoring p99 latency on the public API. Owned by platform team.

## Ask Bob about Q2 headcount
- **captured:** 2025-03-05
- **intent:** pending-item
- **target:** people/bob-martinez

Need to find out if we're getting the two backend positions approved for Q2.
```

---

## Drop Directory (`_drops/`)

A write-safe directory for external tools. Each tool creates one file per entry — no locking, no append collisions.

### When to use `_drops/` vs `_automated_inbox.md`

- **Prefer `_drops/`** for any tool that can create files (hooks, CI pipelines, MCP tools). One file per entry means zero write collisions.
- **Use `_automated_inbox.md`** only for tools that can only append to a single file.

### Drop file format

Filename: `<source>-<ISO-timestamp>.md` (e.g. `deploy-hook-2025-03-05T14-32-00.md`)

```markdown
---
source: deploy-hook
captured: 2025-03-05T14:32:00Z
---

Deployment api-v2@3.1.0 completed successfully to production.
Commit: abc1234 "fix pagination on /users endpoint"
Duration: 2m34s
```

Uses YAML frontmatter for consistency with all other files.

### Processing drops

Triggered by "process drops", "process automated inbox", or "review automated inbox".

1. **Scan `_drops/` directory** — list all `.md` files
2. **Scan `_automated_inbox.md`** — parse entries if the file exists and has content
3. **Present a combined summary** to the user: source counts, brief descriptions
4. **For each item**, present interpretation (type, match/update, noise)
5. **User decides:** file it, discard it, or skip for later
6. Filed items go through normal processing (search, template, create/update)
7. Filed/discarded drop files are deleted; skipped ones stay
8. Filed/discarded automated inbox entries are removed from the file

### Stale drops

Drop files older than 7 days are flagged by `audit.js` as potentially forgotten. Process or discard them.

---

## Automated Inbox (`_automated_inbox.md`)

A second inbox for machine-written entries. Unlike the manual inbox:

- **Never processed automatically.** User must explicitly request it.
- **Never triggers nudges.** Don't mention its size or suggest processing it.
- **Expects low-quality input.** Treat entries with skepticism — confirm or discard during processing.

### Entry format

External tools should append entries in this format:

```markdown
## <title or summary>
- **source:** <tool/script/hook name>
- **captured:** YYYY-MM-DD HH:MM
- **raw:**

<raw content from the tool>
```

### Example

```markdown
# Automated Inbox

Machine-generated entries awaiting human review. Say "process automated inbox" to review.

## Deploy completed: api-v2 to production
- **source:** deploy-hook
- **captured:** 2025-03-05 14:32
- **raw:**

Deployment api-v2@3.1.0 completed successfully to production.
Commit: abc1234 "fix pagination on /users endpoint"
Duration: 2m34s
Rollback window: 24h

## New Sentry issue spike
- **source:** sentry-alert-hook
- **captured:** 2025-03-05 15:01
- **raw:**

Issue #4521 "TypeError: Cannot read property 'id' of null" spiked to 150 events/hour.
First seen: 2025-03-05 14:45
Affected: /api/v2/users/:id/preferences
Assigned to: unassigned
```

### Auto-processing mode

Triggered by "auto-process inbox", "quick process", or "process inbox --auto".

Rules for auto-filing (no confirmation needed):
- `intent: link` with a URL present -> create link file
- `intent: pending-item` with a clear target -> append to target file
- `intent: person` with `target:` pointing to existing file -> append to existing file
- Entry has both `intent` and `target` set, and target file exists -> update target

Rules for pausing (confirmation required):
- `intent` is missing or ambiguous
- `target: new` (creating a new file always needs confirmation)
- Content is sparse (fewer than 2 lines of raw content)
- Multiple possible matches found during duplicate search

After auto-processing, report: "Auto-filed N items, M need your input." Then present remaining items normally.
