# Project Knowledge Base (`.zen`)

Seatly supports QR ordering and real-time table service at one family restaurant in one location. A group can order over several rounds and pay one bill through its payment tab; several groups sharing one table can keep separate tabs and settle independently (`D-047`). Additional sample restaurants help test data isolation.

The [business context](knowledge/domain/context-seatly-business.md) describes the current scope: one family restaurant, QR table service, kitchen coordination, cash and manual VietQR, optional SePay reconciliation, owner reconciliation ledger, cashier shifts, staff accounts, table moves, and kitchen dispatch. When reading older material, use [decisions D-036 through D-047](knowledge/domain/decisions-business-log.md) for the current scope, automatic settlement, ordering restrictions, exception handling, reconciliation, shift rules, the M5 closure scope, and the multi-tab billing model. Verified baseline: 2026-12-27; M5 is closed, and PR #41 (multiple payment tabs per table session) is merged into `dev` with migration `20261227000000_add_bill_tabs` applied on Neon `seatly_db`. No separate deployment of this change to `staging` or `main` is recorded here.

`.zen` is the project-local knowledge base for humans and agents. It stores durable knowledge, dated research, task dossiers, shared resources, raw evidence, and archived material.

Use the knowledge base to understand decisions and find evidence. Verify current behavior against the code, tests, and running application.

## How to start

- If you are an agent, read `AGENTS.md` first.
- Otherwise, read `INDEX.md` for the zone map and placement rules.
- Navigate by zone name, folder name, and file naming. Do not expect a catalog of every document here.
- Start with the smallest authoritative surface; link to code, tests, and runtime instead of copying them.

## Zones

Choose a zone by the question you need to answer.

| Zone         | Question it answers                                    | Typical contents                                       |
| ------------ | ------------------------------------------------------ | ------------------------------------------------------ |
| `knowledge/` | How does the system, product, or domain work?          | Stable, reusable understanding                         |
| `research/`  | What did we investigate at a point in time?            | Audits, reviews, incidents, experiments                |
| `tasks/`     | What are we delivering, and what is next?              | Lifecycle-managed task folders                         |
| `shared/`    | How do we operate, build, test, or access the project? | Environment, build, test, prompt, and access resources |
| `evidence/`  | Where is the raw proof?                                | Logs, traces, transcripts, captures                    |
| `archive/`   | What is inactive but kept for provenance?              | Superseded knowledge, old tasks, old reviews           |

## Core rules

1. One canonical home per concept. Link to it instead of copying it.
2. Knowledge is stable and updated in place. Research is dated and may become outdated. Tasks are lifecycle-managed. Evidence is immutable.
3. Start flat. Create a topic folder only when a group has at least five documents or three artifacts. Every task is a folder by definition; task folders are not topic folders. Do not create empty folders; create a folder with its first file.
4. Keep the README budget small: one root README, up to three area READMEs, and an optional `tasks/README.md`. Task folders use `<task-slug>.md` as their entry document, not `README.md`. Do not add READMEs to leaf folders.
5. Never store secrets, credentials, or unredacted personal data.
6. Archive instead of deleting. Record why and link the replacement.
7. Keep documents short. If a document exceeds roughly 200 lines, split it or link to detail.
8. Root files and READMEs describe purpose and rules, not a manual catalog of internal files. Link only when the link carries meaning.

## Authority and evidence

- Code, types, interfaces, commands, tests, examples, and runtime signals own current behavior. `.zen` owns intent, rationale, history, navigation, and task state.
- Classify material claims as **Authoritative / Observed / Derived / Decision required / Unknown**.
- Do not promote observed behavior or a configurable default into policy.
- Record missing capabilities and unknowns; do not invent commands or claim unobserved success.
- A plan, checklist, or completion message is not proof. Completion needs claim-matched evidence; `not run` is explicit.
- Optional templates, skills, and tools are explicit-only.

## Language policy

- Root files (`README.md`, `AGENTS.md`, `INDEX.md`, `TASKS.md`, `TEMPLATES.md`) and every `README.md` are written in English.
- Core content documents inside zones, including task entry documents, use Vietnamese by default.
- Keep frontmatter keys, fixed vocabulary (`status`, `type`, dates, IDs), file names, folder names, identifiers, commands, paths, and code in English. Free-text values such as `title` and `next_action` follow the document language.
- Keep technical terms in English inside Vietnamese prose.
- Do not translate evidence or archive content. Add an English note if context is needed.
- A `README_VI.md` companion is optional and only for entry points that need it. It does not replace the English README.

## How to add a document

Create a document only when the user explicitly requests it or approves a specific proposal; see `AGENTS.md` section 6.2 for the proposal gate.

1. Choose the zone by purpose, not by file type or the tool that produced it.
2. Check whether an existing document already owns the concept.
3. Copy the closest template from `TEMPLATES.md`.
4. Use the naming grammar in `INDEX.md`.
5. Add the minimal frontmatter.
6. Link the new document only where the link carries meaning: from its task, from the source it supports, or from the zone index if one exists.
7. Register a task in `TASKS.md`; do not add project folders or documents to `INDEX.md`.

## Maintenance

- Update `TASKS.md` when a task changes status or next action.
- Update knowledge in place when the system changes.
- Link observed behavior to its source; do not turn it into policy.
- Move superseded material to `archive/` and link the replacement.
- Store sanitized session handoffs in `archive/handoffs/`; remove session IDs, local paths, and internal names before archiving.
- If the project uses Prettier, keep `.zen/**/*.md` in the format and `format:check` scripts (or exclude `.zen/` explicitly and say why).
- Remove redundant READMEs instead of adding new ones.
- Review volatile documents (`last_verified`) on a regular cadence.

## What this is not

- Not the source of truth for code, API contracts, deployment state, or build artifacts. Those stay in their own systems.
- Not a task database or orchestration engine. Tasks are Markdown dossiers; proof stays with the work.
- Not a chat log or a scratchpad. Capture notes in the right zone or a task.
- Not a secret store. Use environment variables or a secret manager.
- Not a place for duplicates. Link, do not copy.
