import { describe, expect, it } from "vitest";
import {
  allTags,
  diffRuns,
  filterRows,
  loadRunFromUrl,
  MAX_CASES,
  parseRun,
  RunError,
  sampleBase,
  sampleHead,
} from "../src/runs";

const c = (id: string, extra: object = {}) => ({
  id,
  passed: true,
  score: 1,
  cost: 1,
  latencyMs: 10,
  ...extra,
});
const run = (cases: unknown[]) => JSON.stringify({ name: "r", cases });

function code(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    return (e as RunError).code;
  }
  return "none";
}

describe("parseRun", () => {
  it("parses samples", () => {
    expect(parseRun(sampleBase).cases).toHaveLength(4);
  });
  it("rejects bad input", () => {
    expect(code(() => parseRun("{"))).toBe("invalid_json");
    expect(code(() => parseRun("[]"))).toBe("invalid_schema");
    expect(code(() => parseRun("{}"))).toBe("invalid_schema");
    expect(code(() => parseRun('{"name":"a"}'))).toBe("invalid_schema");
    expect(code(() => parseRun("x".repeat(2_000_001)))).toBe("too_large");
    expect(
      code(() => parseRun(JSON.stringify({ name: "a", cases: new Array(MAX_CASES + 1).fill(1) }))),
    ).toBe("too_many_cases");
    expect(code(() => parseRun(run([1])))).toBe("invalid_schema");
    expect(code(() => parseRun(run([{ ...c("") }])))).toBe("invalid_schema");
    expect(code(() => parseRun(run([c("a"), c("a")])))).toBe("duplicate_id");
    expect(code(() => parseRun(run([c("a", { passed: 1 })])))).toBe("invalid_schema");
    expect(code(() => parseRun(run([c("a", { score: "x" })])))).toBe("invalid_schema");
    expect(code(() => parseRun(run([c("a", { cost: -1 })])))).toBe("invalid_schema");
    expect(code(() => parseRun(run([c("a", { latencyMs: -1 })])))).toBe("invalid_schema");
    expect(code(() => parseRun(run([c("a", { tags: [1] })])))).toBe("invalid_schema");
    expect(code(() => parseRun(run([c("a", { tags: "x" })])))).toBe("invalid_schema");
  });
  it("limits message length", () => {
    expect(new RunError("x", "a".repeat(500)).message.length).toBe(200);
  });
});

describe("diffRuns", () => {
  const d = diffRuns(parseRun(sampleBase), parseRun(sampleHead));
  it("classifies", () => {
    const s = Object.fromEntries(d.rows.map((r) => [r.id, r.status]));
    expect(s).toEqual({
      "greet-1": "improved",
      "sum-1": "unchanged",
      "code-1": "regressed",
      "old-1": "removed",
      "new-1": "new",
    });
    expect(d.counts.improved).toBe(1);
  });
  it("computes deltas", () => {
    expect(d.costDelta).toBeCloseTo(0.004, 6);
    expect(d.latencyDelta).toBe(600);
  });
  it("treats new and removed cases as deltas from zero", () => {
    const x = diffRuns(parseRun(run([c("a")])), parseRun(run([c("b", { cost: 3, latencyMs: 5 })])));
    expect(x.costDelta).toBe(2);
    expect(x.latencyDelta).toBe(-5);
  });
  it("pass flip wins over opposite score change", () => {
    const a = parseRun(run([c("a", { passed: false, score: 0.9 })]));
    const b = parseRun(run([c("a", { passed: true, score: 0.1 })]));
    expect(diffRuns(a, b).rows[0]?.status).toBe("improved");
  });
  it("rejects non-finite numbers and handles proto ids", () => {
    expect(
      code(() =>
        parseRun(
          '{"name":"a","cases":[{"id":"a","passed":true,"score":1e999,"cost":1,"latencyMs":1}]}',
        ),
      ),
    ).toBe("invalid_schema");
    const r = parseRun(run([c("__proto__")]));
    expect(diffRuns(r, r).rows[0]?.status).toBe("unchanged");
  });
  it("uses score when pass state equal", () => {
    const a = parseRun(run([c("a", { score: 0.5 }), c("b", { score: 0.5 })]));
    const b = parseRun(run([c("a", { score: 0.6 }), c("b", { score: 0.4 })]));
    expect(diffRuns(a, b).rows.map((r) => r.status)).toEqual(["improved", "regressed"]);
  });
});

describe("filters", () => {
  const d = diffRuns(parseRun(sampleBase), parseRun(sampleHead));
  it("filters by status, tag, text", () => {
    expect(filterRows(d.rows, { statuses: [], tag: "", search: "" })).toHaveLength(5);
    expect(filterRows(d.rows, { statuses: ["new", "removed"], tag: "", search: "" })).toHaveLength(
      2,
    );
    expect(filterRows(d.rows, { statuses: [], tag: "code", search: "" })).toHaveLength(1);
    expect(filterRows(d.rows, { statuses: [], tag: "", search: " SUM" })).toHaveLength(1);
    expect(filterRows(d.rows, { statuses: ["new"], tag: "code", search: "" })).toHaveLength(0);
  });
  it("lists tags", () => {
    expect(allTags(d.rows)).toEqual(["chat", "code", "new", "summary"]);
  });
});

describe("loadRunFromUrl", () => {
  it("loads", async () => {
    const f = (async () => new Response(sampleBase)) as unknown as typeof fetch;
    expect((await loadRunFromUrl("http://x", f)).name).toBe("prompt-v1");
  });
  it("errors", async () => {
    const bad = (async () => new Response("no", { status: 404 })) as unknown as typeof fetch;
    await expect(loadRunFromUrl("http://x", bad)).rejects.toMatchObject({ code: "fetch_failed" });
    const boom = (async () => {
      throw new Error("x");
    }) as unknown as typeof fetch;
    await expect(loadRunFromUrl("http://x", boom)).rejects.toMatchObject({ code: "fetch_failed" });
  });
});
