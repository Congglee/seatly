# Index

This file is the navigation map and placement contract for `.zen`. Read it before opening individual documents.

## 1. How to use this index

Start with the smallest authoritative surface: this map, then the relevant source. Do not treat this index as a substitute for code, tests, runtime behavior, or accepted decisions.

- Find the zone by the question you need to answer.
- Read the zone contract for what belongs and what does not.
- Use the placement decision tree before creating a file.
- Follow the naming grammar and README policy.

This index describes zones, rules, and boundaries. It is not a catalog of every document. Navigate by zone name, folder name, and file naming. Do not add manual link tables or directory listings to root files or READMEs; link only when the link carries meaning.

## 2. Zone map

| Zone         | Question                                               | Contains                                               | Does not contain                           |
| ------------ | ------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------ |
| `knowledge/` | How does the system, product, or domain work?          | Stable, reusable understanding                         | Dated audits, task plans, raw logs         |
| `research/`  | What did we investigate at a point in time?            | Audits, reviews, incidents, experiments, benchmarks    | Stable knowledge, task plans, raw evidence |
| `tasks/`     | What are we delivering, and what is next?              | Task dossiers, plans, reports, handoffs                | Stable knowledge, shared resources         |
| `shared/`    | How do we operate, build, test, or access the project? | Environment, build, test, prompt, and access resources | Secrets, task-specific notes               |
| `evidence/`  | Where is the raw proof?                                | Logs, traces, transcripts, captures, datasets          | Analysis, conclusions, curated docs        |
| `archive/`   | What is inactive but kept for provenance?              | Superseded docs, old tasks, old reviews                | Active docs, duplicates                    |

## 3. Sources of truth

| Domain                             | Canonical source                                                                                          | `.zen` role                                   |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Code and pull requests             | Git host (GitHub, GitLab, etc.)                                                                           | Explanation and history                       |
| API, database, WebSocket contracts | Repository docs                                                                                           | Links and summaries                           |
| Product and design contracts       | Product/design docs in the source repository (for example `PRODUCT.md`, `DESIGN.md`)                      | Links and decisions                           |
| Deployment state                   | Deployment repository or platform                                                                         | Links and runbooks                            |
| Build artifacts                    | Artifact store or release channel                                                                         | Links only                                    |
| Task status                        | `TASKS.md` plus the task entry under `tasks/`                                                             | Dashboard and detail                          |
| Stable knowledge                   | `.zen/knowledge/`                                                                                         | Canonical explanation                         |
| Dated investigations               | `.zen/research/`                                                                                          | Canonical investigation record                |
| Raw evidence                       | `.zen/evidence/` or task evidence                                                                         | Provenance                                    |
| Business decisions and rules       | `.zen/knowledge/domain/`                                                                                  | Canonical explanation of accepted intent      |
| Legacy implementation (Observed)   | Private maintainer archive; local path via `SEATLY_LEGACY_ARCHIVE` (see `shared/paths-legacy-archive.md`) | Reference only; not in this public repository |
| Local diagram toolchain            | `.zen/shared/plantuml-toolchain.md`                                                                       | PlantUML, Graphviz commands and env vars      |

The knowledge base is a map, not the live state. Verify changing facts at the source.

Code, types, interfaces, commands, tests, examples, and runtime signals own current behavior. `.zen` owns intent, rationale, history, navigation, and task state. A plan, checklist, or completion message is not proof. Classify material claims as **Authoritative / Observed / Derived / Decision required / Unknown** (see `AGENTS.md`).

## 4. Placement decision tree

1. Is it raw evidence? → `evidence/` (or task `evidence/` if task-specific).
2. Is it a reusable resource? → `shared/`.
3. Is it task-specific work? → `tasks/<status>/<task>/`.
4. Is it stable knowledge? → `knowledge/`.
5. Is it a dated investigation? → `research/`.
6. Is it inactive or superseded? → `archive/`.

If the answer is still unclear, keep the artifact flat in the closest zone and link it from the relevant task or index.

## 5. Zone contracts

### knowledge/

