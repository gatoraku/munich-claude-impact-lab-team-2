"use client";
// For companies: paste the draft of an application, get a score against the official requirements, and see what each fix adds.
import { CalendarClock, CircleCheck, CircleHelp, CircleX, ClipboardList, Copy, ExternalLink, FileText, Gauge, Gavel, Landmark, Lightbulb, LoaderCircle, LockKeyhole, PenLine, Plus, Quote, Search, TriangleAlert, TrendingUp, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ApplicationScore, FoundProgramme, PointStatus, ScoredPoint } from "@/lib/application-score";
import { load } from "../buyer/load";
import { Icon } from "../ui/Icon";
import { Page } from "../ui/Page";
import ui from "../ui/theme.module.css";
import css from "./score.module.css";

interface Example { id: string; text: string; result: ApplicationScore }
interface Answer { programme: FoundProgramme | null; found: FoundProgramme[]; examples?: { examples: Example[] } }

const WORD: Record<PointStatus, [string, "met" | "ask" | "missing", typeof CircleCheck]> = { shown: ["Shown", "met", CircleCheck], partly: ["Partly shown", "ask", CircleHelp], missing: ["Missing", "missing", CircleX] };
const VERDICT = { "nearly ready": "Nearly ready", "needs work": "Needs work", "required point missing": "A required point is missing" };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function Score() {
  const [words, setWords] = useState("");
  const [found, setFound] = useState<FoundProgramme[]>([]);
  const [examples, setExamples] = useState<Example[]>([]);
  const [programme, setProgramme] = useState<FoundProgramme | null>(null);
  const [pasted, setPasted] = useState(false); // the official text comes from the visitor
  const [official, setOfficial] = useState("");
  const [text, setText] = useState("");
  const [result, setResult] = useState<ApplicationScore | null>(null);
  const [before, setBefore] = useState<number | null>(null);
  const [checkedText, setCheckedText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);

  // First look: the examples, and the programme named in the address.
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("id");
    load<Answer>(`/api/application-score${id ? `?id=${encodeURIComponent(id)}` : ""}`).then((a) => {
      setExamples(a.examples?.examples ?? []);
      if (a.programme) setProgramme(a.programme);
      else if (id) setError("This one is not in our saved data. Search for another, or paste its official text.");
    }, (e) => setError((e as Error).message));
  }, []);

  useEffect(() => {
    if (words.trim().length < 2) return setFound([]);
    const stop = new AbortController();
    const wait = setTimeout(() => load<Answer>(`/api/application-score?q=${encodeURIComponent(words)}`, { signal: stop.signal }).then((a) => setFound(a.found), () => {}), 250);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [words]);

  const forget = () => { setResult(null); setBefore(null); setError(null); };
  const choose = (p: FoundProgramme | null) => { setProgramme(p); setPasted(false); setWords(""); setFound([]); forget(); };
  const toTop = () => setTimeout(() => top.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 50);

  function openExample(e: Example) {
    choose(e.result.programme); setText(e.text); setCheckedText(e.text); setResult(e.result); toTop();
  }

  async function check() {
    setBusy(true); setError(null);
    const points = result?.points.map(({ requirement, quote, must }) => ({ requirement, quote, must }));
    try {
      const next = await load<ApplicationScore>("/api/application-score", { body: { ...(programme ? { id: programme.id } : { official }), text, points } });
      setBefore(result?.score ?? null); setResult(next); setCheckedText(text); toTop();
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  function add(sentence: string) {
    setText((t) => `${t.trimEnd()}\n\n${sentence}`);
    setTimeout(() => { const el = box.current; if (!el) return; el.focus(); el.setSelectionRange(el.value.length, el.value.length); el.scrollTop = el.scrollHeight; }, 50);
  }

  const ready = (programme || (pasted && official.trim().length >= 200)) && text.trim().length >= 80;
  return (
    <Page>
      <div className={css.intro}>
        <h1>Score your application.</h1>
        <p>Like a CV check, for tenders and grants. See what is missing before the office does.</p>
      </div>
      <div className={css.columns}>
        <form className={css.form} onSubmit={(e) => { e.preventDefault(); check(); }}>
          <h2><i>1</i> Which tender or grant?</h2>
          {programme ? (
            <div className={css.chosen}>
              <Icon of={programme.kind === "tender" ? Gavel : Landmark} />
              <span><b>{programme.title}</b><small>{programme.org}</small></span>
              <button type="button" className={ui.close} onClick={() => choose(null)} aria-label="Choose another programme"><Icon of={X} /></button>
            </div>
          ) : pasted ? (
            <label className={ui.field}><span>Official requirements<small>At least 200 characters</small></span>
              <textarea rows={6} maxLength={40000} value={official} onChange={(e) => { setOfficial(e.target.value); forget(); }} placeholder="Paste the text of the notice or the programme" />
              <button type="button" className={ui.close} onClick={() => setPasted(false)}><Icon of={Search} />Search instead</button>
            </label>
          ) : (
            <div className={css.search}>
              <label className={ui.field}><span><Icon of={Search} />Search</span><input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="penetration, digital, training" /></label>
              {found.length > 0 && <ul>{found.map((p) => <li key={p.id}><button type="button" onClick={() => choose(p)}><Icon of={p.kind === "tender" ? Gavel : Landmark} /><span><b>{p.title}</b><small>{p.kind === "tender" ? "Tender" : "Grant"} · {p.org}</small></span></button></li>)}</ul>}
              {words.trim().length > 2 && !found.length && <p className={ui.note}>Nothing found yet. Try one other word.</p>}
              <button type="button" className={ui.close} onClick={() => { setPasted(true); setWords(""); }}><Icon of={ClipboardList} />Paste the official text</button>
            </div>
          )}
          <h2><i>2</i> Your draft</h2>
          <label className={ui.field}><span className="sr-only">Text of your application</span>
            <textarea ref={box} rows={result ? 16 : 10} maxLength={30000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your application text, in any language" />
          </label>
          <button className={ui.button} disabled={busy || !ready || (!!result && text === checkedText)}><Icon of={busy ? LoaderCircle : Gauge} />{busy ? "Checking" : result ? "Score again" : "Score my application"}</button>
          <p className={css.small}><Icon of={LockKeyhole} size={16} />Claude reads your text. We don&rsquo;t save it.</p>
        </form>

        <div ref={top} className={css.result} aria-live="polite" aria-busy={busy}>
          {error && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />{error}</p>}
          {busy && <p className={ui.busy}><Icon of={LoaderCircle} />We compare your text with the official requirements. This takes about 20 seconds.</p>}
          {result ? <Result r={result} before={before} edited={text !== checkedText} onAdd={add} /> : !busy && (
            <section className={css.examples}>
              <h2>Try an example</h2>
              <p>Real programmes, invented companies.</p>
              <ul>{examples.map((e) => (
                <li key={e.id}><button type="button" onClick={() => openExample(e)}>
                  <Icon of={e.result.programme.kind === "tender" ? Gavel : Landmark} />
                  <span><b>{e.result.programme.title}</b><small>{e.result.programme.org}</small></span>
                  <strong>{e.result.score}<small>/100</small></strong>
                </button></li>
              ))}</ul>
            </section>
          )}
        </div>
      </div>
    </Page>
  );
}

function Result({ r, before, edited, onAdd }: { r: ApplicationScore; before: number | null; edited: boolean; onAdd: (s: string) => void }) {
  const open = r.points.filter((p) => p.status !== "shown"), shown = r.points.filter((p) => p.status === "shown");
  return (
    <>
      <section className={css.head} data-verdict={r.verdict}>
        <div className={css.number}><strong>{r.score}</strong><span>of 100</span></div>
        <div className={css.meter}>
          <h2>{VERDICT[r.verdict]}</h2>
          <div className={css.bar} role="img" aria-label={`Score ${r.score} of 100. With the best fixes ${r.afterFixes}.`}><i style={{ width: `${r.afterFixes}%` }} /><b style={{ width: `${r.score}%` }} /></div>
          {before !== null && <p className={css.change}><Icon of={TrendingUp} />Before: {before}. Now: {r.score}.</p>}
          {r.fixes > 0 && <p><Icon of={TrendingUp} /><span>{r.fixes === 1 ? "This fix brings" : `The first ${r.fixes} fixes bring`} you to <b>{r.afterFixes}</b></span></p>}
          <p className={css.facts}>
            {r.programme.deadline && <span><Icon of={CalendarClock} size={16} />Until {day(r.programme.deadline)}</span>}
            {r.typicalBids !== null && <span><Icon of={Gavel} size={16} />Similar contracts got about {r.typicalBids} {r.typicalBids === 1 ? "bid" : "bids"}</span>}
            {r.programme.url && <a href={r.programme.url} target="_blank" rel="noreferrer"><Icon of={ExternalLink} size={16} />Official page</a>}
          </p>
        </div>
        <p className={css.note}>{r.note}</p>
      </section>
      {edited && <p className={ui.busy}><Icon of={PenLine} />You changed the draft. Press &ldquo;Score again&rdquo;.</p>}
      {open.length > 0 && <section><h2 className={css.title}><Icon of={Lightbulb} size={22} />What to improve</h2><ol className={css.points}>{open.map((p, i) => <Point key={p.quote + i} p={p} first={i === 0} onAdd={onAdd} />)}</ol></section>}
      {r.beforeSending.length > 0 && <section><h2 className={css.title}><Icon of={TriangleAlert} size={22} />Before you send</h2><ul className={css.plain}>{r.beforeSending.map((b) => <li key={b}>{b}</li>)}</ul></section>}
      {shown.length > 0 && <section><h2 className={css.title}><Icon of={CircleCheck} size={22} />Already good</h2><ol className={css.points}>{shown.map((p, i) => <Point key={p.quote + i} p={p} onAdd={onAdd} />)}</ol></section>}
      {r.forms.length > 0 && <section><h2 className={css.title}><Icon of={FileText} size={22} />Papers to add</h2><p className={ui.note}>The notice asks for these too. They don&rsquo;t change the score.</p><ul className={css.forms}>{r.forms.map((f) => <li key={f.name}>{f.name}</li>)}</ul></section>}
      <p className={css.how}>How we count: a required point counts three times, a partly shown point counts half. Every point rests on an official sentence, checked by code.</p>
    </>
  );
}

function Point({ p, first = false, onAdd }: { p: ScoredPoint; first?: boolean; onAdd: (s: string) => void }) {
  const [word, colour, shape] = WORD[p.status];
  const [copied, setCopied] = useState(false), [added, setAdded] = useState(false);
  return (
    <li>
      <details open={first}>
        <summary>
          <span className={ui.status} data-status={colour}><Icon of={shape} size={16} />{word}</span>
          <b>{p.requirement}</b>
          {p.gain > 0 && <em>+{p.gain} {p.gain === 1 ? "point" : "points"}</em>}
        </summary>
        <div className={css.body}>
          <p>{p.why}</p>
          {p.fix && <p className={css.fix}><Icon of={Lightbulb} /><span><b>Do this:</b> {p.fix}</span></p>}
          {p.example && (
            <div className={css.example}>
              <p>{p.example}</p>
              <span>
                <button type="button" className={ui.second} disabled={added} onClick={() => { onAdd(p.example); setAdded(true); }}><Icon of={added ? CircleCheck : Plus} />{added ? "Added" : "Add to my draft"}</button>
                <button type="button" className={ui.close} onClick={() => navigator.clipboard.writeText(p.example).then(() => setCopied(true), () => {})}><Icon of={copied ? CircleCheck : Copy} />{copied ? "Copied" : "Copy"}</button>
              </span>
            </div>
          )}
          {p.evidence && <p className={css.quote}><Icon of={Quote} size={16} /><span><b>In your draft:</b> {p.evidence}</span></p>}
          <details className={css.source}><summary>Official sentence{p.must ? " (required)" : ""}</summary><q>{p.quote}</q></details>
        </div>
      </details>
    </li>
  );
}
