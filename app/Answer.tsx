"use client";

import { useEffect, useRef } from "react";
import { columnKind, format, humanize, isSigned } from "@/lib/format";
import { Chart } from "./Chart";
import { Checks, SqlBlock } from "./Query";

export type Result = { status?: number; sql?: string | null; columns?: string[]; rows?: unknown[][]; warnings?: string[]; error?: string; guardrail?: string | null; attempts?: number };

const BLOCKS = new Set(["comment", "multi_statement", "not_select", "forbidden_schema", "forbidden_function"]);

/** What to call a result that has no rows to show. */
function problem(r: Result): { title: string; tone: "stop" | "wait"; retry: boolean } {
  if (r.guardrail && BLOCKS.has(r.guardrail)) return { title: "Blocked by a guardrail", tone: "stop", retry: false };
  if (r.guardrail === "unanswerable") return { title: "Can't answer that one", tone: "stop", retry: false };
  if (r.guardrail === "postgres") return { title: "The database couldn't run it", tone: "stop", retry: true };
  if (r.guardrail) return { title: "Couldn't write a valid query", tone: "stop", retry: true };
  if (r.status === 429) return { title: "Slow down for a minute", tone: "wait", retry: true };
  if (r.status === 400) return { title: "That question didn't go through", tone: "stop", retry: false };
  return { title: "Something went wrong", tone: "stop", retry: true };
}

export function Answer({ asked, loading, result, onRetry }: { asked: string; loading: boolean; result: Result | null; onRetry: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // The control that was clicked is gone, so move keyboard and screen-reader focus to the question.
  useEffect(() => { if (loading) heading.current?.focus({ preventScroll: true }); }, [loading]);

  return (
    <article className="answer" aria-busy={loading}>
      <h1 ref={heading} tabIndex={-1}>{asked}</h1>
      <div role="status" className="meta">
        {loading ? "Writing the SQL, checking it, then running it." : result && <Meta result={result} />}
      </div>
      {loading ? <Loading /> : result && <Body result={result} onRetry={onRetry} />}
    </article>
  );
}

function Loading() {
  return (
    <div className="answer-grid">
      <div className="panel" aria-hidden="true">
        <div className="progress" />
        <div className="ghost"><i style={{ height: "46%" }} /><i style={{ height: "62%" }} /><i style={{ height: "54%" }} /><i style={{ height: "78%" }} /><i style={{ height: "70%" }} /><i style={{ height: "92%" }} /></div>
      </div>
      <aside className="rail"><Checks waiting /></aside>
    </div>
  );
}

function Meta({ result }: { result: Result }) {
  const retries = (result.attempts ?? 1) - 1;
  const fixed = result.warnings?.some((w) => w.startsWith("Fixed after"));
  return (
    <>
      {result.rows && <span>{result.rows.length} row{result.rows.length === 1 ? "" : "s"} · passed guardrails</span>}
      {result.error && result.guardrail && <span>Guardrail: {result.guardrail.replace(/_/g, " ")}</span>}
      {fixed && <span>Self-corrected after {retries} retr{retries === 1 ? "y" : "ies"}</span>}
    </>
  );
}

function Body({ result, onRetry }: { result: Result; onRetry: () => void }) {
  const { sql, columns, rows, error, guardrail } = result;
  const warnings = (result.warnings ?? []).filter((w) => !w.startsWith("Fixed after"));
  const ran = !error && !!rows;
  const checked = ran || (!!sql && !!guardrail && guardrail !== "unanswerable");
  const p = ran ? null : problem(result);
  return (
    <div className={`answer-grid${!sql ? " solo" : ran ? "" : " stopped"}`}>
      <div className="panel">
        {p && (
          <div className={`problem ${p.tone}`} role="alert">
            <h2>{p.title}</h2>
            <p>{error?.replace(/^Blocked by guardrail \(\w+\): /, "") ?? "The server sent back an empty answer."}</p>
            {p.retry && <button type="button" className="btn" onClick={onRetry}>Try again</button>}
          </div>
        )}
        {ran && rows.length === 0 && <p className="none">No rows matched.</p>}
        {warnings.map((w) => <p key={w} className="note">{w}</p>)}
        {ran && columns && rows.length > 0 && (
          <>
            <Chart columns={columns} rows={rows} />
            {!(rows.length === 1 && columns.length === 1) && <ResultTable columns={columns} rows={rows} />}
          </>
        )}
      </div>
      {sql && (
        <aside className="rail">
          <SqlBlock sql={sql} title={ran ? "The SQL that ran" : "The last draft"} />
          {checked && <Checks failed={ran ? undefined : guardrail!} />}
        </aside>
      )}
    </div>
  );
}

function ResultTable({ columns, rows }: { columns: string[]; rows: unknown[][] }) {
  const kinds = columns.map((c, i) => columnKind(c, rows.map((r) => r[i])));
  const numeric = (k: string) => k === "percent" || k === "pctUnits" || k === "currency" || k === "count" || k === "number";
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Result table">
      <table>
        <thead><tr>{columns.map((c, i) => <th key={i} scope="col" className={numeric(kinds[i]) ? "num" : undefined}>{humanize(c)}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => {
                const k = kinds[j];
                const signed = isSigned(k, columns[j]);
                const text = format(v, k, { signed });
                const isUrl = typeof v === "string" && v.startsWith("https://");
                return (
                  <td key={j} className={numeric(k) ? "num" : k === "text" && !isUrl ? "wrap" : undefined} title={v === null ? undefined : String(v)}>
                    {isUrl ? <a href={v as string} target="_blank" rel="noreferrer">open ↗</a>
                      : signed && typeof v === "number" && v !== 0 ? <span className={`delta ${v > 0 ? "up" : "down"}`}>{text}</span>
                      : text}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
