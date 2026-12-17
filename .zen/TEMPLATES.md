# Templates

Copy the relevant template into the target zone. Do not fill in this file.

Core templates: knowledge, research, task. Optional templates: runbook, decision. Remove optional sections you do not need.

> Frontmatter keys, fixed vocabulary (`status`, `type`, dates, IDs), and every README (root, zone) are English. Core content documents — knowledge notes, research notes, task entries, plans, reports, runbooks, handoffs — use Vietnamese by default. Free-text frontmatter values such as `title` and `next_action` follow the document language. Keep identifiers, commands, paths, and code in English. All templates below are English skeletons; translate the section headings and body when you create the document, and keep frontmatter keys and fixed values in English.

## 1. Knowledge document

Use for stable, reusable understanding.

Path: `knowledge/[topic/]<type>-<slug>.md`

```markdown
---
title: <Topic>
type: knowledge
status: active
updated: YYYY-MM-DD
# last_verified: YYYY-MM-DD   # optional, for volatile operational facts
# related: []
---

# <Topic>

> TL;DR: <one or two sentences>

## Context

<Why this document exists and what question it answers.>

## Details

<The stable explanation. Use tables, diagrams, or code references where useful.>

## Authority

<Accepted source and exact scope. If there is no accepted authority, mark this as Decision required.>

## Decisions and constraints

<What is fixed, what is intentionally not done, and why.>

## Invariants and enforcement

<Use only when this document states an accepted rule. Otherwise remove this section.>

| Invariant | Authority | Validation owner | Positive proof | Negative proof | Enforcement level |
| --------- | --------- | ---------------- | -------------- | -------------- | ----------------- |
|           |           |                  |                |                |                   |

## Unknowns

- <What the repository does not establish.>

## Related

- <link to research, task, or source>
```

## 2. Research document

Use for a dated investigation or review.

Path: `research/[topic/]<type>-<slug>-<YYYY-MM-DD>.md`

```markdown
---
title: <Investigation>
type: research
date: YYYY-MM-DD
status: open
confidence: medium
updated: YYYY-MM-DD
# related: []
---

# <Investigation>

> Question: <the question this investigation answers>

## Scope

<What is included and excluded.>

## Method

<How the investigation was performed, with dates, environments, and tools.>

## Missing capabilities

- <Command, credential, fixture, log, runtime, or external dependency that was unavailable.>

## Evidence

- <link to evidence, commit, PR, log, or source>

## Findings

<What was observed. Separate facts from interpretation.>

## Claim classification

| Claim | Class | Source |
| ----- | ----- | ------ |
|       |       |        |

Classes: Authoritative, Observed, Derived, Decision required, Unknown.

## Conclusion

<The answer, with confidence and caveats.>

## Unknowns

- <What this investigation does not establish.>

## Next

<What should happen next; what became stable knowledge; what is still open.>
```

## 3. Task dossier

Use for every task. Each task is a folder; the entry document uses the task slug.

Path: `tasks/<status>/<task-slug>/<task-slug>.md` (save this as the task's entry document; do not add a `README.md`)

Artifacts go beside the entry by default. Create `reports/`, `handoffs/`, `evidence/`, or `assets/` only when the task needs multiple files of that kind or attachments, and only when the subfolder contains files.

> The task entry is written in Vietnamese; keep frontmatter keys, fixed values, IDs, paths, and commands in English.

```markdown
---
id: <task-slug>
title: <Task>
status: active
created: YYYY-MM-DD
updated: YYYY-MM-DD
next_action: <the next concrete action>
blockers: []
# risk: low | medium | high   # optional; does not create a workflow
# repos: []
---

# <Task>

## Goal

<What done looks like.>

## Scope

In scope:

- <...>

Out of scope:

- <...>

## Status

- Done:
- In progress:
- Pending:

## Decisions

<Key decisions and rationale. Link to research or knowledge when useful.>

## Risks and recovery

- Risk:
- Mitigation:
- Recovery:

## Artifact index

List every task artifact here and link it from the section it supports. Keep the entry as the control sheet; put self-contained detail in separate artifacts.

| File | Type | Date | Notes |
| ---- | ---- | ---- | ----- |
|      |      |      |       |

## Validation and proof

| Claim | Proof | Observed result |
| ----- | ----- | --------------- |
|       |       |                 |

- Not run / unknown:

## Links

- Knowledge:
- Research:
- Shared:

## Status history

| Date | From | To  | Reason |
| ---- | ---- | --- | ------ |
|      |      |     |        |

## Result

<Verified outcome, limitations, and follow-up.>

## Close checklist

- [ ] Goal and outcome are recorded.
- [ ] Material claims are classified.
- [ ] Completion proof is claim-matched and linked, or `not run` is stated explicitly.
- [ ] Missing capabilities and unknowns are recorded.
- [ ] Delivery status is recorded (pull request, merge, deployment, or equivalent).
- [ ] Open issues and residual risks are listed.
- [ ] A handoff exists if another person or session will continue.
- [ ] Related knowledge, research, and shared resources are linked.
- [ ] The task is moved to the correct status folder.
- [ ] `TASKS.md` is updated.
```

## 4. Application runbook (optional)

Use only when the project has a real operational surface and repository evidence establishes the commands. Do not invent commands, credentials, or cleanup policy.

Path: `shared/[topic/]<type>-<scope>.md` or a task's `runbook-*.md`

```markdown
---
title: <Surface>
type: shared
status: active
updated: YYYY-MM-DD
last_verified: YYYY-MM-DD
---

# Application Runbook: <Surface>

## Scope

<Application surface and the jobs this runbook supports.>

## Prerequisites

<Runtimes, dependencies, services, credentials, and safe checks.>

## Start

<Exact command, process or project identity, ports, and writable state.>

## Readiness

<Observable condition that proves startup completed.>

## Deterministic state

<How to create, select, or reset the scenario without touching unowned state.>

## Interface

<How to exercise the relevant browser, API, CLI, worker, or service.>

## Runtime evidence

<Logs, traces, errors, and correlation identifiers.>

## Ownership and cleanup

<How to identify resources created by this run and stop only those resources.>

## Validation

<Focused checks and the real-interface journey that prove the outcome.>

## Unknowns

<Missing facts or decisions that must not be invented.>
```

## 5. Decision record (optional)

Use when a lasting choice must survive sessions. Task-local choices can stay in the task entry; promote only durable decisions.

Path: `knowledge/decisions/decision-<slug>-<YYYY-MM-DD>.md`

```markdown
---
title: <Title>
type: knowledge
status: active
updated: YYYY-MM-DD
---

# Decision: <Title>

## Context

<The problem, constraints, and forces that require a choice.>

## Decision

<The choice and its exact scope.>

## Alternatives

<Options considered and why they were rejected.>

## Consequences

<Positive outcomes, tradeoffs, and follow-up work.>

## Verification

<How the decision will be observed or enforced, if applicable.>
```
