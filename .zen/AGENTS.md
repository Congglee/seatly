# Agent Contract

This file is the operating contract for working inside `.zen`. Read it before reading any other knowledge-base file.

Repository-wide workflow, code, or tooling rules belong in the project root `AGENTS.md`; package-specific rules belong in the relevant package `AGENTS.md`. Do not add those rules to this file.

## 1. What `.zen` is

`.zen` is the project's knowledge hub. It is a map, memory, and task state layer. It is not the live source of truth for code, API contracts, deployment state, or build artifacts.

When a fact can change outside the knowledge base, verify it against the canonical source before acting.

`.zen` is Markdown-first. Do not add a task database, orchestration engine, or background process.

## 2. Reading order

1. `INDEX.md` — zone map, sources of truth, placement rules.
2. `TASKS.md` — active and pending work.
3. The relevant task entry at `tasks/<status>/<task-slug>/<task-slug>.md` or knowledge document under `knowledge/`.
4. The canonical source for any live fact.

Do not read the entire knowledge base. Read the smallest set of documents needed for the task.

## 3. Source-of-truth hierarchy

1. Runtime or observable system, for current behavior.
2. Git, pull requests, and CI, for code and change state.
3. Contracts and decisions, for intended behavior.
4. `.zen/knowledge/`, for stable explanation and history.
5. Chat or session notes, for low-confidence context.

If two sources disagree, prefer the higher one and record the discrepancy in the relevant task or research document.

### 3.1. Reference policy

- Do not maintain a manual catalog of internal files in root files or READMEs.
- Navigate by zone names, folder names, naming grammar, and frontmatter.
- Reference another internal file only when:
  - it is the canonical source for a claim;
  - it is required to complete the current task;
  - it is a task artifact index or handoff that must travel with the task.
- Do not add "See also" lists, link tables, or directory listings just for navigation.
- Prefer one link at the point of use over a central list.
- If a link list is necessary, generate it from frontmatter instead of maintaining it by hand.

### 3.2. Repository authority and evidence

Code, types, interfaces, commands, tests, examples, and runtime signals own current behavior. `.zen` owns product intent, rationale, history, navigation, and task state.

Classify every material claim:

| Class                 | Meaning                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------- |
| **Authoritative**     | An accepted instruction, decision, contract, or documented procedure states what must happen. |
| **Observed**          | Code, configuration, tests, or runtime show current behavior.                                 |
| **Derived**           | A direct consequence of verified implementation.                                              |
| **Decision required** | No accepted authority exists; ask the smallest question.                                      |
| **Unknown**           | The repository does not establish the answer.                                                 |

Rules:

- Never promote Observed, Derived, Decision required, or Unknown to Authoritative. A configurable default is not authority for missing policy.
- Identify missing capabilities: command, credential, fixture, log, runtime, or external dependency. Report what is unavailable; do not invent commands or claim unobserved success.
- Start unfamiliar work read-only. Inspect, classify, and propose before editing. Inspection does not authorize edits, service starts, installs, migrations, or external changes.
- A plan, checklist, or completion message is not proof. Completion needs claim-matched evidence; `not run` is explicit.
- Optional templates, skills, and tools are explicit-only. Do not auto-run them.

## 4. Placement protocol

Before creating a file or folder:

1. Classify the artifact:
   - raw evidence → `evidence/`
   - reusable resource → `shared/`
   - task-specific work → `tasks/`
   - stable knowledge → `knowledge/`
   - dated investigation → `research/`
   - inactive material → `archive/`
2. Determine the scope: project, area, task, or external.
3. Check for an existing canonical home. Reuse or link before creating.
4. If no home exists:
   - Keep the file flat if it is a one-off or the group has fewer than five documents.
   - Create a topic folder only when the group has at least five documents or three artifacts, or is expected to grow.
   - Every task is a task folder: `tasks/<status>/<task-slug>/<task-slug>.md`. Create optional subfolders (`reports/`, `handoffs/`, `evidence/`, `assets/`) only when they contain files. A task folder is not a topic folder.
