"use client";
// For public offices: check a tender before it goes out. Which rules may keep small companies away?
import { useEffect, useRef, useState } from "react";
import type { BuyerCheck, findOpenTenders } from "@/lib/buyer";
import { buyerReport, COMPANIES_NOTE, EFFECT, EXPLORE_NOTE, SIZE } from "@/lib/buyer-report";
import base from "../demo/demo.module.css";
import css from "./buyer.module.css";

type Found = ReturnType<typeof findOpenTenders>;
const percent = (share: number) => `${Math.round(share * 100)}%`;

export default function Buyer() {
  const [mode, setMode] = useState<"find" | "paste">("find");
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Found>([]);
  const [draft, setDraft] = useState({ title: "", text: "", value: "" });
  const [saved, setSaved] = useState<{ savedAt: string; checks: BuyerCheck[] } | null>(null);
  const [result, setResult] = useState<BuyerCheck | null>(null);
  const [fromSave, setFromSave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [leftOut, setLeftOut] = useState<string[]>([]); // quotes of the points the office does not want in its report
  const run = useRef(0);

  useEffect(() => {
    const id = setTimeout(() => {
      fetch(`/api/buyer-check${words.trim() ? `?q=${encodeURIComponent(words)}` : ""}`).then((r) => r.json())
        .then((d) => { setFound(d.tenders); setSaved(d.examples); }).catch(() => setError("We can't reach the server. Please check the connection."));
    }, words ? 250 : 0);
    return () => clearTimeout(id);
  }, [words]);

  async function check(body: unknown) {
    const id = ++run.current;
    setBusy(true); setError(null); setResult(null); setFromSave(false); setLeftOut([]);
    try {
      const res = await fetch("/api/buyer-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (id === run.current) setResult(data);
    } catch (e) {
      if (id === run.current) setError(e instanceof TypeError ? "We can't reach the server. Please check the connection." : (e as Error).message);
    } finally {
      if (id === run.current) setBusy(false);
    }
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(text); setTimeout(() => setCopied(null), 2000); } catch { setError("Copying did not work. Please select the text instead."); }
  }

  function download(check: BuyerCheck) {
    const date = new Date().toLocaleDateString("en-GB", { dateStyle: "long" });
    const { filename, markdown } = buyerReport(check, check.hurdles.filter((h) => !leftOut.includes(h.quote)), date);
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    Object.assign(document.createElement("a"), { href: url, download: filename }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const market = result?.market;
  const winners = market ? market.winners.small + market.winners.medium + market.winners.large : 0;

  return (
    <main className={`${base.page} ${css.sheet}`}>
      <header className={base.top}>
        <nav className={base.sides}><a href="/demo">For companies</a><a aria-current="page">For public offices</a><a className={base.phoneLink} href="/phone">On your phone</a></nav>
        <h1>Get more bids for your next tender.</h1>
        <p>Check a tender before you publish it: which rules may keep small companies away, and how could they be fairer?</p>
      </header>

      <div className={css.tabs} role="group" aria-label="Where is your tender?">
        <button type="button" aria-pressed={mode === "find"} onClick={() => setMode("find")}>Try a published tender</button>
        <button type="button" aria-pressed={mode === "paste"} onClick={() => setMode("paste")}>Paste your draft</button>
      </div>

      {mode === "find" ? (
        <section className={css.find}>
          <label>Search open tenders<input value={words} onChange={(e) => setWords(e.target.value)} placeholder="cloud, website, penetration test" /></label>
          <ul>{found.slice(0, 5).map((t) => <li key={t.id}><button type="button" disabled={busy} onClick={() => check({ tenderId: t.id })}><b>{t.title}</b><span>{t.buyer}</span></button></li>)}</ul>
          {found.length === 0 && <p className={base.none}>No open tender found for these words.</p>}
        </section>
      ) : (
        <form className={css.paste} onSubmit={(e) => { e.preventDefault(); check({ title: draft.title, text: draft.text, estimatedValueEur: Number(draft.value) || null }); }}>
          <label>Title<input required minLength={3} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
          <label>Estimated contract value in euros (optional)<input type="number" min={1} value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} /></label>
          <label className={css.wide}>Text of the tender<textarea required minLength={200} maxLength={40000} rows={8} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} /></label>
          <p className={base.note}>The text is sent to Claude for this check, and we don&rsquo;t store it in a database. Please don&rsquo;t paste confidential drafts into this demo.</p>
          <button className={base.ask} disabled={busy}>Check this draft</button>
        </form>
      )}
      {saved && (
        <div className={base.examples}>
          <span>Saved examples:</span>
          {saved.checks.map((c) => <button key={c.tender.id} type="button" onClick={() => { run.current++; setBusy(false); setError(null); setResult(c); setFromSave(true); setLeftOut([]); }}>{c.tender.title.slice(0, 48)}{c.tender.title.length > 48 && "…"}</button>)}
        </div>
      )}

      {error && <p role="alert" className={base.error}>{error}</p>}
      {busy && <p role="status" className={base.busy}><i />Claude is reading the tender, about 7 seconds…</p>}

      {result && market && (
        <article className={`${base.detail} ${css.result}`}>
          {fromSave && saved && <p className={base.note}>Saved result from {new Date(saved.savedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.</p>}
          <h2>{result.tender.title}</h2>
          <p className={base.meta}>{result.tender.buyer}{result.tender.url && <> · <a href={result.tender.url} target="_blank" rel="noreferrer">Official page</a></>}</p>
          <p className={css.summary}>{result.summary}</p>

          <dl className={css.numbers}>
            {market.ownHistory && <div><dt>{percent(market.ownHistory.singleBidShare)}</dt><dd>of this office&rsquo;s {market.ownHistory.lots} past contract lots in our data got only one bid</dd></div>}
            {market.typicalBids !== null && <div><dt>{market.typicalBids}</dt><dd>bids is typical for similar past contracts</dd></div>}
            {winners >= 10 && <div><dt>{market.winners.small} of {winners}</dt><dd>winners of similar contracts with a known size were small companies</dd></div>}
          </dl>

          <h3>{result.hurdles.length ? "Rules that may keep small companies away" : "We found no rule that clearly keeps small companies away."}</h3>
          <ol className={css.hurdles}>
            {result.hurdles.map((h) => (
              <li key={h.quote} data-left-out={leftOut.includes(h.quote)}>
                <p className={css.effect} data-effect={h.effect}>{EFFECT[h.effect]}</p>
                <h4>{h.requirement}</h4>
                <q lang="de">{h.quote}</q>
                <p>{h.why}</p>
                {h.turnoverTimesValue !== null && <p>The turnover asked for is <b>{h.turnoverTimesValue} times</b> the estimated contract value.</p>}
                <div className={css.fix}>
                  <p><b>Fairer version:</b> {h.suggestion}</p>
                  <p lang="de">{h.wordingDe}</p>
                  <button type="button" onClick={() => copy(h.wordingDe)}>{copied === h.wordingDe ? "Copied" : "Copy the German draft"}</button>
                  <label><input type="checkbox" checked={!leftOut.includes(h.quote)} onChange={() => setLeftOut(leftOut.includes(h.quote) ? leftOut.filter((q) => q !== h.quote) : [...leftOut, h.quote])} /> Put this in the report</label>
                </div>
                {h.law && <p className={base.note}><a href={h.law.url} target="_blank" rel="noreferrer">{h.law.name}</a>: {h.law.says}</p>}
              </li>
            ))}
          </ol>
          {leftOut.length > 0 && <p className={base.note}>The office left {leftOut.length} of {result.hurdles.length} points out of this report.</p>}

          {result.alreadyGood.length > 0 && <><h3>Already good for small companies</h3><ul className={css.good}>{result.alreadyGood.map((g) => <li key={g.quote}><b>{g.point}</b><q lang="de">{g.quote}</q></li>)}</ul></>}
          {result.companies.length > 0 && (
            <section className={css.companies}>
              <h3>Who could bid?</h3>
              <p className={base.note}>{COMPANIES_NOTE}</p>
              <ul>
                {result.companies.map((c) => (
                  <li key={c.name}>
                    <div><b>{c.name}</b><span>{[SIZE[c.size], c.city].filter(Boolean).join(", ")}</span></div>
                    <div><a href={c.contract.url} target="_blank" rel="noreferrer" lang="de">{c.contract.title}</a><span>{c.contract.buyer}, {c.contract.publishedAt.slice(0, 4)}</span></div>
                  </li>
                ))}
              </ul>
              <p className={base.note}>{EXPLORE_NOTE}</p>
            </section>
          )}
          <p className={base.note}>{result.note}</p>
          <div className={css.actions}>
            <button type="button" className={base.ask} onClick={() => download(result)}>Download the report</button>
            <button type="button" className={base.ask} onClick={() => window.print()}>Print</button>
          </div>
        </article>
      )}
    </main>
  );
}
