# Git Power-User Patterns for the Knowledge Sub-Repo

The knowledge sub-repo is a first-class audit trail. These patterns make it useful beyond simple version control.

---

## Commit Discipline

Good commits make the history searchable and reversible.

### Commit message format

Use a consistent prefix scheme so `git log --oneline` reads like a changelog:

```
Add person: alice-chen
Update topic: deployment-process -- added CNI section
Process inbox: 5 items filed (2 new, 3 updates)
Archive project: api-v2-migration
Delete link: old-jira-board (dead URL)
Rebuild index: _meta.json + _tags.json refreshed
Fix frontmatter: corrected type on facts/vendor-details.md
```

### Atomic commits

Each logical operation gets its own commit. Don't batch unrelated changes:

- Processing 5 inbox items = 1 commit (the processing is one operation)
- Archiving 3 files = 1 commit
- Creating a new person file + updating a related topic file = 1 commit (they're related)
- Rebuilding the index after changes = separate commit

### When to commit

Commit after every write operation when the sub-repo exists:

- Creating or updating a data file
- Processing the inbox (after all items are filed)
- Archiving files
- Rebuilding `_meta.json` / `_tags.json`
- Deleting or moving files
- Appending to `_inbox.md` (optional -- can batch these)

---

## History Queries

The git log is a powerful query tool for answering questions about knowledge evolution.

### What changed recently?

```bash
cd knowledge && git log --oneline -20
```

### What changed in the last week?

```bash
cd knowledge && git log --since="1 week ago" --oneline
```

### What happened to a specific file?

```bash
cd knowledge && git log --oneline -- people/alice-chen.md
```

### Who/what was added or removed?

```bash
cd knowledge && git log --diff-filter=A --name-only --oneline  # Added files
cd knowledge && git log --diff-filter=D --name-only --oneline  # Deleted files
```

### Search commit messages

```bash
cd knowledge && git log --grep="inbox" --oneline
cd knowledge && git log --grep="archive" --oneline
```

### How many commits per entity type?

```bash
cd knowledge && git log --oneline --name-only | grep -E "^(people|topics|events|decisions|projects)/" | sed 's|/.*||' | sort | uniq -c | sort -rn
```

### What was the state of the knowledge base on a date?

Use the time-travel workflow in SKILL.md. Never stay on a detached HEAD.

---

## Diff and Blame

### See what changed in a file over time

```bash
cd knowledge && git log -p -- topics/deployment-process.md
```

### See who last touched each line (useful for multi-author knowledge bases)

```bash
cd knowledge && git blame people/alice-chen.md
```

### Compare current state to a point in time

```bash
cd knowledge && git diff HEAD~10 -- people/alice-chen.md
cd knowledge && git diff $(git log --before="2025-01-01" -1 --format="%H") -- topics/deployment-process.md
```

### Show a file at a specific commit without checking out

```bash
cd knowledge && git show <sha>:people/alice-chen.md
```

This is safer than checkout for quick lookups -- no detached HEAD, no risk.

---

## Branch-Based Reorganization

For large restructuring (splitting files, renaming directories, merging duplicates), use a branch to keep the main line stable:

```bash
cd knowledge && git checkout -b reorganize-topics
# ... make changes ...
cd knowledge && git add -A && git commit -m "Reorganize: split deployment-process into 3 topic files"
cd knowledge && git checkout main && git merge reorganize-topics
cd knowledge && git branch -d reorganize-topics
```

This lets you abandon the reorganization cleanly if it goes wrong:

```bash
cd knowledge && git checkout main && git branch -D reorganize-topics
```

Only use branches for multi-step restructurings. Normal day-to-day operations go straight to main.

---

## Recovery Patterns

### Undo the last commit (keep changes staged)

```bash
cd knowledge && git reset --soft HEAD~1
```

### Undo the last commit (discard changes entirely)

```bash
cd knowledge && git reset --hard HEAD~1
```

Use `--hard` only when you're sure. This is irreversible.

### Restore a deleted file

```bash
cd knowledge && git checkout HEAD~1 -- people/deleted-person.md
```

Or find when it was deleted and restore from the commit before:

```bash
cd knowledge && git log --diff-filter=D --name-only -- people/deleted-person.md
cd knowledge && git checkout <sha-before-deletion> -- people/deleted-person.md
```

### Restore a file to a previous version

```bash
cd knowledge && git checkout <sha> -- topics/deployment-process.md
cd knowledge && git add -A && git commit -m "Revert topics/deployment-process.md to <sha>"
```

### Fix a bad commit message

```bash
cd knowledge && git commit --amend -m "Correct message here"
```

Only amend the most recent commit, and only if it hasn't been pushed anywhere.

---

## Batch Operations

### Stage everything and commit

```bash
cd knowledge && git add -A && git commit -m "message"
```

The `-A` flag stages additions, modifications, and deletions. Always use this over `git add .` which misses deletions in some cases.

### Show summary of uncommitted changes

```bash
cd knowledge && git status --short
cd knowledge && git diff --stat
```

### Check if the working tree is clean

```bash
cd knowledge && git diff --quiet && git diff --cached --quiet && echo "clean" || echo "dirty"
```

Useful before time-travel queries or other operations that require a clean state.

---

## Statistics and Reporting

### Commit count over time (activity report)

```bash
cd knowledge && git log --format="%ai" | cut -d' ' -f1 | sort | uniq -c
```

### Most frequently modified files

```bash
cd knowledge && git log --name-only --format="" | sort | uniq -c | sort -rn | head -20
```

### Knowledge base growth over time

```bash
cd knowledge && git log --format="%H %ai" --reverse | while read sha date rest; do
  count=$(git ls-tree -r --name-only "$sha" | grep -c '\.md$')
  echo "$date $count files"
done
```

### Coverage report by author (multi-author setups)

```bash
cd knowledge && git shortlog -sn --no-merges
```

---

## Rules (from SKILL.md, repeated here for reference)

1. **Never force-push or rebase.** The history is the audit trail.
2. **Never leave the repo on a detached HEAD.** Always return to main after time-travel.
3. **Exclude `_context.json` from tracking** via `.gitignore`.
4. **Commit on every write.** Every file creation, update, or deletion gets committed.
5. **Descriptive commit messages.** The subject line should explain the operation.
