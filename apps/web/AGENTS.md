# Web App

Repository-wide rules live in the project root `AGENTS.md`.

## Components

- These component conventions do not apply to the customized shadcn/ui primitives in `apps/web/src/components/ui`; keep that directory consistent with its existing shadcn/ui patterns and the guardrail below.
- React and Next.js components (page, layout, shared, and global components outside `apps/web/src/components/ui`) use a named default-exported `function` declaration instead of an arrow function. Declare a props interface named `<ComponentName>Props` when the component takes props:

```tsx
interface ReactComponentProps {
  styles: string
}

export default function ReactComponent({ styles }: ReactComponentProps) {
  return <div>React Component</div>
}
```

- Do not define helper or utility functions inside React and Next.js component files (page, layout, shared, and global components) unless the function is genuinely specific to that component and used only within it.
- If a helper or utility function is reusable or used in more than one place, move it to `apps/web/src/lib` or `apps/web/src/lib/utils` instead of duplicating it across files.
- Reusable custom React hooks belong in `apps/web/src/hooks` (for example `apps/web/src/hooks/use-media-query.ts`), not inside component files or `lib/utils`.
- Helper functions that remain inside a component file are not components and still follow the root TypeScript style arrow-function rule.

## shadcn/ui

- `apps/web/src/components/ui` is a customized port, not upstream shadcn/ui. Use the shadcn CLI read-only (`info`, `docs`, `view`, `add --dry-run`, `add --diff`); never run `add`, `apply`, `init --preset` or `--overwrite` without explicit approval.
- When working with shadcn/ui, consider using the project skill at `.agents/skills/shadcn/SKILL.md` in addition to the guardrail above.
