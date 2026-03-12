# Maintenance — Review, Archive & Link Verification

Detailed reference for maintenance workflows. These are slow, thorough operations meant for when there's time to invest in data quality.

---

## Review (Deep Clean)

Triggered by "review knowledge", "clean up knowledge", "review data", or similar.

> **Parallelization:** Dispatch one sub-agent per entity directory (people/, topics/, events/, etc.) to scan for issues. Each sub-agent checks its directory for all categories below and returns a structured list of findings. The parent aggregates and presents to the user.

### What to check

Work through the knowledge base systematically, directory by directory. For each file:

1. **Wrong type / wrong directory.** Does the content match the `type:` in frontmatter? Is it in the right directory? A "decision" sitting in `facts/` should be moved. A person file that's really just a link to their profile should become a `link`.

2. **Duplicates.** Look for entries that cover the same entity:
   - Same person with slightly different filenames (`bob-martinez.md` vs `robert-martinez.md`)
   - Same topic split across files that should be merged
   - Facts that duplicate information already in a system or person file
   - Links that point to the same URL
   Run the audit script first to catch duplicate names, then do a content-level scan.

3. **Misplaced content.** Information recorded in the wrong entity:
   - Personal knowledge areas that should be a topic file with the person listed as `expert`
   - Event notes that contain decisions — extract to a `decision` file and link back
   - System details buried in a person file ("Alice manages the database" should cross-reference `systems/`)
   - URLs buried in notes sections that should be standalone `link` entries

4. **Stale data.** Content that's likely outdated:
   - `last-updated` older than 90 days — flag for user review
   - People with roles/responsibilities that may have changed
   - Systems with URLs that may have moved
   - Projects still marked `active` that might be `completed` or `cancelled`
   - Links with `status: active` that should be verified

5. **Weak cross-references.** Files that mention other entities in their content but don't have them in `related:`. Suggest adding the links.

6. **Incomplete entries.** Files that have the template structure but sections are still empty or say "N/A" for things that are probably known by now.

7. **Resolved pending items.** Checked-off `- [x]` items older than 30 days that can be cleaned up.

8. **Index drift.** Run `--fix-index` on the audit script to regenerate, then diff against the current index to see what's missing or stale.

9. **Archive candidates.** Files matching archive criteria (see below) that should be moved to `_archive/`.

10. **Link verification.** Run `verify-links.js` to check for dead URLs.

### How to present findings

Group findings by severity and present as a batch:

```
Knowledge Review:

Moves needed (3):
- facts/database-config.md looks like a system -> move to systems/
- events/2025-01-15-auth-decision.md is really a decision -> move to decisions/
- people/grafana.md is a link, not a person -> move to links/

Likely duplicates (2):
- people/bob-martinez.md and people/robert-martinez.md -- same person?
- topics/k8s-networking.md and topics/kubernetes-network-policies.md -- merge?

Stale entries (4):
- people/carol-wu.md -- last updated 180 days ago
- systems/old-api.md -- project was migrated, still marked active
- links/jira-board.md -- status active, last verified 120 days ago
- projects/api-v2-migration.md -- still active, started 8 months ago

Archive candidates (2):
- projects/old-migration.md -- completed 45 days ago
- decisions/2024-01-15-old-decision.md -- superseded 60 days ago

Missing cross-references (5):
- topics/deployment-process.md mentions Alice but doesn't list her in related
- ... (grouped list)

Cleanup:
- 8 resolved pending items older than 30 days ready to archive
- _index.md is missing 2 entries
```

The user decides what to act on. Present findings, then ask: "Want me to fix all of these, pick specific ones, or skip for now?" Apply only what the user approves. For moves and merges, always confirm before executing.

---

## Archiving

The `_archive/` directory mirrors the main structure. Archived files are excluded from default searches but remain queryable.

### Archive candidates

- Projects with `status: completed` or `status: cancelled` older than 30 days
- Decisions with `status: superseded` older than 30 days
- Events older than 6 months (unless actively referenced by non-archived files)
- Links with `status: dead` or `status: deprecated`

### Archive commands

- "archive [filename]" — move a specific file
- "archive completed projects" — batch archive by criteria
- "unarchive [filename]" — move back from archive to active

### What happens during archiving

1. Move file from `<type>/file.md` to `_archive/<type>/file.md`
2. Update `_index.md` to remove the entry
3. Run `build-index.js` to refresh `_meta.json` and `_tags.json`
4. File keeps all content and frontmatter — archiving is just a move

### Searching the archive

```bash
node /path/to/skill/scripts/search.js ./knowledge "query" --include-archive
node /path/to/skill/scripts/search.js ./knowledge "query" --archive-only
node /path/to/skill/scripts/list-files.js ./knowledge --include-archive
```

---

## Link Verification

Check URLs in link files for liveness and update their status.

### Running verification

```bash
node /path/to/skill/scripts/verify-links.js ./knowledge              # Check and update link files
node /path/to/skill/scripts/verify-links.js ./knowledge --dry-run     # Report without modifying
node /path/to/skill/scripts/verify-links.js ./knowledge --scan-all    # Also check URLs in non-link files
```

### What it does

For each file in `links/` with a `url:` in frontmatter:
- Sends a HEAD request (5s timeout, follows up to 3 redirects)
- 2xx: marks `status: active`, updates `last-verified` to today
- 3xx (permanent redirect): marks `status: moved`, notes new URL
- 4xx/5xx or timeout: marks `status: dead`

### When to run

- During review (deep clean) — step 10 in the checklist
- When the audit script flags links with `last-verified` older than 30 days
- On demand: "verify links", "check links", "find dead links"
