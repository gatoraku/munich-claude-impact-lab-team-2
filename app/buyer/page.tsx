"use client";
// For public offices: check the rules of a tender before it goes out, and see which companies may fit it.
import { Building2, CalendarClock, CircleCheck, ClipboardPaste, ExternalLink, FileDown, Landmark, LoaderCircle, RotateCw, Scale, Search, TriangleAlert, UserPlus, Users } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BuyerCheck, findOpenTenders } from "@/lib/buyer";
import type { BestFits } from "@/lib/buyer-fits";
import { parseEuros } from "@/lib/buyer-value";
import type { Company } from "@/lib/registry";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import { Page } from "../ui/Page";
import { Split } from "../ui/Split";
import { Tabs } from "../ui/Tabs";
import ui from "../ui/theme.module.css";
import css from "./buyer.module.css";
import { Fits } from "./Fits";
import { Paper, Report } from "./Report";
import { Rules } from "./Rules";

type Found = ReturnType<typeof findOpenTenders>;
const LOOK_EVERY_MS = 3000;
const JUST_NOW_MS = 5 * 60_000;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

async function load<T>(url: string, signal: AbortSignal, body?: unknown): Promise<T> {
  const res = await fetch(url, { signal, ...(body !== undefined && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) })
    .catch(() => { throw new Error("No connection. Please try again."); });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data;
}
const loadCompanies = (signal: AbortSignal) => load<{ companies: Company[] }>("/api/companies", signal).then((d) => d.companies);