- Purpose: stable understanding that should remain useful across tasks.
- Allowed: domain, architecture, flows, subsystems, runtime, security, testing, design, risks, decisions.
- Not allowed: task plans, dated audits, raw logs, secrets.
- Optional topics: `onboarding/`, `domain/`, `architecture/`, `flows/`, `subsystems/`, `runtime/`, `security/`, `testing/`, `design/`, `risks/`, `decisions/`.
- `design/` scope: user-facing product and interface design — UX, UI, design system, accessibility, content design, responsive and motion. System and architecture design belongs in `architecture/`.
- Path: `knowledge/[topic/]<type>-<slug>.md`.
- Stable documents do not need a date; update in place.
- State the authority and scope of a rule. Observed behavior is not policy.
- Project topics in use: `architecture/diagrams/` — design diagrams; ERD sources are DBML, other diagrams are PlantUML, with SVG/PNG beside the sources. `architecture/database/` — database schema reference for the 21-table design, starting at `architecture/database/schema-overview.md`. `nestjs/` — NestJS backend reference for Seatly, starting at `nestjs/reference-nestjs-overview.md`.
- Cross-cutting glossary: `glossary-seatly.md` for business terms; `glossary-engineering.md` for technical terms.
- Implementation roadmap: `roadmap-implementation.md` — MVP definition, M0–M5 phases, gates, and scope cuts for the demo.
- Feature catalog: `reference-feature-catalog.md` — grouped feature inventory with priority tiers (M/P/S/F), phase mapping, and scope notes.
- Frontend page inventory: `reference-frontend-pages.md` — required pages by phase, current `apps/web` route audit, and missing/removed UI.
- Authentication mechanism: `architecture/architecture-authentication.md` — end-to-end staff auth across NestJS API, Next.js BFF and HttpOnly cookies, session refresh, role and tenant boundaries.

### research/

- Purpose: dated investigation that answers a question at a point in time.
- Allowed: audits, reviews, incidents, experiments, benchmarks, spikes, options analysis.
- Not allowed: stable conclusions (distill to `knowledge/`), task plans, raw evidence.
- Optional topics: `audits/`, `reviews/`, `incidents/`, `experiments/`, `benchmarks/`, `<initiative>/`.
- Path: `research/[topic/]<type>-<slug>-<YYYY-MM-DD>.md`.
- Each document states the question, method, evidence, findings, conclusion, confidence, and next step.
- Classify material claims and record missing capabilities and unknowns.

### tasks/

- Purpose: work with a deliverable, decision, or change.
- Allowed: context, research, plan, runbook, report, handoff, evidence, assets.
- Not allowed: stable knowledge, shared resources, raw cross-task evidence.
- Structure: `active/`, `pending/`, `done/`, `deprecated/`; archived dossiers go to `archive/tasks/`.
- Every task is a task folder: `tasks/<status>/<task-slug>/`.
- The task entry document is `tasks/<status>/<task-slug>/<task-slug>.md`; do not use `README.md` for a task.
- Optional subfolders: `reports/`, `handoffs/`, `evidence/`, `assets/`; create them only when they contain files.
- Path: `tasks/<status>/<task-slug>/<task-slug>.md` for the entry, and `tasks/<status>/<task-slug>/[type/]<type>-<slug>-<YYYY-MM-DD>.md` for artifacts.
- Completion requires claim-matched proof; if proof was not run, state it explicitly.

### shared/

- Purpose: reusable resources that are not tied to a single task.
- Allowed: environments, build, testing, prompts, assets, access identifiers.
- Not allowed: secrets, task-specific notes, knowledge explanations, raw evidence.
- Optional topics: `environments/`, `build/`, `testing/`, `prompts/`, `assets/`, `access/`.
- Path: `shared/[topic/]<type>-<scope>.md`.
- Volatile values require `last_verified`.

### evidence/

- Purpose: raw, immutable proof.
- Allowed: logs, traces, transcripts, captures, datasets, benchmark output.
- Not allowed: analysis, conclusions, curated docs, secrets, unredacted personal data.
- Optional topics: `logs/`, `traces/`, `transcripts/`, `captures/`, `datasets/`.
- Path: `evidence/[source/]<type>-<slug>-<YYYY-MM-DD>.<ext>`.
- Task-specific evidence may live in `tasks/<status>/<task>/evidence/`.

### archive/

- Purpose: cold storage for inactive or superseded material.
- Allowed: archived knowledge, research, tasks, shared resources, prompts, tests, session handoffs.
- Not allowed: active documents, duplicates, a second workspace.
- Structure: `archive/tasks/` for task dossiers; `archive/handoffs/` for session handoffs; optional `archive/<zone>/` for other archived documents.
- Path: `archive/tasks/<task-slug>/<task-slug>.md` for an archived task entry, `archive/tasks/<task-slug>/` for its artifacts, `archive/handoffs/<original-name>`, or `archive/<zone>/<original-name>`.
- Record the reason and the replacement.

## 6. Folder policy

- Start flat.
- Create a topic folder when a group has at least five documents or three artifacts, or is expected to grow.
- Maximum depth: three levels below `.zen/` for most zones; four for task subfolders.
- Do not use dates, statuses, or tool names as folder names.
- Do not create empty folders.
- Register every new folder in this index or a parent index; task folders are registered in `TASKS.md`.
- If a folder falls below three files after cleanup, consider flattening it, except a task folder, which always keeps its entry document.

