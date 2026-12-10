"use client";
// For public offices: check the rules of a tender before it goes out, and see which companies may fit it.
import { CalendarClock, ChevronRight, ClipboardPaste, ExternalLink, FileDown, LoaderCircle, RotateCw, Scale, Search, TriangleAlert, UserPlus, Users } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BuyerCheck, findOpenTenders } from "@/lib/buyer";
import type { BestFits } from "@/lib/buyer-fits";
import { parseEuros } from "@/lib/buyer-value";
import type { Company } from "@/lib/registry";
import { Band } from "../ui/Band";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import { Page } from "../ui/Page";
import { Split } from "../ui/Split";
import { Tabs } from "../ui/Tabs";
import ui from "../ui/theme.module.css";
import css from "./buyer.module.css";
import { CallBar, Interested, useInterested, useMyCalls } from "./Calls";
import { Fits } from "./Fits";
import { load } from "./load";
import { Paper, Report } from "./Report";
import { Rules } from "./Rules";

type Found = ReturnType<typeof findOpenTenders>;
const TABS = ["rules", "fits", "report"];
const LOOK_EVERY_MS = 3000;
const JUST_NOW_MS = 5 * 60_000;
const tabInAddress = () => TABS.find((t) => location.hash === `#${t}`);
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

interface Listed { id: string; title: string; buyer: string }
const choice = (t: Listed, saved: boolean) => ({ body: { tenderId: t.id }, id: t.id, title: t.title, buyer: t.buyer, saved });
const loadCompanies = (signal: AbortSignal) => load<{ companies: Company[] }>("/api/companies", { signal }).then((d) => d.companies);

