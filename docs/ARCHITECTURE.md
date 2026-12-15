# Architecture

## Overview

`@trysac/react-eval-diff-viewer` is a client-side web app built with Vite, React and TypeScript, served as static files. It loads two eval run JSON files, validates them, diffs them case by case and shows the result with filters.

## Modules

| Module | Responsibility |
|---|---|
| `src/main.tsx` | Mounts the app into `#root` in `index.html`. |
| `src/App.tsx` | The page: run loaders (file drop, file picker, URL), summary, filters and case table. |
| `src/runs.ts` | Run model, validation (`parseRun`), diff (`diffRuns`), filters, tag listing, URL loading and bundled sample runs. |
| `src/greet.ts` | Small pure greeting helper with its own test. |

## Boundaries

- Static front end only: no server, no secrets. Everything in the bundle is public.
- The only runtime dependencies are React and React DOM; see [STACK.md](STACK.md).
- Sample runs are embedded as strings in `src/runs.ts`, so the build needs no extra assets.

## Build and distribution

`npm run build` writes the production bundle to `dist/`. The gates build with the base path `/`; the Pages workflow builds with `BASE_PATH=/<repository>/` and deploys `dist/` as the live demo.

## Decisions

Architectural decisions are recorded in [decisions/](decisions/), starting with [0001](decisions/0001-record-architecture-decisions.md).
