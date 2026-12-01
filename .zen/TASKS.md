# Task Dashboard

This file is the dashboard for active and pending work. The task entry under `tasks/<status>/` is the source of detail; this file is a one-line summary.

This is a state table, not a catalog. Keep one task per row and point readers to the status directory, not to individual task files. Do not add links to knowledge, research, or shared documents here; those belong in the task entry.

A task is done only when claim-matched proof is linked, or `not run` is stated explicitly.

## Status definitions

| Status       | Meaning                                                                    | Next action? |
| ------------ | -------------------------------------------------------------------------- | ------------ |
| `active`     | Work is in progress and has a clear next action.                           | Yes          |
| `pending`    | Work is blocked or waiting for a decision, approval, device, or merge.     | No, waiting  |
| `done`       | The goal is met and verification is recorded.                              | No           |
| `deprecated` | The approach was replaced or abandoned; kept for rationale.                | No           |
| `archived`   | Cold storage; no active document depends on it. Moved to `archive/tasks/`. | No           |

Do not create a separate `working/` folder. Use `active` and record progress in the task entry under `tasks/active/`.

## Active

| ID                | Task                            | Status | Updated    | Next action                         |
| ----------------- | ------------------------------- | ------ | ---------- | ----------------------------------- |
| database-design | Database schema design | active | 2026-12-02 | Review revised schema and diagrams |

## Pending

| ID  | Task | Status | Updated | Blockers |
| --- | ---- | ------ | ------- | -------- |
| business-analysis | Business analysis documentation | pending | 2026-12-02 | Owner review of the five knowledge documents |
| public-release | Public release preparation | pending | 2026-12-02 | Paused for higher-priority business tasks; README, LICENSE and .gitignore not created |

Find a task entry by its ID under `tasks/active/` or `tasks/pending/`. The status column tells you which directory to use.

## Done and deprecated

Move completed or replaced task dossiers to `tasks/done/` or `tasks/deprecated/`. Do not catalog closed tasks here; keep them in their status folders.

## Archived

Archived task dossiers live in `archive/tasks/`. They are not listed here.

## Status transitions

| From                   | To           | Condition                                                         |
| ---------------------- | ------------ | ----------------------------------------------------------------- |
| `active`               | `pending`    | A blocker prevents progress. Record it in the task entry.         |
| `pending`              | `active`     | The blocker is resolved.                                          |
| `active`               | `done`       | The goal is met and verification evidence is linked.              |
| `done`                 | `deprecated` | A newer approach replaces the outcome.                            |
| `done` or `deprecated` | `archived`   | The dossier is no longer referenced. Move it to `archive/tasks/`. |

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
- [ ] This dashboard is updated.
