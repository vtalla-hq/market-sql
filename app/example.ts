/**
 * The home page's worked example. Nothing here is made up: question 1 of eval/questions.json, the SQL saved for it in
 * eval/results/groq-openai-gpt-oss-120b.json, and the counts from ingest/tickers.py. example.test.ts checks all three.
 */
export type Mark = "a" | "b" | "c" | "cap";
export type Part = string | [text: string, mark: Mark];

/** The same mark in the question and the SQL means "these words became this code". */
export const QUESTION: Part[] = [["How many", "a"], " ", ["companies", "b"], " are ", ["in each sector", "c"], "?"];

export const SQL: Part[] = [
  "select * from (\nSELECT t.sector, ", ["COUNT(*)", "a"], " AS company_count\nFROM ", ["tickers t", "b"], "\n",
  ["GROUP BY t.sector", "c"], "\nORDER BY company_count DESC\n) as limited ", ["limit 1000", "cap"],
];

export const COLUMNS = ["sector", "company_count"];
export const ROWS: [string, number][] = [
  ["Information Technology", 7], ["Consumer Discretionary", 6], ["Financials", 6], ["Communication Services", 5],
  ["Consumer Staples", 5], ["Health Care", 5], ["Industrials", 5], ["Energy", 4], ["Utilities", 3], ["Materials", 2], ["Real Estate", 2],
];

export const plain = (parts: Part[]) => parts.map((p) => (typeof p === "string" ? p : p[0])).join("");
