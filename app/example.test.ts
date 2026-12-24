import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import questions from "../eval/questions.json";
import run from "../eval/results/groq-openai-gpt-oss-120b.json";
import { check } from "../lib/guardrails";
import { plain, QUESTION, ROWS, SQL } from "./example";

it("shows a question and SQL that really are in the eval set", () => {
  expect(plain(QUESTION)).toBe(questions.find((q) => q.id === 1)!.question);
  expect(plain(SQL)).toBe(run.on.results.find((r) => r.id === 1)!.sql);
});

it("shows SQL that passes the guardrails", () => {
  expect(check(plain(SQL), { tickers: ["symbol", "name", "sector", "industry"] }).ok).toBe(true);
});

it("shows the counts in the ticker seed list", () => {
  const counts: Record<string, number> = {};
  for (const m of readFileSync("ingest/tickers.py", "utf8").matchAll(/^ {4}\("[^"]+", "[^"]+", "([^"]+)"/gm)) counts[m[1]] = (counts[m[1]] ?? 0) + 1;
  expect(Object.fromEntries(ROWS)).toEqual(counts);
});