5. Use the naming grammar in `INDEX.md`.
6. Add the minimal frontmatter.
7. Register task folders in `TASKS.md`; do not add project folders or documents to `INDEX.md`.
8. Link the new document only where the link carries meaning: from its task, from the source it supports, or from the zone index if one exists.

Never create a new top-level zone. The six zones are fixed.

## 5. Folder guardrails

- Use lowercase kebab-case nouns for folder names.
- Do not use dates, statuses, or tool names as folder names.
- Do not create `working/`, `misc/`, `temp/`, `new/`, `final/`, or `archive/` inside another zone.
- Maximum depth: three levels below `.zen/` for knowledge, research, shared, evidence, and archive; four levels for task subfolders.
- Do not create empty folders. Create a folder when the first file is ready.
- If a folder falls below three files after cleanup, consider flattening it, except a task folder, which always keeps its entry document.
- Register task folders in `TASKS.md`. Do not list project folders or documents in `INDEX.md`; navigate by zone, folder name, naming grammar, and frontmatter.

## 6. Write rules

- Stable knowledge goes to `knowledge/` and is updated in place.
- Dated investigations go to `research/`; distill stable conclusions into `knowledge/`.
- Task-specific artifacts stay in the task folder.
- Reusable environment, build, test, prompt, and access resources go to `shared/`.
- Raw evidence goes to `evidence/` or the task's `evidence/` folder. Never edit raw evidence.
- Superseded material goes to `archive/` with a reason and a link to the replacement.
- Do not copy a document to satisfy a new context. Link to the canonical document.

### 6.1. Language policy

- Root files (`README.md`, `AGENTS.md`, `INDEX.md`, `TASKS.md`, `TEMPLATES.md`) and every `README.md` are written in English.
- Core content documents inside zones, including task entry documents, use Vietnamese by default. Write them in Vietnamese unless the project explicitly chooses another language.
- Keep frontmatter keys, fixed vocabulary (`status`, `type`, dates, IDs), file names, folder names, identifiers, commands, paths, and code in English. Free-text values such as `title` and `next_action` follow the document language.
- Keep technical terms in English inside Vietnamese prose.
- Do not translate evidence or archive content. Add an English note if context is needed.
- A `README_VI.md` companion is optional and only for entry points that need it. It does not replace the English README.

### 6.2. Document creation

- Create a document, task dossier, or note in `.zen` only when the user explicitly requests it or approves a specific proposal. A general request to work on a task is not approval to add documents.
- Check for an existing canonical home first. Prefer updating an existing document. Keep routine progress, short verification notes, and status updates in the task entry or the conversation; use task artifacts for self-contained detail under section 6.3.
- When a new document would add durable value, propose its zone and path, purpose, why the existing documents are not enough, and what will link to it. Wait for explicit approval before creating any file, including a draft or placeholder. Approval for one document does not cover additional documents.

### 6.3. Task artifacts

- Treat the task entry as the task control sheet for goal, scope, status, `next_action`, blockers, decision summary, validation summary, and the artifact index; keep routine progress and short verification notes there.
- Proactively propose a task artifact at task start, after a major implementation or review pass, and before closing when the entry exceeds roughly 120 lines, one section exceeds roughly 40 lines, or the task has self-contained detail worth keeping (review findings, follow-ups, implementation notes, tradeoffs, plans, detailed evidence, or a handoff). Do not propose a new file for every small update; update an existing artifact instead of creating dated duplicates.
- State the artifact path in the task folder, its type and purpose, the content to record or move out of the entry, and the short summary plus link that will replace it. Wait for approval before creating a new artifact or adding a substantial note; after approval, keep detail in the artifact, link it from the entry, and update the artifact index. Keep artifacts beside the entry by default; create `reports/`, `handoffs/`, `evidence/`, or `assets/` only for multiple files of that kind or attachments.

## 7. README policy

Create a README only at these locations:

- `.zen/README.md` — always.
- Up to three area READMEs (`knowledge/`, `research/`, `shared/`) — only when the area has more than ten documents or needs a quick-reference index.
- `tasks/README.md` — optional; use it when the task lifecycle needs a dedicated page. Otherwise `TASKS.md` covers it.

Task folders do not use `README.md`. Their entry document is `tasks/<status>/<task-slug>/<task-slug>.md`, and it does not count against the README budget.

Do not create READMEs for:

- task folders; use `<task-slug>.md` as the entry document
- leaf folders such as `assets/`, `logs/`, `reports/`, `handoffs/`, `flows/`, or `incidents/`
- collections with fewer than ten documents
- a file whose only content would be two or three links

If a README would be shorter than ten lines or duplicate `INDEX.md`, do not create it. Use the zone contract, naming grammar, and frontmatter for navigation.

## 8. Safety

- Never store secrets, tokens, passwords, private keys, unredacted personal data, or personal academic context (school, program, lecturer, thesis, defense, graduation).
- Refer to environment variable names or a secret manager, never values.
- Do not edit committed files in `evidence/` or `archive/`. Sanitize a handoff before placing it in `archive/handoffs/`, then treat it as immutable; add a note or a new analysis document instead.
- Do not delete material that may be needed for provenance. Archive it.
- Ask before destructive or irreversible actions.
- Redact sensitive values from logs, screenshots, transcripts, and examples.

### 8.1 Working agreements

- Do not add new root files or top-level zones to `.zen` without explicit approval.
- Never name internal reference codebases in `.zen` documents. Do not include absolute paths, session IDs, or other machine-specific identifiers in documents intended for the public repository. Keep forbidden names and local reference paths in a local `.zen-curator.local.json` outside `.zen` for `zen doctor` and reference lookup.
- Treat handoffs as historical context, not as the canonical policy. Promote durable working rules to this contract.

## 9. Task protocol

- Read the task entry at `tasks/<status>/<task-slug>/<task-slug>.md` before starting work.
- Keep `status`, `next_action`, and `blockers` current.
- Classify material claims in the task entry; do not present observed behavior as policy.
- Record missing capabilities and unknowns; do not invent commands or results.
- Put task-specific artifacts in the task folder and follow section 6.3 for proposing, splitting, and linking them.
- Update `TASKS.md` when the task changes status.
- When the goal is met, record claim-matched verification, move the task to `done/`, and update links. If proof was not run, say so explicitly.
- When the approach is replaced, move the task to `deprecated/` and record why.
- When the task is no longer referenced, move it to `archive/tasks/`.
- Propose a handoff when another person or session will continue the work; create it after approval under section 6.3. Put task-local handoffs in the task's `handoffs/` folder and project or session handoffs in `archive/handoffs/`. Sanitize before archiving: remove session IDs, absolute or local paths, internal codebase names, credentials, and machine-specific values, or replace them with placeholders.

## 10. Token discipline

- Read `INDEX.md` before opening individual documents.
- Read the TL;DR or the relevant section before loading a long document.
- Prefer links and summaries over copying content into the prompt.
- Do not load large evidence files into context. Read the index or a small excerpt.
- Keep documents under roughly 200 lines. Split or link detail when they grow.

## 11. Validation

Before declaring work complete, check:

- relative links resolve
- frontmatter has the required fields
- material claims are classified or clearly marked as unknown
- missing capabilities and unknowns are recorded
- completion proof is claim-matched, or `not run` is explicit
- no new README was added outside the policy, and every task folder uses `<task-slug>.md` as its entry
- every new document was explicitly requested or approved before creation
- no manual catalog or link table was added to a root file or README
- no secrets, personal or academic data, session IDs, or local paths were added; archived handoffs are sanitized
- no empty directories exist
- task folders are registered in `TASKS.md`, and no project folder or document inventory was added to `INDEX.md`
- task status and `TASKS.md` agree
- volatile documents have `last_verified`
- optional templates, skills, and tools were explicit-only

If the project has no automation, do these checks manually.
