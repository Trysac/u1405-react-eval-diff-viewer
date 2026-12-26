/** Eval run model, validation and diff logic. */

export const MAX_RUN_BYTES = 2_000_000;
export const MAX_CASES = 5000;

/** Error with a stable machine-readable code. */
export class RunError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message.slice(0, 200));
    this.name = "RunError";
    this.code = code;
  }
}

export interface EvalCase {
  id: string;
  passed: boolean;
  score: number;
  cost: number;
  latencyMs: number;
  tags: string[];
}

export interface EvalRun {
  name: string;
  cases: EvalCase[];
}

export type Status = "improved" | "regressed" | "unchanged" | "new" | "removed";
export const STATUSES: readonly Status[] = ["improved", "regressed", "unchanged", "new", "removed"];

export interface DiffRow {
  id: string;
  status: Status;
  tags: string[];
  base: EvalCase | undefined;
  head: EvalCase | undefined;
  costDelta: number;
  latencyDelta: number;
}

export interface Diff {
  rows: DiffRow[];
  counts: Record<Status, number>;
  costDelta: number;
  latencyDelta: number;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function finite(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Parses and validates a run from JSON text. Throws RunError. */
export function parseRun(text: string): EvalRun {
  if (text.length > MAX_RUN_BYTES) throw new RunError("too_large", "Run file is too large");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new RunError("invalid_json", "File is not valid JSON");
  }
  if (!isObject(data)) throw new RunError("invalid_schema", "Run must be a JSON object");
  const name = data.name;
  if (typeof name !== "string" || name === "")
    throw new RunError("invalid_schema", "Run needs a name string");
  const raw = data.cases;
  if (!Array.isArray(raw)) throw new RunError("invalid_schema", "Run needs a cases array");
  if (raw.length > MAX_CASES) throw new RunError("too_many_cases", "Too many cases");
  const seen = new Set<string>();
  const cases: EvalCase[] = [];
  raw.forEach((c: unknown, i: number) => {
    if (!isObject(c)) throw new RunError("invalid_schema", `Case ${i} must be an object`);
    const { id, passed, score, cost, latencyMs, tags } = c;
    if (typeof id !== "string" || id === "")
      throw new RunError("invalid_schema", `Case ${i} needs an id`);
    if (seen.has(id)) throw new RunError("duplicate_id", `Duplicate case id ${id.slice(0, 50)}`);
    seen.add(id);
    if (typeof passed !== "boolean")
      throw new RunError("invalid_schema", `Case ${id.slice(0, 50)}: passed must be boolean`);
    if (!finite(score))
      throw new RunError("invalid_schema", `Case ${id.slice(0, 50)}: score must be a number`);
    if (!finite(cost) || cost < 0)
      throw new RunError("invalid_schema", `Case ${id.slice(0, 50)}: cost must be >= 0`);
    if (!finite(latencyMs) || latencyMs < 0)
      throw new RunError("invalid_schema", `Case ${id.slice(0, 50)}: latencyMs must be >= 0`);
    let t: string[] = [];
    if (tags !== undefined) {
      if (!Array.isArray(tags) || !tags.every((x) => typeof x === "string")) {
        throw new RunError("invalid_schema", `Case ${id.slice(0, 50)}: tags must be strings`);
      }
      t = tags as string[];
    }
    cases.push({ id, passed, score, cost, latencyMs, tags: t });
  });
  return { name, cases };
}

function classify(b: EvalCase, h: EvalCase): Status {
  if (b.passed !== h.passed) return h.passed ? "improved" : "regressed";
  if (h.score > b.score) return "improved";
  if (h.score < b.score) return "regressed";
  return "unchanged";
}

/** Compares a base run with a head run. */
export function diffRuns(base: EvalRun, head: EvalRun): Diff {
  const bm = new Map(base.cases.map((c) => [c.id, c]));
  const hm = new Map(head.cases.map((c) => [c.id, c]));
  const ids = [...new Set([...bm.keys(), ...hm.keys()])];
  const counts: Record<Status, number> = {
    improved: 0,
    regressed: 0,
    unchanged: 0,
    new: 0,
    removed: 0,
  };
  let costDelta = 0;
  let latencyDelta = 0;
  const rows = ids.map((id): DiffRow => {
    const b = bm.get(id);
    const h = hm.get(id);
    let status: Status;
    if (b && h) status = classify(b, h);
    else status = h ? "new" : "removed";
    const costD = (h?.cost ?? 0) - (b?.cost ?? 0);
    const latD = (h?.latencyMs ?? 0) - (b?.latencyMs ?? 0);
    counts[status] += 1;
    costDelta += costD;
    latencyDelta += latD;
    return {
      id,
      status,
      tags: [...new Set([...(b?.tags ?? []), ...(h?.tags ?? [])])],
      base: b,
      head: h,
      costDelta: costD,
      latencyDelta: latD,
    };
  });
  return { rows, counts, costDelta, latencyDelta };
}

export interface Filters {
  statuses: Status[];
  tag: string;
  search: string;
}

/** Applies status, tag and text filters; empty statuses means all. */
export function filterRows(rows: DiffRow[], f: Filters): DiffRow[] {
  const q = f.search.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (f.statuses.length === 0 || f.statuses.includes(r.status)) &&
      (f.tag === "" || r.tags.includes(f.tag)) &&
      (q === "" || r.id.toLowerCase().includes(q)),
  );
}

/** Sorted unique tags of the rows. */
export function allTags(rows: DiffRow[]): string[] {
  return [...new Set(rows.flatMap((r) => r.tags))].sort();
}

/** Loads a run from a URL using the given fetch. Throws RunError. */
export async function loadRunFromUrl(
  url: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs = 10_000,
): Promise<EvalRun> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let res: Response;
    try {
      res = await fetchFn(url, { signal: ctrl.signal });
    } catch {
      throw new RunError("fetch_failed", "Could not fetch the URL");
    }
    if (!res.ok) throw new RunError("fetch_failed", `Fetch failed with status ${res.status}`);
    const len = Number(res.headers.get("content-length"));
    if (len > MAX_RUN_BYTES) throw new RunError("too_large", "Run file is too large");
    try {
      return parseRun(await res.text());
    } catch (e) {
      if (e instanceof RunError) throw e;
      throw new RunError("fetch_failed", "Could not read the response");
    }
  } finally {
    clearTimeout(timer);
  }
}

export const sampleBase = JSON.stringify({
  name: "prompt-v1",
  cases: [
    { id: "greet-1", passed: false, score: 0.4, cost: 0.002, latencyMs: 900, tags: ["chat"] },
    { id: "sum-1", passed: true, score: 0.9, cost: 0.004, latencyMs: 1200, tags: ["summary"] },
    { id: "code-1", passed: true, score: 0.8, cost: 0.006, latencyMs: 2000, tags: ["code"] },
    { id: "old-1", passed: true, score: 0.7, cost: 0.001, latencyMs: 500, tags: ["chat"] },
  ],
});

export const sampleHead = JSON.stringify({
  name: "prompt-v2",
  cases: [
    { id: "greet-1", passed: true, score: 0.9, cost: 0.003, latencyMs: 800, tags: ["chat"] },
    { id: "sum-1", passed: true, score: 0.9, cost: 0.004, latencyMs: 1100, tags: ["summary"] },
    { id: "code-1", passed: false, score: 0.3, cost: 0.008, latencyMs: 2600, tags: ["code"] },
    { id: "new-1", passed: true, score: 1, cost: 0.002, latencyMs: 700, tags: ["chat", "new"] },
  ],
});
