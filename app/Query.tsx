"use client";

import { useState } from "react";
import type { Mark, Part } from "./example";

const KEYWORD = /^(select|from|where|with|as|join|left|right|inner|outer|cross|lateral|on|and|or|not|in|is|null|group|order|by|having|limit|offset|distinct|union|all|except|intersect|case|when|then|else|end|over|partition|rows|range|between|unbounded|preceding|following|current|row|asc|desc|exists|date|interval|true|false|filter|nulls|last|first)$/i;

/** Light syntax colouring: strings, numbers, keywords. Everything else stays plain. */
function colour(sql: string) {
  return sql.split(/('(?:[^']|'')*'|\b\w+\b)/).map((t, k) =>
    t.startsWith("'") ? <span key={k} className="s">{t}</span> : KEYWORD.test(t) ? <span key={k} className="k">{t}</span> : t);
}

// Idea from Magic UI's Highlighter (MIT, magicui.design), redone in plain CSS: no rough-notation or motion dependency.
const DELAY: Record<Mark, number> = { a: 0, b: 1, c: 2, cap: 3 };
export function Marked({ parts, code }: { parts: Part[]; code?: boolean }) {
  return parts.map((p, k) => typeof p === "string"
    ? <span key={k}>{code ? colour(p) : p}</span>
    : <mark key={k} className={`m-${p[1]}`} style={{ animationDelay: `${0.25 + DELAY[p[1]] * 0.35 + (code ? 0.15 : 0)}s` }}>{code ? colour(p[0]) : p[0]}</mark>);
}

export function SqlBlock({ sql, title, parts }: { sql: string; title: string; parts?: Part[] }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="sql">
      <div className="sql-head">
        <h2>{title}</h2>
        <button type="button" className="copy" onClick={async () => {
          try { await navigator.clipboard.writeText(sql); } catch { return; }
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}>{copied ? "Copied" : "Copy"}</button>
      </div>
      <pre tabIndex={0} aria-label={title}><code>{parts ? <Marked parts={parts} code /> : colour(sql)}</code></pre>
    </section>
  );
}

// In the order lib/guardrails.ts and lib/answer.ts apply them, so everything above a failed check did pass.
const CHECKS: { label: string; fails: string[]; mark?: Mark }[] = [
  { label: "One SELECT, nothing else", fails: ["comment", "parse", "multi_statement", "not_select"] },
  { label: "No server functions", fails: ["forbidden_function"] },
  { label: "Allowed tables, real columns", fails: ["forbidden_schema", "unknown_table", "unknown_column"] },
  { label: "1,000 rows at most", fails: [], mark: "cap" },
  { label: "Ran read-only", fails: ["postgres"] },
];
const SAY = { pass: "passed", fail: "failed", skip: "not reached", wait: "waiting" };

/** `failed` is the guardrail that stopped the query; leave it out when the query ran. */
export function Checks({ failed, waiting, marks }: { failed?: string; waiting?: boolean; marks?: boolean }) {
  const at = failed ? CHECKS.findIndex((c) => c.fails.includes(failed)) : CHECKS.length;
  if (at < 0) return null;
  return (
    <section className="checks">
      <h2>Checks</h2>
      <ol>
        {CHECKS.map((check, k) => {
          const s = waiting ? "wait" : k < at ? "pass" : k === at ? "fail" : "skip";
          // "postgres" covers any execution error (timeout, lost connection), not a read-only violation.
          const c = s === "fail" && failed === "postgres" ? { ...check, label: "Ran in Postgres" } : check;
          return (
            <li key={c.label} className={s}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={s === "pass" ? "m3 10 4 4 8-10" : s === "fail" ? "m4 4 10 10M14 4 4 14" : "M5 9h8"} />
              </svg>
              <span>{marks && c.mark ? <mark className={`m-${c.mark}`} style={{ animationDelay: "1.3s" }}>{c.label}</mark> : c.label}<span className="sr">, {SAY[s]}</span></span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
