# Web App

Repository-wide rules live in the project root `AGENTS.md`.

## shadcn/ui

- `apps/web/src/components/ui` is a customized port, not upstream shadcn/ui. Use the shadcn CLI read-only (`info`, `docs`, `view`, `add --dry-run`, `add --diff`); never run `add`, `apply`, `init --preset` or `--overwrite` without explicit approval.
- When working with shadcn/ui, consider using the project skill at `.agents/skills/shadcn/SKILL.md` in addition to the guardrail above.
