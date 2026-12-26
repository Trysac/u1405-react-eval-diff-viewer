# react-eval-diff-viewer

[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/Trysac/u1405-react-eval-diff-viewer/actions/workflows/ci.yml/badge.svg)](https://github.com/Trysac/u1405-react-eval-diff-viewer/actions/workflows/ci.yml)

React viewer that compares two eval runs side by side: improved and regressed cases, cost, latency and filters.

Live demo: published to GitHub Pages from `main` by `.github/workflows/pages.yml`.

## Problem

After changing a prompt or model, teams need to see which eval cases got better or worse. Raw JSON diffs hide this. This static viewer loads two eval run files and shows cases side by side with status change, cost and latency deltas and filters.

## Usage

Load a base and a head run by file drop, file picker or URL, or press **Load sample runs**. Each case is marked improved, regressed, unchanged, new or removed (pass flip decides first, then score), with summary counts and cost and latency deltas. Filter by status, tag and text search.

The app is a static page with no install step beyond the development setup below. The diff logic is exported from `src/runs.ts`:

```ts
import { diffRuns, filterRows, parseRun, sampleBase, sampleHead } from "./src/runs";

const base = parseRun(sampleBase);
const head = parseRun(sampleHead);
const diff = diffRuns(base, head);
console.log(diff.counts, diff.costDelta, diff.latencyDelta);
const regressed = filterRows(diff.rows, { statuses: ["regressed"], tag: "", search: "" });
console.log(regressed.map((r) => r.id));
```

## Public API

- `parseRun(text: string): EvalRun` validates JSON text with a `name` string and a `cases` array. Each case needs a unique non-empty string `id`, a boolean `passed`, a finite numeric `score`, and finite `cost` and `latencyMs` of at least 0. `tags` is optional and must be an array of strings. Throws `RunError`.
- `diffRuns(base, head): Diff` returns rows, status counts, and total cost and latency deltas. Cases present in only one run are `new` or `removed` and count as deltas from zero.
- `filterRows(rows, { statuses, tag, search })` applies filters; an empty `statuses` array means all statuses. Search is a case-insensitive substring match on the case id.
- `allTags(rows)` returns the sorted unique tags.
- `loadRunFromUrl(url, fetchFn?, timeoutMs?)` fetches and parses a run with a 10 second default timeout.
- `RunError` carries a `code`: `too_large`, `invalid_json`, `invalid_schema`, `too_many_cases`, `duplicate_id` or `fetch_failed`.

Limits: input text and file size are capped at 2,000,000 bytes (`MAX_RUN_BYTES`); a run may contain at most 5,000 cases (`MAX_CASES`). Error messages are truncated to 200 characters.

Status rule: a pass flip decides first (passing head is `improved`, failing head is `regressed`); otherwise a higher score is `improved`, a lower score is `regressed`, and equal scores are `unchanged`.

## Why not a raw JSON diff

A generic text or JSON diff shows every changed field, including cost and latency noise, without classifying each eval case as improved or regressed. This viewer applies a fixed pass and score rule per case and summarises the result.

## Security

See [docs/SECURITY.md](docs/SECURITY.md) for the threat model and limits.

## How to verify

```sh
npm ci
npm run check
npm test
npm run e2e
```

## Development

```sh
npm install
npx playwright install chromium   # browser for the end-to-end, accessibility and Lighthouse gates
npm run dev                       # local server with hot reload
npm run check                     # every gate
```

Requires Node.js 22.12 or newer. See [AGENTS.md](AGENTS.md) for the full command list and [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow.

## License

[MIT](LICENSE) © 2026 Miguel Gomez
