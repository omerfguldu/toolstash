# Toolstash

Personal developer toolkit for one user. No SEO, ads or analytics. Deployed on Vercel.
Vite, React, TypeScript, Tailwind v4, shadcn/ui on Base UI, CodeMirror 6.

## Commands

- `npm run dev` / `npm run build` / `npm run preview`
- `npm run check`: lint (Oxlint), format check (Oxfmt), types, tests. Run before calling work done.
- `npm run format` to fix formatting. Tests use `node --test`, no test framework.
- `oxfmt` is pinned to 0.76.0: 0.77 to 0.84 crash at random on Windows. Before upgrading, run
  `npm run format` and `npm run check` many times in a row.

## Layout

- `src/tools/registry.ts`: every tool. `src/tools/<id>/`: everything that belongs to one tool.
- `src/app/`: shell (sidebar, phone top bar, command palette, settings, preferences, router).
- `src/components/`, `src/hooks/`, `src/lib/`: what tools share (two-pane layout, editors, status bar,
  paste and file drop via `useIncoming`). Reuse these before writing a new one.
- `src/components/ui/`: shadcn components, **edited to match DESIGN.md**. Never re-add with
  `--overwrite`; preview upstream changes with `npx shadcn@latest add <name> --diff`.

## Adding a tool

1. Create `src/tools/<id>/<Name>Tool.tsx` with a default export taking `ToolProps`, and its own
   `strings.ts` (English and Turkish).
2. Add an entry to `src/tools/registry.ts` (id, path, category, icon, name, lazy `load`).
   Sidebar, palette, address and pinning follow from that.
3. Palette commands: `useToolCommands("<id>", ...)`.
4. The tool stays mounted when hidden: window or document listeners only while `active`.
   Every tool calls `useIncoming`, or a dropped file would replace the page.
5. Use one of the screen templates in DESIGN.md: two-pane, file convert, request and result, compare.
   Start with `Toolbar`, which also shows the tool's name.
6. Keep the logic free of the DOM, test it with `*.test.ts` (relative imports with `.ts`),
   and move heavy work to a worker.

## Rules

- `DESIGN.md` is the source of truth for anything visual. Missing something? Add it there first.
- Motion matters to the owner. Build every new screen or component with its motion (DESIGN.md, Motion);
  nothing should snap into place.
- Every visible string exists in English and Turkish. Turkish must not truncate.
- Files and pasted content stay in the browser. A tool that needs a server must say so on screen,
  and the app needs access protection before the first server function ships.
- Ask before adding a dependency.
- Do not touch the `legacy-v1` tag.
