# Knowledge Keeper — File Templates

Use the appropriate template when creating a new file. Always fill in all frontmatter fields. Leave a section blank (with "N/A" or an empty list) rather than omitting it — this keeps files consistent and scannable.

---

## Person Template

**When to use:** Any human being — colleague, contact, vendor, collaborator.

**Filename:** `people/firstname-lastname.md` (or `people/handle.md` if that's how they're known)

```markdown
---
type: person
name: Full Name
aliases: []           # nicknames, handles, previous names
tags: []              # e.g. [engineering, external, vendor, management]
related: []           # filenames (no .md) of related people/topics
last-updated: YYYY-MM-DD
---

# Full Name

## At a Glance
One or two sentences summarizing who this person is and why they matter.

## Responsibilities
- What they own or are accountable for
- ...

## Knowledge Areas
Things this person knows well / is a good resource for:
- Topic one
- Topic two

## Contact & Access
- Email: 
- Slack / preferred channel:
- Timezone:
- Best way to reach them:

## Relationships
People they work closely with, report to, or manage:
- 

## Pending Items
Things to bring up next time you talk to this person:
- [ ] Item — Context — Added YYYY-MM-DD
- [ ] Item — Context — Added YYYY-MM-DD

## Notes & Observations
Free-form notes: communication style, preferences, context that doesn't fit elsewhere.

## History
Key events or changes over time (promotions, role changes, project handoffs):
- YYYY-MM-DD: 
```

---

## Event Template

**When to use:** Something that happened (or is scheduled to happen) on a specific date — meetings, incidents, launches, decisions, milestones.

**Filename:** `events/YYYY-MM-DD-short-description.md`

```markdown
---
type: event
name: Event Name
date: YYYY-MM-DD
tags: []              # e.g. [meeting, incident, launch, decision, milestone]
participants: []      # people filenames (no .md)
related: []           # related topics or other events
last-updated: YYYY-MM-DD
---

# Event Name
**Date:** YYYY-MM-DD

## Summary
What happened in 2-3 sentences.

## Context
Why this event occurred, what led up to it.

## Key Decisions Made
- Decision 1
- Decision 2

## Action Items
- [ ] Task — Owner — Due date
- [ ] Task — Owner — Due date

## Outcomes / Results
What came of this event.

## Notes
Anything else worth capturing.
```

---

## Topic Template

**When to use:** A body of knowledge, a process, a how-to, a concept, or any subject area that will be built up over time.

**Filename:** `topics/descriptive-name.md`

```markdown
---
type: topic
name: Topic Name
tags: []              # e.g. [process, technical, policy, reference]
related: []           # related topics or people who know this well
experts: []           # people filenames who are good resources on this topic
last-updated: YYYY-MM-DD
---

# Topic Name

## Overview
What this topic is about, why it matters.

## Key Concepts
The most important things to understand:
- **Concept one:** Explanation
- **Concept two:** Explanation

## How It Works / Process
Step-by-step if applicable:
1. Step one
2. Step two

## Common Gotchas / Edge Cases
Things that trip people up:
- 

## Resources & References
Links, documents, or people to consult:
- 

## Open Questions
Things we don't know yet or need to figure out:
- 

## Change Log
Notable changes to this topic/process over time:
- YYYY-MM-DD: 
```

---

## Responsibility Template

**When to use:** Ownership maps — who is responsible for what system, process, area, or decision.

**Filename:** `responsibilities/descriptive-name.md`

```markdown
---
type: responsibility
name: Responsibility Area Name
tags: []              # e.g. [on-call, ownership, process, decision-authority]
related: []
last-updated: YYYY-MM-DD
---

# Responsibility Area Name

## Overview
What this responsibility area covers.

## Ownership Map

| Area | Primary Owner | Backup | Notes |
|------|--------------|--------|-------|
| Sub-area 1 | [Name](../people/name.md) | [Name](../people/name.md) | |
| Sub-area 2 | [Name](../people/name.md) | — | |

## Escalation Path
Who to contact when the primary owner is unavailable or the issue exceeds their authority:
1. First: 
2. Second: 
3. Third: 

## History
Changes to ownership over time:
- YYYY-MM-DD: 
```

---

## Fact Template

**When to use:** Standalone facts, reference data, or pieces of information that don't belong to a person, event, or topic — vendor details, contract terms, configuration values, passwords (ideally not), policy summaries.

**Filename:** `facts/descriptive-name.md`

```markdown
---
type: fact
name: Fact / Reference Name
tags: []              # e.g. [vendor, contract, config, policy, credential]
related: []
source: ""            # where this fact came from
verified-on: YYYY-MM-DD
last-updated: YYYY-MM-DD
---

# Fact / Reference Name

## Summary
The essential information in brief.

## Details

| Key | Value |
|-----|-------|
| Field 1 | Value |
| Field 2 | Value |

## Notes
Additional context, caveats, or warnings.

## Source
Where this information came from, and how to verify it.
```

---

