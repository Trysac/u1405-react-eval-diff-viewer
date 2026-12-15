# Pure diff logic with embedded sample runs

Status: accepted (generated, pending human review)

## Context

The viewer must compare two eval runs in a static site with no backend.

## Decision

Keep validation, diffing and filtering in a pure src/runs.ts module with a typed RunError; the React app only renders. Sample runs are embedded as strings so the static build needs no extra assets.

## Consequences

Logic is easily unit tested and size limited; samples are not separate JSON files; no extra dependencies.
