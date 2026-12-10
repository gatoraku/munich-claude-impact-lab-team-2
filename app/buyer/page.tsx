"use client";
// For public offices: check the rules of a tender before it goes out, and see which companies may fit it.
import { useEffect, useRef, useState } from "react";
import type { BuyerCheck, findOpenTenders } from "@/lib/buyer";
import type { BestFits } from "@/lib/buyer-fits";
import { buyerReport, EFFECT, EQUAL_NOTE, LEVEL, LIST_NOTES, SIZE } from "@/lib/buyer-report";
import { parseEuros } from "@/lib/buyer-value";
import base from "../demo/demo.module.css";
import css from "./buyer.module.css";

type Found = ReturnType<typeof findOpenTenders>;
const FIRST = 3; // rules shown at once
const OFFLINE = "We can't reach the server. Please check the connection.";
const percent = (share: number) => `${Math.round(share * 100)}%`;

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .catch(() => { throw new Error(OFFLINE); });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

export default function Buyer() {
  const [mode, setMode] = useState<"find" | "paste">("find");
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Found>([]);
  const [draft, setDraft] = useState({ title: "", text: "", value: "" });
  const [saved, setSaved] = useState<{ savedAt: string; checks: BuyerCheck[] } | null>(null);
  const [result, setResult] = useState<BuyerCheck | null>(null);
  const [fits, setFits] = useState<BestFits | null>(null);
  const [fromSave, setFromSave] = useState(false);
  const [busy, setBusy] = useState({ rules: false, fits: false });
  const [error, setError] = useState<string | null>(null);
  const [fitsError, setFitsError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [leftOut, setLeftOut] = useState<string[]>([]); // quotes of the points the office does not want in its report
  const run = useRef(0);

  useEffect(() => {
    const id = setTimeout(() => {
      fetch(`/api/buyer-check${words.trim() ? `?q=${encodeURIComponent(words)}` : ""}`).then((r) => r.json())
        .then((d) => { setFound(d.tenders); setSaved(d.examples); }).catch(() => setError(OFFLINE));
    }, words ? 250 : 0);
    return () => clearTimeout(id);
  }, [words]);

  // On paper there is nothing to click, so open every "Details" first.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const open = () => { opened = [...document.querySelectorAll<HTMLDetailsElement>("details:not([open])")]; opened.forEach((d) => { d.open = true; }); };
    const close = () => opened.forEach((d) => { d.open = false; });
    addEventListener("beforeprint", open); addEventListener("afterprint", close);
    return () => { removeEventListener("beforeprint", open); removeEventListener("afterprint", close); };
  }, []);

  /** The rules and the companies load side by side. A saved check needs only the companies. */
  function check(body: object, savedCheck: BuyerCheck | null = null) {
    const id = ++run.current;
    const now = (update: () => void) => { if (id === run.current) update(); };
    setError(null); setFitsError(null); setFits(null); setLeftOut([]); setShowAll(false);
    setResult(savedCheck); setFromSave(!!savedCheck); setBusy({ rules: !savedCheck, fits: true });
    if (!savedCheck) post<BuyerCheck>("/api/buyer-check", body).then((d) => now(() => setResult(d)), (e) => now(() => setError(e.message)))
      .finally(() => now(() => setBusy((b) => ({ ...b, rules: false }))));
    post<BestFits>("/api/buyer-fits", body).then((d) => now(() => setFits(d)), (e) => now(() => setFitsError(e.message)))
      .finally(() => now(() => setBusy((b) => ({ ...b, fits: false }))));
  }

  function checkDraft() {
    const estimatedValueEur = parseEuros(draft.value);
    if (draft.value.trim() && !estimatedValueEur) return setError("We can't read the value. Example: 800.000");
    check({ title: draft.title, text: draft.text, estimatedValueEur });
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(text); setTimeout(() => setCopied(null), 2000); } catch { setError("Copying did not work. Please select the text."); }
  }

  function download(checked: BuyerCheck) {
    const date = new Date().toLocaleDateString("en-GB", { dateStyle: "long" });
    const { filename, markdown } = buyerReport(checked, checked.hurdles.filter((h) => !leftOut.includes(h.quote)), fits, date);
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    Object.assign(document.createElement("a"), { href: url, download: filename }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const market = result?.market;
  const winners = market ? market.winners.small + market.winners.medium + market.winners.large : 0;
  const working = busy.rules || busy.fits;

  return (
    <main className={`${base.page} ${css.sheet}`}>
      <header className={base.top}>
        <nav className={base.sides}><a href="/demo">For companies</a><a aria-current="page">For public offices</a><a className={base.phoneLink} href="/phone">On your phone</a></nav>
        <h1>Check your tender. Find companies that fit.</h1>
        <p>Where companies and public offices meet.</p>
      </header>

      <div className={css.tabs} role="group" aria-label="Where is your tender?">
        <button type="button" aria-pressed={mode === "find"} onClick={() => setMode("find")}>Published tender</button>
        <button type="button" aria-pressed={mode === "paste"} onClick={() => setMode("paste")}>Your own draft</button>
      </div>

      {mode === "find" ? (
        <section className={css.find}>
          <label>Search open tenders<input value={words} onChange={(e) => setWords(e.target.value)} placeholder="cloud, website, penetration test" /></label>
          <ul>{found.slice(0, 5).map((t) => <li key={t.id}><button type="button" disabled={working} onClick={() => check({ tenderId: t.id })}><b>{t.title}</b><span>{t.buyer}</span></button></li>)}</ul>
          {found.length === 0 && <p className={base.none}>No open tender found.</p>}
        </section>
      ) : (
        <form className={css.paste} onSubmit={(e) => { e.preventDefault(); checkDraft(); }}>
          <label>Title<input required minLength={3} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
          <label>Total value in euros (optional)<input inputMode="decimal" placeholder="800.000" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} /></label>
          <label className={css.wide}>Text of the tender<textarea required minLength={200} maxLength={40000} rows={8} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} /></label>
          <p className={base.note}>Claude reads this text. Please paste nothing confidential.</p>
          <button className={base.ask} disabled={working}>Check this draft</button>
        </form>
      )}
      {saved && (
        <div className={base.examples}>
          <span>Saved examples:</span>
          {saved.checks.map((c) => <button key={c.tender.id} type="button" onClick={() => check({ tenderId: c.tender.id }, c)}>{c.tender.title.slice(0, 48)}{c.tender.title.length > 48 && "…"}</button>)}
        </div>
      )}

      {error && <p role="alert" className={base.error}>{error}</p>}

      {(result || working || fits) && (
        <div className={css.pair}>
          <article className={base.detail}>
            <h2>{result?.tender.title ?? "Rules to check"}</h2>
            {busy.rules && <p role="status" className={base.busy}><i />Checking the rules…</p>}
            {result && market && <>
              <p className={base.meta}>{result.tender.buyer}{result.tender.url && <> · <a href={result.tender.url} target="_blank" rel="noreferrer">Official page</a></>}{fromSave && saved && <> · Saved {new Date(saved.savedAt).toLocaleDateString("en-GB", { dateStyle: "medium" })}</>}</p>
              <p className={css.summary}>{result.summary}</p>
              <p className={css.jump}><a href="#companies">See companies that fit</a></p>

              <dl className={css.numbers}>
                {market.ownHistory && <div><dt>{percent(market.ownHistory.singleBidShare)}</dt><dd>of this office’s {market.ownHistory.lots} lots got one bid</dd></div>}
                {market.typicalBids !== null && <div><dt>{market.typicalBids}</dt><dd>bids are typical</dd></div>}
                {winners >= 10 && <div><dt>{market.winners.small} of {winners}</dt><dd>past winners were small companies</dd></div>}
              </dl>

              <h3>{result.hurdles.length ? "Rules to check" : "No limiting rule found"}</h3>
              <ol className={css.hurdles} data-all={showAll}>
                {result.hurdles.map((h, i) => (
                  <li key={h.quote} data-more={i >= FIRST} data-left-out={leftOut.includes(h.quote)}>
                    <p className={css.effect} data-effect={h.effect}>{EFFECT[h.effect]}</p>
                    <h4>{h.requirement}</h4>
                    <p>{h.suggestion}</p>
                    <details>
                      <summary>Details and German text</summary>
                      <p>{h.why}</p>
                      <p><q lang="de">{h.quote}</q></p>
                      {h.turnoverTimesValue !== null && <p><b>{h.turnoverTimesValue} times</b> the contract value.</p>}
                      <p className={css.fix} lang="de">{h.wordingDe}</p>
                      {h.law && <p className={base.note}><a href={h.law.url} target="_blank" rel="noreferrer">{h.law.name}</a>: {h.law.says}</p>}
                    </details>
                    <div className={css.row}>
                      <button type="button" onClick={() => copy(h.wordingDe)}>{copied === h.wordingDe ? "Copied" : "Copy German text"}</button>
                      <label><input type="checkbox" checked={!leftOut.includes(h.quote)} onChange={() => setLeftOut(leftOut.includes(h.quote) ? leftOut.filter((q) => q !== h.quote) : [...leftOut, h.quote])} /> In the report</label>
                    </div>
                  </li>
                ))}
              </ol>
              {result.hurdles.length > FIRST && !showAll && <button type="button" className={base.quiet} onClick={() => setShowAll(true)}>Show {result.hurdles.length - FIRST} more</button>}
              {leftOut.length > 0 && <p className={base.note}>{leftOut.length} of {result.hurdles.length} points left out of the report.</p>}

              {result.alreadyGood.length > 0 && <details><summary>Already open</summary><ul className={css.good}>{result.alreadyGood.map((g) => <li key={g.quote}><b>{g.point}</b><q lang="de">{g.quote}</q></li>)}</ul></details>}
              <p className={base.note}>A suggestion, not legal advice. The office decides.</p>
              <details><summary>About this check</summary><p className={base.note}>{result.note}</p></details>
              <div className={css.actions}>
                <button type="button" className={base.ask} disabled={busy.fits} onClick={() => download(result)}>Download report</button>
                <button type="button" className={base.ask} disabled={busy.fits} onClick={() => window.print()}>Print</button>
              </div>
            </>}
          </article>

          <article className={base.detail} id="companies">
            <h2>Companies that fit</h2>
            {busy.fits && <p role="status" className={base.busy}><i />Looking for companies…</p>}
            {fitsError && <p role="alert" className={base.error}>{fitsError}</p>}
            {fits && <>
              <p className={base.note}>{EQUAL_NOTE}</p>
              <h3>Joined and interested</h3>
              {fits.problem && <p role="alert" className={base.error}>{fits.problem}</p>}
              {!fits.problem && fits.joined.length === 0 && <p className={base.none}>No joined company fits yet.</p>}
              <ul className={css.companies}>
                {fits.joined.map((c) => (
                  <li key={c.id}>
                    <p><b>{c.website ? <a href={c.website} target="_blank" rel="noreferrer nofollow">{c.name}</a> : c.name}</b>{c.example && <em>Example</em>}</p>
                    <small>{[SIZE[c.size], c.city, c.openToPartners && "Open to partners"].filter(Boolean).join(" · ")}</small>
                    <p className={css.fitLevel} data-good={c.level === "good possible fit"}>{LEVEL[c.level]}</p>
                    <p>{c.why}</p>
                    <details>
                      <summary>Fits: {c.fits.length} · To ask: {c.open.length}</summary>
                      <dl>
                        {c.fits.map((p) => <div key={p.quote + p.wrote}><dt>Fits: {p.requirement}</dt><dd>Tender: <q lang="de">{p.quote}</q></dd><dd>Company: <q>{p.wrote}</q></dd></div>)}
                        {c.open.map((p) => <div key={p.quote + p.requirement}><dt>Please ask: {p.requirement}</dt><dd>Tender: <q lang="de">{p.quote}</q></dd></div>)}
                        <div><dt>Interested in</dt><dd><q>{c.interest}</q></dd></div>
                      </dl>
                    </details>
                  </li>
                ))}
              </ul>
              <h3>Not asked yet</h3>
              <p className={base.note}>{fits.notAsked.length ? "Past winners of similar contracts." : "No similar past contract found."}</p>
              <ul className={css.companies}>
                {fits.notAsked.map((c) => (
                  <li key={c.name}>
                    <p><b>{c.name}</b></p>
                    <small>{[SIZE[c.size], c.city].filter(Boolean).join(" · ")}</small>
                    <p><a href={c.contract.url} target="_blank" rel="noreferrer" lang="de">{c.contract.title}</a></p>
                    <small>{c.contract.buyer}, {c.contract.publishedAt.slice(0, 4)}</small>
                  </li>
                ))}
              </ul>
              <details><summary>About this list</summary><ul className={css.good}>{LIST_NOTES.map((n) => <li key={n}>{n}</li>)}</ul></details>
            </>}
          </article>
        </div>
      )}
    </main>
  );
}