## Decision Template

**When to use:** A choice between alternatives that was made (or proposed) — architectural decisions, process changes, tool selections, policy choices.

**Filename:** `decisions/YYYY-MM-DD-short-description.md`

```markdown
---
type: decision
name: Decision Name
date: YYYY-MM-DD
status: accepted          # accepted | superseded | revisiting | proposed
decided-by: []            # people filenames who made the call
alternatives: []          # short labels for options that were considered
tags: []
related: []
superseded-by: ""         # filename of the decision that replaced this one
last-updated: YYYY-MM-DD
---

# Decision Name
**Date:** YYYY-MM-DD  |  **Status:** accepted

## Summary
One or two sentences describing the decision.

## Context
Why this decision needed to be made — the problem, constraints, and pressures.

## Alternatives Considered

| Option | Pros | Cons |
|--------|------|------|
| Option A | ... | ... |
| Option B | ... | ... |
| Option C | ... | ... |

## Decision
What was decided, stated clearly.

## Rationale
Why this option was chosen over the alternatives.

## Consequences
What changes as a result of this decision — new work, risks, trade-offs.

## Review Date
When (if ever) this decision should be revisited: YYYY-MM-DD or N/A.
```

---

## Project Template

**When to use:** An ongoing effort with a team, goals, and a timeline — product features, infrastructure migrations, research initiatives.

**Filename:** `projects/descriptive-name.md`

```markdown
---
type: project
name: Project Name
status: active            # active | paused | completed | cancelled | proposed
team: []                  # people filenames
started: YYYY-MM-DD
target: YYYY-MM-DD        # target completion date
tags: []
related: []
last-updated: YYYY-MM-DD
---

# Project Name
**Status:** active  |  **Started:** YYYY-MM-DD  |  **Target:** YYYY-MM-DD

## Overview
What this project is and why it exists.

## Goals
- Goal 1
- Goal 2

## Team & Roles

| Person | Role | Notes |
|--------|------|-------|
| [Name](../people/name.md) | Lead | |
| [Name](../people/name.md) | Contributor | |

## Key Decisions
Links to decision files made during this project:
- [Decision](../decisions/YYYY-MM-DD-decision.md)

## Timeline / Milestones

| Date | Milestone | Status |
|------|-----------|--------|
| YYYY-MM-DD | Milestone 1 | done |
| YYYY-MM-DD | Milestone 2 | in-progress |

## Current Status
What's happening right now — blockers, progress, next steps.

## Open Issues
- Issue 1
- Issue 2

## Notes
Anything else worth capturing.
```

---

## System Template

**When to use:** A service, tool, or piece of infrastructure that the team operates or depends on — APIs, databases, SaaS tools, internal platforms.

**Filename:** `systems/descriptive-name.md`

```markdown
---
type: system
name: System Name
owner: ""                 # person filename who owns it
repo: ""                  # repository URL or path
url: ""                   # primary URL / dashboard
environment: ""           # production | staging | dev | etc.
dependencies: []          # other system filenames this depends on
tags: []
related: []
last-updated: YYYY-MM-DD
---

# System Name
**Owner:** [Name](../people/name.md)  |  **Environment:** production

## Overview
What this system does and why it exists.

## Architecture / How It Works
High-level description of how the system is structured and operates.

## Access & URLs

| What | URL / Path | Notes |
|------|-----------|-------|
| Dashboard | https://... | |
| Repo | https://... | |
| Logs | https://... | |
| API docs | https://... | |

## Dependencies
Systems or services this depends on:
- [Dependency](../systems/dependency.md) — what it provides

## Known Issues / Quirks
Things that trip people up or need workarounds:
-

## Runbooks
Links to operational runbooks or inline steps for common tasks:
-

## Change Log
Notable changes to this system:
- YYYY-MM-DD:
```

---

## Meeting-Series Template

**When to use:** A recurring meeting — standups, planning sessions, retros, 1:1s. Tracks the series itself plus a running log of occurrences.

**Filename:** `meetings/descriptive-name.md`

```markdown
---
type: meeting-series
name: Meeting Name
cadence: weekly           # weekly | biweekly | monthly | quarterly
participants: []          # people filenames
next: YYYY-MM-DD
tags: []
related: []
last-updated: YYYY-MM-DD
---

# Meeting Name
**Cadence:** weekly  |  **Next:** YYYY-MM-DD

## Purpose
Why this meeting exists and what it accomplishes.

## Standing Agenda
1. Item one
2. Item two
3. Item three

## Participants & Roles

| Person | Role |
|--------|------|
| [Name](../people/name.md) | Facilitator |
| [Name](../people/name.md) | Attendee |

## Occurrence Notes
Reverse-chronological log of dated entries:

### YYYY-MM-DD
- Key discussion points
- Decisions made
- Notes

### YYYY-MM-DD
- Key discussion points

## Pending Items
Things to bring up in the next occurrence (carry forward until addressed):
- [ ] Item — Raised by — Added YYYY-MM-DD
- [ ] Item — Raised by — Added YYYY-MM-DD

## Action Items
Carried-forward action items from recent meetings:
- [ ] Task — Owner — Due date
- [ ] Task — Owner — Due date
```

