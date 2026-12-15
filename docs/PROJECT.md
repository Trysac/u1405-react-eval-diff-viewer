# Project record: react-eval-diff-viewer

## Objective

Provide a static, client-side viewer that loads two eval run JSON files and shows which cases improved, regressed, stayed unchanged, are new or were removed, together with cost and latency deltas. The intended users are people who change a prompt or model and need to review eval results case by case.

## Scope

In scope:

- Loading two runs by file drop, file picker or URL, with schema validation and clear error messages.
- Side-by-side case list with status classification and summary counts.
- Per-case and total cost and latency deltas.
- Filters by status, tag and case id text search.
- Bundled sample runs for a demo.

Out of scope:

- Running evals or calling any model or remote service.
- Storing runs, accounts or sharing of results.
- Editing runs or exporting diffs.
- Server-side rendering or a backend.

## Timeline

| Date | Milestone |
|---|---|
| 2026 | Repository created from the factory web-app template. |

## Effort metrics

Measured values only. Leave "pending measurement" until a real figure is recorded; never estimate here.

| Metric | Value | Source |
|---|---|---|
| Tokens (input / output) | 210580 / 23513 | factory ledger |
| Hours (human) | pending measurement | time log |
| Cost (USD) | 0.2538 | factory ledger |

## Factory run u1405 (measured from API usage)

| Date (UTC) | Phase | Model | Batch | Input | Output | Cache write | Cache read | Cost (USD) |
|---|---|---|---|---|---|---|---|---|
| 2026-12-15 | generation | claude-sonnet-5-5 | yes | 875 | 10430 | 6888 | 0 | 0.0668 |
| 2026-12-15 | fix-1 | claude-sonnet-5-5 | yes | 20 | 1741 | 23726 | 68112 | 0.0596 |
| 2026-12-15 | audit | claude-sonnet-5-5 | yes | 10 | 1418 | 24658 | 48650 | 0.0588 |
| 2026-12-15 | fix-2 | claude-sonnet-5-5 | yes | 18 | 4390 | 20308 | 75578 | 0.0664 |
| 2026-12-15 | docs | claude-haiku-5-5 | yes | 17317 | 5534 | 0 | 0 | 0.0022 |

Total: $0.2538. Prices: Anthropic list prices. Providers serve the current version of each model id, so the date tells which version answered; versions, launch stages and price sources per line are in the factory's model register (docs/MODELS.md).

### Run summary

| Field | Value |
|---|---|
| Configuration | config-2 |
| Generation model | claude-sonnet-5-5 |
| Generation effort | low |
| Fix rounds | 2 |
| Elapsed (queue to ready) | 60.6 min |

| Round | Gate results |
|---|---|
| 0 | lint+format ok, types failed |
| 1 | lint+format ok, types ok, tests ok, build ok, e2e ok, accessibility ok, lighthouse ok, docs ok, secrets ok, audit ok |
| 2 | lint+format ok, types ok, tests ok, build ok, e2e ok, accessibility ok, lighthouse ok, docs ok, secrets ok, audit ok |
