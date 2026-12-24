"use client";

import { useEffect, useState } from "react";
import { format } from "@/lib/format";
import { Answer, type Result } from "./Answer";
import { Chart, Sparkline } from "./Chart";
import { COLUMNS, plain, QUESTION, ROWS, SQL } from "./example";
import { Checks, Marked, SqlBlock } from "./Query";

const SUGGESTIONS = [
  { topic: "Prices", qs: ["AAPL closing price over the last year", "Compare NVDA, AMD and INTC closing prices in 2025"] },
  { topic: "Returns", qs: ["Year-to-date return for every stock", "Biggest single-day drops for NVDA"] },
  { topic: "Sectors", qs: ["Which sector had the best average return in 2025?", "Total trading volume per sector in 2025"] },
  { topic: "Filings", qs: ["Stocks that fell more than 5% within 3 days after an 8-K filing"] },
  { topic: "Insiders", qs: ["Which companies had the most insider (Form 4) filings this year?"] },
  { topic: "Volume", qs: ["Top 10 stocks by total volume last month"] },
];

type Ticker = { symbol: string; name: string; closes: number[]; dates: string[] };

function Search({ value, onChange, onSubmit, loading, big }: { value: string; onChange: (v: string) => void; onSubmit: () => void; loading: boolean; big?: boolean }) {
  return (
    <form className={`search${big ? " big" : ""}`} role="search" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={big ? "Ask about prices, returns, sectors, SEC filings…" : "Ask another question"} aria-label="Question" maxLength={500} autoFocus={big} enterKeyHint="go" />
      <button disabled={loading || !value.trim()}>{loading ? "Thinking…" : "Ask"}</button>
    </form>
  );
}

export default function Home() {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [tickers, setTickers] = useState<Ticker[] | null>(null);

  useEffect(() => {
    fetch("/api/snapshot").then((r) => r.json()).then((d) => setTickers(d.tickers ?? [])).catch(() => setTickers([]));
  }, []);

  async function ask(q: string) {
    if (!q.trim() || loading) return;
    setQuestion(q);
    setAsked(q);
    setLoading(true);
    setResult(null);
    window.scrollTo(0, 0);
    try {
      const res = await fetch("/api/query", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: q }) });
      setResult({ ...(await res.json()), status: res.status });
    } catch (e) {
      setResult({ error: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }

  const home = asked === null;
  const search = <Search value={question} onChange={setQuestion} onSubmit={() => ask(question)} loading={loading} big={home} />;

  return (
    <>
      <header className={`band${home ? " home" : ""}`}>
        <div className="wrap topbar">
          <button className="brand" onClick={() => { setAsked(null); setResult(null); setQuestion(""); }} aria-label="market-sql home">market-<span>sql</span></button>
          {!home && search}
          <a className="gh" href="https://github.com/vtalla-hq/market-sql" target="_blank" rel="noreferrer">GitHub ↗</a>
        </div>
        {home && (
          <div className="wrap hero">
            <h1>Ask the market anything.</h1>
            <p>Plain English in, PostgreSQL out. Every query is checked by six guardrails and runs read-only.</p>
            {search}
            <small>50 S&amp;P 500 stocks · 5 years of prices · SEC filings · news</small>
          </div>
        )}
      </header>

      <main className="wrap">
        {home ? (
          <>
            <Example onRun={() => ask(plain(QUESTION))} />
            <div className="more">
              <Suggestions title="Try one of these" onAsk={ask} />
              {(tickers === null || tickers.length > 0) && <Tickers tickers={tickers} onAsk={ask} />}
            </div>
            <section className="safe">
              <h2>How it stays safe</h2>
              <dl>
                <div><dt>Read-only role</dt><dd>SELECT on four tables only, 5s timeout, rolled-back transaction.</dd></div>
                <div><dt>Parsed &amp; grounded</dt><dd>One SELECT, no other schemas or server functions, every column checked against the real schema.</dd></div>
                <div><dt>Measured</dt><dd>Eval of 40 gold questions and 15 attacks: 15/15 blocked with guardrails on.</dd></div>
              </dl>
            </section>
          </>
        ) : (
          <>
            <Answer asked={asked} loading={loading} result={result} onRetry={() => ask(asked)} />
            {!loading && result && !result.rows?.length && <Suggestions title="Try one of these" onAsk={ask} />}
          </>
        )}
        <footer>Data: Yahoo Finance, SEC EDGAR, CNBC / MarketWatch / PR Newswire RSS. Not investment advice.</footer>
      </main>
    </>
  );
}

function Example({ onRun }: { onRun: () => void }) {
  return (
    <section className="example" aria-label="Worked example">
      <div className="example-q">
        <p>Example from the project&apos;s eval set, with counts from its ticker list</p>
        <h2><Marked parts={QUESTION} /></h2>
        <button type="button" className="btn" onClick={onRun}>Run it live</button>
      </div>
      <div className="example-grid">
        <div>
          <SqlBlock sql={plain(SQL)} title="SQL" parts={SQL} />
          <Checks marks />
        </div>
        <div className="example-result"><Chart columns={COLUMNS} rows={ROWS} /></div>
      </div>
    </section>
  );
}

function Suggestions({ title, onAsk }: { title: string; onAsk: (q: string) => void }) {
  return (
    <section className="suggest">
      <h2>{title}</h2>
      <dl>
        {SUGGESTIONS.map((s) => (
          <div key={s.topic}>
            <dt>{s.topic}</dt>
            <dd>{s.qs.map((q) => <button key={q} type="button" onClick={() => onAsk(q)}>{q}</button>)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Tickers({ tickers, onAsk }: { tickers: Ticker[] | null; onAsk: (q: string) => void }) {
  return (
    <section className="tickers">
      <h2>Last 3 months</h2>
      {tickers === null
        ? Array.from({ length: 4 }, (_, k) => <div key={k} className="ticker" aria-hidden="true"><span className="blank" /></div>)
        : tickers.map((t) => {
            const first = t.closes[0], last = t.closes[t.closes.length - 1];
            const chg = (last - first) / first, up = chg >= 0;
            return (
              <button key={t.symbol} type="button" className="ticker" onClick={() => onAsk(`${t.symbol} closing price over the last 3 months`)}>
                <span className="ticker-id"><b>{t.symbol}</b><small>{t.name}</small></span>
                <Sparkline values={t.closes} up={up} />
                <span className="ticker-price"><b>{format(last, "currency")}</b><span className={`delta ${up ? "up" : "down"}`}>{up ? "↗" : "↘"} {format(chg, "percent", { signed: true })}</span></span>
              </button>
            );
          })}
      <p>Tap a stock to ask about it.</p>
    </section>
  );
}