---

## Link Template

**When to use:** A web resource, service URL, documentation page, or any bookmark you want to keep track of — dashboards, tools, reference docs, vendor portals, API endpoints.

**Filename:** `links/descriptive-name.md`

```markdown
---
type: link
name: Link Name
url: ""                   # the primary URL
status: active            # active | dead | moved | deprecated
category: ""              # e.g. tool, documentation, dashboard, vendor, api, reference
tags: []
related: []
last-verified: YYYY-MM-DD
last-updated: YYYY-MM-DD
---

# Link Name
**URL:** <https://...>  |  **Status:** active

## Description
What this link points to and why it matters.

## Access
- Requires auth: yes/no
- Credentials stored in: (reference to a fact or vault)
- Who has access:

## Related Links
Other URLs associated with this resource:
- Docs: https://...
- Status page: https://...
- API: https://...

## Notes
Context, caveats, or tips for using this resource.
```

---

## Plan Template

**When to use:** A bug fix, feature, refactor, or any deferred task to execute in a future session — something discovered mid-task that needs full context captured now.

**Filename:** `plans/descriptive-name.md`

```markdown
---
type: plan
name: Plan Name
status: pending          # pending | in-progress | completed | abandoned
priority: medium         # low | medium | high | critical
discovered-in: ""        # what session/task surfaced this (free text)
affected-files: []       # file paths involved
tags: []
related: []
last-updated: YYYY-MM-DD
---

# Plan Name
**Status:** pending  |  **Priority:** medium

## Summary
One-liner of what needs doing.

## Context
Why this matters — what you were doing when you found it, why you can't do it now.

## Steps
- [ ] Step 1
- [ ] Step 2
- [ ] Step 3

## Affected Files
Files that will need changes, with brief notes:
- `path/to/file.ts` — what changes
- `path/to/other.ts` — what changes

## Acceptance Criteria
How to know it's done:
- Criterion 1
- Criterion 2

## Notes
Error messages, stack traces, links, or anything else worth capturing.
```

---

## Module Template

**When to use:** A library, package, framework, or SDK that you import or depend on -- NOT a service you deploy (use `system` for that), NOT a concept or pattern (use `topic` for that).

**Filename:** `modules/package-name.md`

```markdown
---
type: module
name: Module Name
package: ""              # import path or package name (e.g. "lodash", "@anthropic-ai/sdk", "internal/auth")
version: ""              # version currently in use (e.g. "4.17.21", "^3.0.0")
language: ""             # primary language (e.g. "typescript", "python", "go")
scope: external          # internal | external
repo: ""                 # repository URL (for internal modules) or npm/pypi/crates page
tags: []
related: []
last-updated: YYYY-MM-DD
---

# Module Name

## Overview
What this module does and why we use it.

## Installation / Setup
How to install or configure it in our codebase.

## Key API
The most-used functions, classes, or methods:
- `functionName(args)` -- what it does
- `ClassName` -- what it represents

## Usage Patterns
Common patterns for how we use this module:

```language
// example code
```

## Configuration
Relevant config options, environment variables, or initialization steps.

## Gotchas / Caveats
Things that trip people up or known issues:
-

## Alternatives
Other modules considered or available for the same purpose:
- Alternative -- why we didn't choose it

## Change Log
Notable version changes or migration notes:
- YYYY-MM-DD:
```

---

## Snippet Template

**When to use:** A small, reusable, copy-pasteable code fragment, command recipe, or config pattern. If it grows beyond ~50 lines of explanation, it should probably be a `topic` instead.

**Filename:** `snippets/descriptive-name.md`

```markdown
---
type: snippet
name: Snippet Name
language: ""             # e.g. "bash", "typescript", "python", "yaml"
scope: ""                # what this applies to (e.g. "deployment", "testing", "debugging")
tags: []
related: []
last-updated: YYYY-MM-DD
---

# Snippet Name

## Description
One or two lines explaining what this snippet does and when to use it.

## Code

```language
# the snippet itself
```

## Usage
When and how to use this snippet -- context, prerequisites, where to run it.

## Variants
Alternative versions for different situations:

### Variant Name
```language
# variant code
```

## Notes
Caveats, gotchas, or additional context.
```

---

## Tips for Good Entries

**Be specific over vague.** "Knows Kubernetes" is less useful than "Set up our production cluster in GKE in 2023, good resource for node pool sizing."

**Cross-reference aggressively.** The power of this system comes from the `related:` graph. When you write about a person, link to the topics they know. When you write about a topic, link to the people who are experts.

**Update over append.** When something changes, update the relevant section in-place rather than appending a new note at the bottom. Use the `History` section for temporal trail.

**Keep the `_index.md` fresh.** It's the front door. A stale index is worse than no index.