export default function Buyer() {
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [saved, setSaved] = useState<{ savedAt: string; checks: BuyerCheck[] } | null>(null);
  const [draft, setDraft] = useState<{ title: string; text: string; value: string }>({ title: "", text: "", value: "" });
  const [pasting, setPasting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [chosen, setChosen] = useState<{ body: object; id: string; title: string; buyer: string; saved: boolean } | null>(null);
  const [open, setOpen] = useState(false); // a result is shown, not the start screen
  const [tab, setTab] = useState("rules");
  const [rules, setRules] = useState<BuyerCheck | null>(null);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [fits, setFits] = useState<BestFits | null>(null);
  const [fitsError, setFitsError] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]); // who had joined when the best fits were made
  const [news, setNews] = useState<string | null>(null);
  const [leftOut, setLeftOut] = useState<string[]>([]); // quotes of the rules the office does not want in its report
  const my = useMyCalls();
  const current = useRef<AbortController | null>(null);

  /** The address keeps the tab, so "back" works and a link can open a tab. */
  const show = (next: string | null) => {
    if (next) setTab(next);
    setOpen(!!next);
    if ((next ?? undefined) !== tabInAddress()) history.pushState(null, "", next ? `#${next}` : location.pathname);
  };
  useEffect(() => {
    const follow = () => { const wanted = tabInAddress(); setOpen(!!wanted); if (wanted) setTab(wanted); };
    addEventListener("popstate", follow); addEventListener("hashchange", follow);
    return () => { removeEventListener("popstate", follow); removeEventListener("hashchange", follow); };
  }, []);

  useEffect(() => {
    const stop = new AbortController();
    const id = setTimeout(() => {
      load<{ tenders: Found; examples: NonNullable<typeof saved> }>(`/api/buyer-check${words.trim() ? `?q=${encodeURIComponent(words)}` : ""}`, { signal: stop.signal })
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
      const next = await load<BestFits>("/api/buyer-fits", { body, signal });
      if (signal.aborted) return;
      setFits(next);
      const added = before ? all.filter((c) => !before.some((b) => b.id === c.id)) : [];
      // A company that fits shows up in the list as "Joined just now".
      if (added.length) setNews(added.some((c) => next.joined.some((j) => j.id === c.id)) ? null : "New company, no clear fit.");
    } catch (e) {
      if (!signal.aborted) setFitsError((e as Error).message);
    } finally {
      if (!signal.aborted) setLooking(false);
    }
  }, []);

  /** Rules and best fits load side by side. A saved check only needs the best fits. */
  function check(next: NonNullable<typeof chosen>, ready: BuyerCheck | null = null, first = "rules") {
    current.current?.abort();
    const { signal } = (current.current = new AbortController());
    setChosen(next); show(first); setRules(ready); setRulesError(null); setFits(null); setNews(null); setLeftOut([]);
    if (!ready) load<BuyerCheck>("/api/buyer-check", { body: next.body, signal }).then((d) => { if (!signal.aborted) setRules(d); }, (e) => { if (!signal.aborted) setRulesError(e.message); });
    findFits(next.body, signal);
  }

  // A link to a tab, such as /buyer#fits, opens it with the first saved example, or with the one named in ?tender=.
  useEffect(() => {
    const named = new URLSearchParams(location.search).get("tender");
    const wanted = tabInAddress(), example = saved?.checks.find((c) => c.tender.id === named) ?? saved?.checks[0];
    if (wanted && example && !chosen) check(choice(example.tender, true), example, wanted);
  });

  // While "Best fits" is open, look for new companies. Looking is free; Claude is asked again only when the list changed.
  useEffect(() => {
    if (!chosen || !open || tab !== "fits" || looking) return;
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
    document.addEventListener("visibilitychange", look); // at once when someone comes back to this window
    return () => { stopped = true; clearInterval(id); document.removeEventListener("visibilitychange", look); };
  }, [chosen, open, tab, looking, companies, findFits]);

  function checkDraft() {
    const estimatedValueEur = parseEuros(draft.value);
    if (draft.value.trim() && !estimatedValueEur) return setDraftError("We can't read the value. Example: 800.000");
    setDraftError(null); setPasting(false);
    check({ body: { title: draft.title, text: draft.text, estimatedValueEur }, id: "draft", title: draft.title, buyer: "Your draft", saved: false });
  }

  const mine = chosen ? my.calls.find((c) => JSON.stringify(c.body) === JSON.stringify(chosen.body)) : undefined;
  const interested = useInterested(mine, open && tab === "fits");
  const toggle = (quote: string) => setLeftOut((all) => (all.includes(quote) ? all.filter((q) => q !== quote) : [...all, quote]));
  const inReport = rules?.hurdles.filter((h) => !leftOut.includes(h.quote)) ?? [];
  const fresh = new Set(companies.filter((c) => !c.example && Date.now() - Date.parse(c.createdAt) < JUST_NOW_MS).map((c) => c.id));

  const row = (t: Listed, ready: BuyerCheck | null) => (
    <li key={t.id}>
      <button type="button" aria-pressed={open && chosen?.id === t.id && chosen.saved === !!ready} onClick={() => check(choice(t, !!ready), ready)}>
        <span className={css.text}><b>{t.title}</b><span>{t.buyer}</span></span><Icon of={ChevronRight} />
      </button>
    </li>
  );
  const list = (
    <div className={css.side}>
      <div className={css.ask}>
        <label className={ui.field}><span><Icon of={Search} />Search open tenders</span><input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="cleaning, cloud, training" /></label>
        <button type="button" className={ui.second} onClick={() => setPasting(true)}><Icon of={ClipboardPaste} />Paste your draft</button>
      </div>
      {searchError && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />{searchError}</p>}
      {my.calls.length > 0 && !words.trim() && (
        <section>
          <h2>On the platform</h2>
          <ul className={css.rows}>
            {my.calls.map((c) => {
              const ready = saved?.checks.find((s) => s.tender.id === c.tenderId) ?? null;
              return <li key={c.callId}><button type="button" aria-pressed={open && mine?.callId === c.callId} onClick={() => check({ body: c.body, id: c.callId, title: c.title, buyer: c.office, saved: !!ready }, ready, "fits")}><span className={css.text}><b lang="de">{c.title}</b><span>{c.office}</span></span><Icon of={ChevronRight} /></button></li>;
            })}
          </ul>
        </section>
      )}
      {saved && !words.trim() && <section><h2>Try an example</h2><ul className={css.rows}>{saved.checks.map((c) => row(c.tender, c))}</ul></section>}
      {found && <section><h2>Open tenders</h2>{found.length ? <ul className={css.rows}>{found.map((t) => row(t, null))}</ul> : <p className={ui.note}>We found no open tender.</p>}</section>}
    </div>
  );

  return (
    <Page>
      <div className={css.screen}>
        {!open || !chosen ? (
          <div className={css.start}>
            <Band title="Find companies that fit." text="Check your tender first." />
            {list}
          </div>
        ) : (
          <Split label="Result" list={list} open onBack={() => show(null)} back="All tenders">
              <header className={css.head}>
                <p>{mine?.office ?? chosen.buyer}</p>
                <h1>{chosen.title}</h1>
                {"tenderId" in chosen.body && <div>
                  {rules?.tender.deadline && <span><Icon of={CalendarClock} />Until {day(rules.tender.deadline)}</span>}
                  {rules?.tender.url && <a href={rules.tender.url} target="_blank" rel="noreferrer"><Icon of={ExternalLink} />Official page</a>}
                </div>}
                <CallBar key={chosen.id} chosen={chosen} mine={mine} add={my.add} forget={my.forget} />
              </header>
              <Tabs key={JSON.stringify(chosen.body)} label="Result" value={tab} onChange={show} tabs={[
                { id: "rules", word: "Rules", icon: Scale, count: rules?.hurdles.length, panel: rulesError ? <Failed text={rulesError} again={() => check(chosen)} /> : rules ? <Rules check={rules} leftOut={leftOut} onToggle={toggle} /> : <Waiting steps={["Read the tender", "Check every quote", "Add the law"]} /> },
                { id: "fits", word: "Best fits", icon: Users, count: fits ? fits.joined.length + fits.notAsked.length : undefined, panel: (
                  <div aria-live="polite" className={css.groups}>
                    {mine && <Interested key={mine.callId} mine={mine} companies={interested?.companies ?? null} error={interested?.error ?? null} />}
                    <div>
                    {news && <p className={ui.done}><Icon of={UserPlus} />{news}</p>}
                    {(fitsError ?? fits?.problem) && <Failed text={(fitsError ?? fits?.problem)!} again={() => findFits(chosen.body, current.current!.signal)} />}
                    {looking && (fits ? <p className={ui.busy}><Icon of={LoaderCircle} />Someone joined. We look again. <Clock /></p> : <Waiting steps={["Read the profiles", "Compare with your tender", "Check past contracts"]} />)}
                    {fits && <Fits fits={fits} fresh={fresh} interested={new Set(interested?.companies?.map((c) => c.id))} quiet={!!mine} />}
                    </div>
                  </div>
                ) },
                { id: "report", word: "Report", icon: FileDown, count: rules ? inReport.length : undefined, panel: rules ? <Report check={rules} chosen={inReport} fits={fits} waiting={looking} onToggle={toggle} /> : <p className={ui.note}>The rules come first.</p> },
              ]} />
          </Split>
        )}
      </div>
      {rules && <Paper check={rules} chosen={inReport} fits={fits} />}

      {pasting && (
        <Dialog title="Paste your draft" icon={ClipboardPaste} onClose={() => setPasting(false)}>
          <form className={css.draft} onSubmit={(e) => { e.preventDefault(); checkDraft(); }}>
            <label className={ui.field}><span>Title</span><input required minLength={3} maxLength={300} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
            <label className={ui.field}><span>Total value in euros<small>Optional</small></span><input inputMode="decimal" placeholder="800.000" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} /></label>
            <label className={ui.field}><span>Tender text<small>At least 200 characters</small></span><textarea required minLength={200} maxLength={40000} rows={8} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} /></label>
            {draftError && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />{draftError}</p>}
            <p className={ui.note}>Claude reads your text. Please paste nothing confidential.</p>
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
  return <div className={css.waiting}><p role="status" className={ui.busy}><Icon of={LoaderCircle} />We are working on it. <Clock /></p><ol>{steps.map((s) => <li key={s}>{s}</li>)}</ol></div>;
}

function Failed({ text, again }: { text: string; again: () => void }) {
  return <p role="alert" className={`${ui.error} ${css.failed}`}><Icon of={TriangleAlert} /><span>{text}</span><button type="button" className={ui.close} onClick={again}><Icon of={RotateCw} />Try again</button></p>;
}
