# Self Meta-Update Workflow

A reflective workflow that examines how the knowledge base is actually being used and proposes improvements to the skill itself. The goal is continuous improvement: the skill evolves based on real usage patterns, pain points, and emergent needs.

---

## Trigger

"self-meta-update", "improve knowledge skill", "reflect on knowledge base", "meta update".

---

## Architecture

Three agents work together:

### Agent 1: Knowledge Base Analyst

Reads the user's knowledge base and builds a usage profile. This agent is read-only -- it does not modify files.

**What it examines:**

1. **Entity distribution** -- Run `list-files.js` and `audit.js --json`. Count files by type. Which types are heavily used? Which are empty or have only 1-2 files?
2. **Inbox patterns** -- Read `_inbox.md` and `_automated_inbox.md`. How many items are pending? What types dominate? Are there recurring intents that the skill doesn't have a good entity type for?
3. **Drops usage** -- Count files in `_drops/`. Are external tools actually writing here? What sources appear?
4. **Tag landscape** -- Read `_tags.json` if it exists. Which tags are most used? Are there tags that suggest a missing entity type or workflow?
5. **Cross-reference density** -- Sample 5-10 files and check `related:` fields. Are files well-connected or isolated?
6. **Stale patterns** -- How many files haven't been updated in 90+ days? Are certain types more prone to going stale?
7. **File sizes** -- Any files over 300 lines that are approaching the split threshold?
8. **Pending items** -- How many unchecked `- [ ]` items exist across person and meeting files? Are they accumulating faster than they're resolved?
9. **Archive usage** -- Is `_archive/` being used? Are there files that should be archived but aren't?
10. **Working context** -- Does `_context.json` exist? Is the user using working context?

**Output format:**
```
Knowledge Base Usage Profile:
- Total files: N (by type: ...)
- Most active types: ...
- Underused types: ...
- Inbox backlog: N items, dominant intents: ...
- Drops: N files from sources: ...
- Tag hotspots: ...
- Cross-reference density: low/medium/high
- Stale files: N (types most affected: ...)
- Pending item backlog: N across M files
- Archive: used/unused, N candidates
- Working context: active/inactive
- Observed patterns: <free-form observations about how this specific knowledge base is being used>
```

### Agent 2: Skill Analyst

Reads the skill's own files (SKILL.md, references, scripts, templates) and builds a capability profile. This agent is read-only.

**What it examines:**

1. **SKILL.md structure** -- Line count, section headings, workflow count. Is it within the 500-line budget? Which sections are longest?
2. **Template coverage** -- Read `references/templates.md`. Are all 10 entity types covered? Are templates well-matched to how files are actually being created?
3. **Script capabilities** -- List scripts and their flags. Are there capabilities that exist in scripts but aren't mentioned in SKILL.md? Vice versa?
4. **Reference files** -- List all files in `references/`. Are they up to date? Do they cover the workflows described in SKILL.md?
5. **Trigger coverage** -- Extract the trigger phrases from the SKILL.md frontmatter. Are there common user intents that would miss all triggers?
6. **Workflow gaps** -- Compare the workflows in SKILL.md against what the knowledge base analyst found. Are there usage patterns that don't have a matching workflow?
7. **Consistency check** -- Do SKILL.md, reference files, and scripts all agree on directory names, file formats, and conventions?
8. **Sub-agent guidance** -- Are parallelization notes present where they should be? Are the rules for sub-agent use clear?

**Output format:**
```
Skill Capability Profile:
- SKILL.md: N lines, M sections, K workflows
- Templates: N types covered
- Scripts: [list with key flags]
- Reference files: [list with freshness]
- Trigger phrases: N total
- Potential gaps: ...
- Inconsistencies: ...
- Observations: <free-form notes about the skill's current state>
```

### Parent Agent: Synthesis and Proposals

The parent agent receives both profiles and produces actionable improvement proposals. It does NOT make changes -- it presents proposals for the user to approve.

**Synthesis process:**

1. **Match usage to capability.** Where is the knowledge base doing things the skill doesn't explicitly support? Where does the skill have features the knowledge base doesn't use?

2. **Identify friction points.** Things like:
   - Entity types with many files but weak templates
   - Workflows that the user seems to skip (e.g., never runs review, never archives)
   - Inbox patterns that suggest a missing auto-processing rule
   - Tags that suggest a missing entity type
   - Files that don't fit neatly into any existing type

3. **Generate proposals.** Each proposal is a specific, actionable change:
   - **Template improvement:** "The `system` template is missing a `health-check-url` field -- 4 of 6 system files have this info buried in Notes"
   - **New workflow:** "You have 15 pending items across 8 people but never run daily briefing -- consider making it part of your routine"
   - **Trigger gap:** "You often say 'what links do we have for X' but this doesn't match any trigger -- add it"
   - **Script enhancement:** "search.js doesn't support `--type link --tag monitoring` combined filtering well"
   - **SKILL.md edit:** "The archiving section is 3 lines but you have 12 archive candidates -- expand guidance"
   - **Template change:** "Add an `experts` field to the `system` template -- you keep noting who knows each system in the Notes section"

4. **Prioritize.** Rank proposals by impact (how many files/workflows affected) and effort (one-line change vs new script).

**Output format:**

```
Self Meta-Update Proposals
==========================

Based on analysis of N knowledge files and the current skill configuration:

High Impact (address these first):
1. [TEMPLATE] Add `health-check-url` to system template -- 4/6 systems have this info unstructured
2. [WORKFLOW] ...

Medium Impact:
3. [TRIGGER] ...
4. [SCRIPT] ...

Low Impact / Nice to Have:
5. ...

Observations (no action needed):
- The knowledge base is heavily person-centric (60% of files) -- this is fine, just noting it
- Tag usage is inconsistent -- some files use plural tags, some singular
```

**After presenting proposals, ask the user:**
"Want me to implement any of these? I can do them all, pick specific ones, or save this report for later."

If the user approves changes, implement them directly (edit SKILL.md, templates, scripts, reference files as needed). If the user wants to save the report, write it to `knowledge/_inbox.md` as a meta-update entry for later processing.

---

## Rules

1. **Never auto-apply changes.** This workflow is advisory. All changes require user approval.
2. **Don't modify knowledge files.** This workflow reads the knowledge base but only modifies skill files (SKILL.md, templates, scripts, references).
3. **Keep SKILL.md under 500 lines.** If a proposal would push it over, extract detail to a reference file.
4. **Be specific.** "Templates could be better" is useless. "Add `health-check-url` field to system template because 4/6 system files have this info in Notes" is actionable.
5. **Respect the user's style.** If the knowledge base shows the user ignores a feature (never uses archive, never sets working context), don't nag -- note it as an observation, not a fix.