export default function Buyer() {
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [saved, setSaved] = useState<{ savedAt: string; checks: BuyerCheck[] } | null>(null);
  const [draft, setDraft] = useState<{ title: string; text: string; value: string }>({ title: "", text: "", value: "" });
  const [pasting, setPasting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [chosen, setChosen] = useState<{ body: object; id: string; title: string; buyer: string; saved: boolean } | null>(null);
  const [open, setOpen] = useState(false); // on a phone: the result covers the list
  const [tab, setTab] = useState("rules");
  const [rules, setRules] = useState<BuyerCheck | null>(null);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [fits, setFits] = useState<BestFits | null>(null);
  const [fitsError, setFitsError] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]); // who had joined when the best fits were made
  const [news, setNews] = useState<string | null>(null);
  const [leftOut, setLeftOut] = useState<string[]>([]); // quotes of the rules the office does not want in its report
  const current = useRef<AbortController | null>(null);

  useEffect(() => {
    const stop = new AbortController();
    const id = setTimeout(() => {
      load<{ tenders: Found; examples: NonNullable<typeof saved> }>(`/api/buyer-check${words.trim() ? `?q=${encodeURIComponent(words)}` : ""}`, stop.signal)
        .then((d) => { if (stop.signal.aborted) return; setFound(d.tenders); setSaved(d.examples); setSearchError(null); }, (e) => { if (!stop.signal.aborted) setSearchError(e.message); });
    }, words ? 250 : 0);
    return () => { clearTimeout(id); stop.abort(); };
  }, [words]);

  /** `before`: who was there last time, when we look again because the list changed. */
  const findFits = useCallback(async (body: object, signal: AbortSignal, before: Company[] | null = null) => {
    setLooking(true); setFitsError(null);
    try {
      // First the list, then the fits: whoever joins in between is noticed by the next look at the list.
      const all = await loadCompanies(signal);
      if (signal.aborted) return;
      setCompanies(all);
      const next = await load<BestFits>("/api/buyer-fits", signal, body);
      if (signal.aborted) return;
      setFits(next);
      const added = before ? all.filter((c) => !before.some((b) => b.id === c.id)) : [];
      const fitting = added.filter((c) => next.joined.some((j) => j.id === c.id));
      if (added.length) setNews(fitting.length ? `${fitting.map((c) => c.name).join(", ")} just joined.` : "New company checked. No clear fit.");
    } catch (e) {
      if (!signal.aborted) setFitsError((e as Error).message);
    } finally {
      if (!signal.aborted) setLooking(false);
    }
  }, []);

  /** Rules and best fits load side by side. A saved check only needs the best fits. */
  function check(next: NonNullable<typeof chosen>, ready: BuyerCheck | null = null) {
    current.current?.abort();
    const { signal } = (current.current = new AbortController());
    setChosen(next); setOpen(true); setTab("rules"); setRules(ready); setRulesError(null); setFits(null); setNews(null); setLeftOut([]);
    if (!ready) load<BuyerCheck>("/api/buyer-check", signal, next.body).then((d) => { if (!signal.aborted) setRules(d); }, (e) => { if (!signal.aborted) setRulesError(e.message); });
    findFits(next.body, signal);
  }

  // While "Best fits" is open, look for new companies. Looking is free; Claude is asked again only when the list changed.
  useEffect(() => {
    if (!chosen || tab !== "fits" || looking) return;
    const { signal } = current.current!;
    let busy = false;
    const look = async () => {
      if (busy || document.hidden) return;
      busy = true;
      const now = await loadCompanies(signal).catch(() => null); // the next look tries again
      busy = false;
      if (!now || stopped || signal.aborted) return;
      if (now.map((c) => c.id).join() !== companies.map((c) => c.id).join()) findFits(chosen.body, signal, companies);
    };
    let stopped = false;
    look();
    const id = setInterval(look, LOOK_EVERY_MS);
    return () => { stopped = true; clearInterval(id); };
  }, [chosen, tab, looking, companies, findFits]);

  function checkDraft() {
    const estimatedValueEur = parseEuros(draft.value);
    if (draft.value.trim() && !estimatedValueEur) return setDraftError("We can't read the value. Example: 800.000");
    setDraftError(null); setPasting(false);
    check({ body: { title: draft.title, text: draft.text, estimatedValueEur }, id: "draft", title: draft.title, buyer: "Your draft", saved: false });
  }

  const toggle = (quote: string) => setLeftOut((all) => (all.includes(quote) ? all.filter((q) => q !== quote) : [...all, quote]));
  const inReport = rules?.hurdles.filter((h) => !leftOut.includes(h.quote)) ?? [];
  const fresh = new Set(companies.filter((c) => !c.example && Date.now() - Date.parse(c.createdAt) < JUST_NOW_MS).map((c) => c.id));
  const own = rules?.market.ownHistory;

  const row = (t: { id: string; title: string; buyer: string; deadline: string }, ready: BuyerCheck | null) => (
    <li key={t.id}>
      <button type="button" aria-pressed={chosen?.id === t.id && chosen.saved === !!ready} onClick={() => check({ body: { tenderId: t.id }, id: t.id, title: t.title, buyer: t.buyer, saved: !!ready }, ready)}>
        <span className={css.text}><b>{t.title}</b><span className={ui.line}><span><Icon of={Building2} /><i>{t.buyer}</i></span>{t.deadline && <span><Icon of={CalendarClock} />{day(t.deadline)}</span>}</span></span>
      </button>
    </li>
  );

  const list = (
    <div className={css.side}>
      <button type="button" className={ui.second} onClick={() => setPasting(true)}><Icon of={ClipboardPaste} />Paste your draft</button>
      <label className={ui.field}><span><Icon of={Search} />Search open tenders</span><input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="cloud, website, training" /></label>
      {searchError && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />{searchError}</p>}
      {saved && !words.trim() && <><h3>Saved examples</h3><ul className={`${css.rows} ${css.picks}`}>{saved.checks.map((c) => row(c.tender, c))}</ul></>}
      <h3>Open tenders</h3>
      {found?.length === 0 && <p className={ui.note}>No open tender found.</p>}
      <ul className={`${css.rows} ${css.picks}`}>{found?.map((t) => row(t, null))}</ul>
    </div>
  );

  return (
    <Page>
      <div className={css.screen}>
        <header className={css.top}><h1>Check your tender. Find companies that fit.</h1></header>
        <Split label="Result" list={list} open={open} onBack={() => setOpen(false)} back="All tenders">
          {!chosen ? (
            <div className={css.empty}>
              <Icon of={Landmark} size={36} />
              <h2>Choose a tender</h2>
              <ul><li><Icon of={Scale} />Rules that may limit bidders</li><li><Icon of={Users} />Companies that may fit</li><li><Icon of={FileDown} />A report for your files</li></ul>
            </div>
          ) : (
            <>
              <header className={css.head}>
                <h2>{chosen.title}</h2>
                <p className={ui.line}>
                  <span><Icon of={Building2} />{chosen.buyer}</span>
                  {rules?.tender.url && <a href={rules.tender.url} target="_blank" rel="noreferrer"><Icon of={ExternalLink} />Official page</a>}
                  {chosen.saved && saved && <span><Icon of={CircleCheck} />Saved {day(saved.savedAt)}</span>}
                </p>
                {rules && <p className={css.summary}>{rules.summary}</p>}
                {rules && (own || rules.market.typicalBids !== null) && (
                  <dl className={css.numbers}>
                    {own && <div><dt>{Math.round(own.singleBidShare * 100)}%</dt><dd>of {own.lots} past IT contract lots here got only one bid</dd></div>}
                    {rules.market.typicalBids !== null && <div><dt>{rules.market.typicalBids}</dt><dd>bids is typical for similar contracts</dd></div>}
                  </dl>
                )}
              </header>
              <Tabs key={JSON.stringify(chosen.body)} label="Result" value={tab} onChange={setTab} tabs={[
                { id: "rules", word: "Rules", icon: Scale, count: rules?.hurdles.length, panel: rulesError ? <Failed text={rulesError} again={() => check(chosen)} /> : rules ? <Rules check={rules} leftOut={leftOut} onToggle={toggle} /> : <Waiting steps={["Read the tender", "Check every quote", "Add the law"]} /> },
                { id: "fits", word: "Best fits", icon: Users, count: fits ? fits.joined.length + fits.notAsked.length : undefined, panel: (
                  <div aria-live="polite">
                    {news && <p className={ui.done}><Icon of={UserPlus} />{news}</p>}
                    {(fitsError ?? fits?.problem) && <Failed text={(fitsError ?? fits?.problem)!} again={() => findFits(chosen.body, current.current!.signal)} />}
                    {looking && (fits ? <p className={ui.busy}><Icon of={LoaderCircle} />The list changed. Looking again… <Clock /></p> : <Waiting steps={["Read the profiles", "Compare with the tender", "Check past contracts"]} />)}
                    {fits && <Fits fits={fits} fresh={fresh} />}
                  </div>
                ) },
                { id: "report", word: "Report", icon: FileDown, panel: rules ? <Report check={rules} chosen={inReport} fits={fits} waiting={looking} onToggle={toggle} /> : <p className={ui.note}>The rules come first.</p> },
              ]} />
            </>
          )}
        </Split>
      </div>
      {rules && <Paper check={rules} chosen={inReport} fits={fits} />}

      {pasting && (
        <Dialog title="Paste your draft" icon={ClipboardPaste} onClose={() => setPasting(false)}>
          <form className={css.draft} onSubmit={(e) => { e.preventDefault(); checkDraft(); }}>
            <label className={ui.field}><span>Title</span><input required minLength={3} maxLength={300} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
            <label className={ui.field}><span>Total value in euros<small>Optional</small></span><input inputMode="decimal" placeholder="800.000" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} /></label>
            <label className={ui.field}><span>Tender text<small>At least 200 characters</small></span><textarea required minLength={200} maxLength={40000} rows={8} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} /></label>
            {draftError && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />{draftError}</p>}
            <p className={ui.note}>Claude reads this text. Paste nothing confidential.</p>
            <button className={ui.button}><Icon of={Scale} />Check this draft</button>
          </form>
        </Dialog>
      )}
    </Page>
  );
}

/** Real time since it appeared. We do not know how long it takes, so no percentage. */
function Clock() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(id);
  }, []);
  return <time className={css.clock} aria-hidden>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</time>;
}

function Waiting({ steps }: { steps: string[] }) {
  return <div className={css.waiting}><p role="status" className={ui.busy}><Icon of={LoaderCircle} />Working… <Clock /></p><ol>{steps.map((s) => <li key={s}>{s}</li>)}</ol></div>;
}

function Failed({ text, again }: { text: string; again: () => void }) {
  return <p role="alert" className={`${ui.error} ${css.failed}`}><Icon of={TriangleAlert} /><span>{text}</span><button type="button" className={ui.close} onClick={again}><Icon of={RotateCw} />Try again</button></p>;
}
