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

- Each page route under `apps/web/src/app` should have a `*-view.tsx` client wrapper (for example `guest-menu-view.tsx`, `orders-view.tsx`, `kitchen-view.tsx`) that composes the page and owns the `'use client'` boundary. Keep the view short and focused on state wiring and composition instead of dense UI markup or heavy logic; split distinct UI or logic into child components under the page's `_components` directory.
- Child components under a page's `_components` directory may contain their own state, effects, queries, mutations, and event handlers directly. Do not extract a new hook into `apps/web/src/hooks` solely because one component has logic; extract reusable logic only when it is genuinely shared or the component becomes hard to read.
- `'use client'` should normally be declared only at the client boundary (the page's view wrapper). Child components imported by that client view do not need their own directive. Keep the directive on a child component only when that file is also imported directly by a server component or otherwise needs its own client boundary.
- Do not define helper or utility functions inside React and Next.js component files (page, layout, shared, and global components) unless the function is genuinely specific to that component and used only within it.
- If a helper or utility function is reusable or used in more than one place, move it to `apps/web/src/lib` or `apps/web/src/lib/utils` instead of duplicating it across files.
- `apps/web/src/hooks` is only for custom React hooks genuinely used in multiple places or by shared/global components (for example `use-confirm.tsx`, `use-order-realtime.ts`, `use-media-query.ts`). A hook used by only one page belongs in that page's `hooks` directory (for example `apps/web/src/app/manage/orders/hooks`). Do not place hooks in `lib/utils`.
- Helper functions that remain inside a component file are not components and still follow the root TypeScript style arrow-function rule.

## shadcn/ui

- `apps/web/src/components/ui` is a customized port, not upstream shadcn/ui. Use the shadcn CLI read-only (`info`, `docs`, `view`, `add --dry-run`, `add --diff`); never run `add`, `apply`, `init --preset` or `--overwrite` without explicit approval.
- When working with shadcn/ui, consider using the project skill at `.agents/skills/shadcn/SKILL.md` in addition to the guardrail above.