### Optional topic menu

This is a menu, not a required tree:

```text
knowledge/
├── onboarding/
├── domain/
├── architecture/
├── flows/
├── subsystems/
├── runtime/
├── security/
├── testing/
├── design/
├── risks/
└── decisions/

research/
├── audits/
├── reviews/
├── incidents/
├── experiments/
├── benchmarks/
└── <initiative>/

shared/
├── environments/
├── build/
├── testing/
├── prompts/
├── assets/
└── access/

evidence/
├── logs/
├── traces/
├── transcripts/
├── captures/
└── datasets/
```

## 7. Naming grammar

| Artifact         | Grammar                                               | Example                              |
| ---------------- | ----------------------------------------------------- | ------------------------------------ |
| Stable knowledge | `<type>-<slug>.md`                                    | `architecture-system-map.md`         |
| Research         | `<type>-<slug>-<YYYY-MM-DD>.md`                       | `audit-performance-2026-11-22.md`    |
| Task entry       | `<task-slug>.md` inside `tasks/<status>/<task-slug>/` | `database-design/database-design.md` |
| Task document    | `<type>-<slug>-<YYYY-MM-DD>.md`                       | `plan-implementation-2026-11-22.md`  |
| Shared resource  | `<type>-<scope>.md`                                   | `build-android.md`                   |
| Evidence         | `<type>-<slug>-<YYYY-MM-DD>.<ext>`                    | `trace-checkout-2026-11-22.json.gz`  |
| Archive          | keep the original name                                | `audit-performance-2026-11-22.md`    |

Rules:

- Folder and task slugs: lowercase kebab-case nouns; no dates or statuses.
- Do not use `final`, `new`, `v2`, `copy`, or `backup`.
- Use ISO dates with hyphens.

## 8. README policy

Allowed:

- `.zen/README.md` — always.
- Up to three area READMEs (`knowledge/`, `research/`, `shared/`) — only when the area has more than ten documents or needs a quick-reference index.
- `tasks/README.md` — optional; create it when the task lifecycle needs a dedicated page or the project has more than five tasks.

Task folders do not use `README.md`. Their entry document is `<task-slug>.md` and is not counted as a README.

Not allowed:

- READMEs in leaf folders such as `assets/`, `logs/`, `reports/`, `handoffs/`, `flows/`, or `incidents/`.
- READMEs for collections with fewer than ten documents.
- READMEs whose only content is a short link list.

If a README would be shorter than ten lines or duplicate this index, do not create it. Update this index or the parent index instead.

### 8.1. Language policy

- Root files (`README.md`, `AGENTS.md`, `INDEX.md`, `TASKS.md`, `TEMPLATES.md`) and every `README.md` are written in English.
- Core content documents inside zones, including task entry documents, use Vietnamese by default.
- Keep frontmatter keys, fixed vocabulary (`status`, `type`, dates, IDs), file names, folder names, identifiers, commands, paths, and code in English. Free-text values such as `title` and `next_action` follow the document language.
- Keep technical terms in English inside Vietnamese prose.
- Do not translate evidence or archive content. Add an English note if context is needed.
- A `README_VI.md` companion is optional and only for entry points that need it. It does not replace the English README.

## 9. Minimal frontmatter

Common:

```yaml
title: ...
type: knowledge | research | task | shared | evidence | archive
status: active | pending | done | deprecated | superseded | archived
updated: YYYY-MM-DD
```

Optional:

- `last_verified` for volatile operational documents.
- `date` for research.
- `confidence` for research.
- `next_action` and `blockers` for tasks.
- `risk` for tasks: `low`, `medium`, or `high` (optional; it does not create a workflow).
- `superseded_by` for archive.
- `related` for cross-links.

## 10. Review checklist

- [ ] The artifact is in the correct zone.
- [ ] One canonical home; no duplicate.
- [ ] The filename follows the grammar.
- [ ] Frontmatter is present and minimal.
- [ ] Material claims are classified or marked unknown.
- [ ] Missing capabilities and unknowns are recorded.
- [ ] Completion proof is claim-matched, or `not run` is explicit.
- [ ] New folders are registered, including task folders in `TASKS.md`.
- [ ] README policy is respected.
- [ ] Every task folder uses `<task-slug>.md` as its entry document.
- [ ] Links resolve.
- [ ] No secrets or personal data.
- [ ] Task status and `TASKS.md` agree.
- [ ] Optional templates, skills, and tools were explicit-only.
