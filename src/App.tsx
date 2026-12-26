import { type ChangeEvent, type DragEvent, useId, useMemo, useRef, useState } from "react";
import {
  allTags,
  diffRuns,
  type EvalRun,
  filterRows,
  loadRunFromUrl,
  MAX_RUN_BYTES,
  parseRun,
  RunError,
  STATUSES,
  type Status,
  sampleBase,
  sampleHead,
} from "./runs";

type Slot = "base" | "head";

function fmt(n: number, digits: number): string {
  return `${n > 0 ? "+" : ""}${n.toFixed(digits)}`;
}

function errText(e: unknown): string {
  return e instanceof RunError ? e.message : "Unexpected error";
}

function Loader({
  slot,
  label,
  onRun,
  onError,
}: {
  slot: Slot;
  label: string;
  onRun: (s: Slot, r: EvalRun) => void;
  onError: (m: string) => void;
}) {
  const id = useId();
  const [url, setUrl] = useState("");
  const latest = useRef(0);
  async function fromText(text: string) {
    try {
      onRun(slot, parseRun(text));
    } catch (e) {
      onError(`${label}: ${errText(e)}`);
    }
  }
  async function fromFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_RUN_BYTES) {
      onError(`${label}: Run file is too large`);
      return;
    }
    await fromText(await file.text());
  }
  async function fromUrl() {
    const ticket = ++latest.current;
    try {
      const run = await loadRunFromUrl(url);
      if (ticket === latest.current) onRun(slot, run);
    } catch (e) {
      if (ticket === latest.current) onError(`${label}: ${errText(e)}`);
    }
  }
  return (
    <fieldset
      onDragOver={(e: DragEvent) => e.preventDefault()}
      onDrop={(e: DragEvent) => {
        e.preventDefault();
        void fromFile(e.dataTransfer.files[0]);
      }}
    >
      <legend>{label}</legend>
      <label htmlFor={`${id}-f`}>{label} file</label>
      <input
        id={`${id}-f`}
        type="file"
        accept="application/json,.json"
        onChange={(e: ChangeEvent<HTMLInputElement>) => void fromFile(e.target.files?.[0])}
      />
      <label htmlFor={`${id}-u`}>{label} URL</label>
      <input id={`${id}-u`} type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
      <button type="button" onClick={() => void fromUrl()}>
        Load {label} URL
      </button>
    </fieldset>
  );
}

/** Eval run diff viewer. */
export function App() {
  const [base, setBase] = useState<EvalRun | undefined>();
  const [head, setHead] = useState<EvalRun | undefined>();
  const [error, setError] = useState("");
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [tag, setTag] = useState("");
  const [search, setSearch] = useState("");
  const searchId = useId();
  const tagId = useId();

  const diff = useMemo(() => (base && head ? diffRuns(base, head) : undefined), [base, head]);
  const rows = useMemo(
    () => (diff ? filterRows(diff.rows, { statuses, tag, search }) : []),
    [diff, statuses, tag, search],
  );
  const tags = useMemo(() => (diff ? allTags(diff.rows) : []), [diff]);

  function onRun(slot: Slot, run: EvalRun) {
    setError("");
    if (slot === "base") setBase(run);
    else setHead(run);
  }
  function loadSamples() {
    setError("");
    setBase(parseRun(sampleBase));
    setHead(parseRun(sampleHead));
  }
  function toggle(s: Status) {
    setStatuses((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  }

  return (
    <main className="app">
      <h1>react-eval-diff-viewer</h1>
      <p>
        React viewer that compares two eval runs side by side: improved and regressed cases, cost,
        latency and filters
      </p>
      <Loader slot="base" label="Base run" onRun={onRun} onError={setError} />
      <Loader slot="head" label="Head run" onRun={onRun} onError={setError} />
      <button type="button" onClick={loadSamples}>
        Load sample runs
      </button>
      <p role="alert">{error}</p>
      {diff ? (
        <section aria-label="Comparison">
          <h2>
            {base?.name} vs {head?.name}
          </h2>
          <ul aria-label="Summary">
            {STATUSES.map((s) => (
              <li key={s}>
                {s}: {diff.counts[s]}
              </li>
            ))}
          </ul>
          <p role="status">
            Total cost delta: {fmt(diff.costDelta, 4)} | Total latency delta:{" "}
            {fmt(diff.latencyDelta, 0)} ms
          </p>
          <fieldset>
            <legend>Status filter</legend>
            {STATUSES.map((s) => (
              <label key={s}>
                <input type="checkbox" checked={statuses.includes(s)} onChange={() => toggle(s)} />{" "}
                {s}
              </label>
            ))}
          </fieldset>
          <label htmlFor={tagId}>Tag</label>
          <select id={tagId} value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">All</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <label htmlFor={searchId}>Search</label>
          <input
            id={searchId}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <table>
            <caption>Cases</caption>
            <thead>
              <tr>
                <th>Case</th>
                <th>Status</th>
                <th>Base</th>
                <th>Head</th>
                <th>Cost delta</th>
                <th>Latency delta</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td>{r.status}</td>
                  <td>{r.base ? `${r.base.passed ? "pass" : "fail"} ${r.base.score}` : "-"}</td>
                  <td>{r.head ? `${r.head.passed ? "pass" : "fail"} ${r.head.score}` : "-"}</td>
                  <td>{fmt(r.costDelta, 4)}</td>
                  <td>{fmt(r.latencyDelta, 0)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <p>Load two runs to compare them.</p>
      )}
    </main>
  );
}
