"use client";
// For companies: enter a name, see fitting tenders and grants, what is missing, and which companies could be partners.
// Saved results show at once and work without wifi. "Check live" runs the real thing.
import { ChevronRight, ArrowUpDown, Building2, CalendarClock, CircleCheck, CircleHelp, CircleX, Coins, ExternalLink, Gavel, Globe, History, IdCard, LoaderCircle, MapPin, MousePointerClick, RefreshCw, Search, SlidersHorizontal, Timer, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { SavedExample } from "@/lib/examples";
import type { FirstLook } from "@/lib/first-look";
import type { Recommendation } from "@/lib/funding";
import type { GrantsResponse, MarkStatus, Profile, TenderMatch } from "@/lib/types";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import { Page } from "../ui/Page";
import { Split } from "../ui/Split";
import ui from "../ui/theme.module.css";
import { Facts } from "./Facts";
import css from "./find.module.css";
import { Result } from "./Result";
import { answered, call, clock, day, deadlineOf, fromOf, idOf, saveFile, titleOf, type Answers, type Extra, type Match } from "./shared";
import { Waiting } from "./Waiting";

/** The United Kingdom is a test. Turn it on when the backend knows `country`. */
const SHOW_UK = false;

const EMPTY = { companyName: "", website: "", about: "", city: "", purpose: "", months: "", country: "DE" as "DE" | "UK" };
const PATHS = { history: "/api/history", partners: "/api/partners", coach: "/api/coach" } as const;

export default function Find() {
  const [examples, setExamples] = useState<SavedExample[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [describe, setDescribe] = useState(false); // a text about the company instead of its website
  const [asking, setAsking] = useState(true); // the search form is shown, not the results
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [look, setLook] = useState<FirstLook | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [matches, setMatches] = useState<TenderMatch[] | null>(null);
  const [grants, setGrants] = useState<GrantsResponse | null>(null);
  const [extras, setExtras] = useState<Record<string, Extra>>({});
  const [answers, setAnswers] = useState<Answers>({});
  const [kind, setKind] = useState<"tenders" | "grants" | null>(null); // null until the user chooses
  const [sort, setSort] = useState<"fit" | "deadline">("fit");
  const [picked, setPicked] = useState<string | null>(null);
  const [tip, setTip] = useState<Recommendation | null>(null);
  const [checking, setChecking] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [working, setWorking] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState(""); // the tab of the open result, kept in the address
  const run = useRef(0); // answers of an earlier search are ignored

  useEffect(() => {
    fetch("/api/examples").then((r) => r.json()).then((d) => setExamples(d.examples)).catch(() => setError("The saved examples did not load."));
  }, []);
  useEffect(() => {
    const read = () => {
      const now = location.hash.slice(1);
      setTab(now);
      // On a phone, "back" from the first tab leads to the list.
      if (!now && matchMedia("(max-width: 860px)").matches) setPicked(null);
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  useEffect(() => {
    if (!checking) return;
    const start = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(timer);
  }, [checking]);

  const set = (part: Partial<typeof EMPTY>) => setForm((now) => ({ ...now, ...part }));
  const goal = () => ({ purpose: form.purpose.trim(), durationMonths: Number(form.months) || null });

  function reset() {
    setError(null); setLook(null); setProfile(null); setMatches(null); setGrants(null); setExtras({}); setAnswers({});
    setKind(null); setPicked(null); setSavedAt(null); setWorking({}); setSeconds(0); setAsking(false);
    return ++run.current;
  }

  function showSaved(x: SavedExample) {
    reset(); setChecking(false); setDescribe(false);
    setForm({ ...EMPTY, ...x.input, months: String(x.input.durationMonths ?? "") });
    setSavedAt(x.savedAt); setLook(x.firstLook); setProfile(x.profile); setMatches(x.matches ?? []); setGrants(x.grants);
    const ids = [...Object.keys(x.history), ...Object.keys(x.partners), ...Object.keys(x.coach)];
    setExtras(Object.fromEntries(ids.map((id) => [id, { history: x.history[id], partners: x.partners[id], coach: x.coach[id] }])));
  }

  async function checkLive(e?: FormEvent) {
    e?.preventDefault();
    const id = reset();
    const now = () => id === run.current;
    const country = SHOW_UK ? { country: form.country } : {};
    setChecking(true);
    try {
      const site = describe ? null : form.website;
      call<FirstLook>("/api/first-look", { companyName: form.companyName, ...goal(), website: site, city: form.city || null, ...country }).then((r) => { if (now()) setLook(r); }).catch(() => {});
      const found = await call<Profile>("/api/profile", { companyName: form.companyName, ...(site ? { url: site } : { text: form.about }) });
      if (!now()) return;
      setProfile(found);
      const body = { profile: found, goal: goal(), ...country };
      const results = await Promise.allSettled([
        call<{ matches: TenderMatch[] }>("/api/match", body).then((r) => { if (now()) setMatches(r.matches); }),
        call<GrantsResponse>("/api/grants", body).then((r) => { if (now()) setGrants(r); }),
      ]);
      const failed = results.filter((r) => r.status === "rejected");
      if (failed[0] && now()) { setError((failed[0].reason as Error).message); if (failed.length === 2) setAsking(true); }
    } catch (e) {
      if (!now()) return;
      const { message } = e as Error;
      setAsking(true);
      if (/description of the company/.test(message)) { setDescribe(true); setError("We could not read the website."); } else setError(message);
    } finally {
      if (now()) setChecking(false);
    }
  }

  const tenders = matches?.map((m) => answered(m, answers)) ?? null;
  const programmes = grants?.grants.map((g) => answered(g, answers)) ?? null;
  const shownKind = kind ?? (tenders?.length === 0 && programmes ? "grants" : "tenders");
  const list: Match[] | null = shownKind === "tenders" ? tenders : programmes;
  const sorted = list && (sort === "fit" ? list : [...list].sort((a, b) => (deadlineOf(a) ?? "9999").localeCompare(deadlineOf(b) ?? "9999")));
  const current = sorted?.find((m) => idOf(m) === picked) ?? sorted?.[0] ?? null;
  const id = current && idOf(current);
  const urgent = grants?.recommendations.find((r) => r.kind === "urgent");

  async function find(what: "history" | "partners" | "coach" | "pack") {
    if (!current || !id) return;
    const search = run.current;
    const key = `${what} ${id}`;
    setWorking((w) => ({ ...w, [key]: true })); setError(null);
    try {
      const body = { profile, goal: goal(), match: current };
      if (what === "pack") {
        const pack = await call<{ filename: string; markdown: string }>("/api/pack", body);
        saveFile(pack.filename, pack.markdown, "text/markdown");
      } else {
        const found = await call(PATHS[what], what === "history" && "tender" in current ? { tender: current.tender } : body);
        if (search === run.current) setExtras((all) => ({ ...all, [id]: { ...all[id], [what]: found } }));
      }
    } catch (e) {
      if (search === run.current) setError((e as Error).message);
    } finally {
      if (search === run.current) setWorking((w) => ({ ...w, [key]: false }));
    }
  }

  function answer(requirement: string, status: MarkStatus) {
    if (!id) return;
    setAnswers((a) => ({ ...a, [id]: { ...a[id], [requirement]: status } }));
    // The partner search covered only what was missing at that time, so offer it again for a new point.
    if (status === "missing") setExtras((all) => (all[id]?.partners?.gaps.some((g) => g.requirement === requirement) === false ? { ...all, [id]: { ...all[id], partners: undefined } } : all));
  }

  const alert = error && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />{error}</p>;

  if (asking) return (
    <Page>
      <div className={css.start}>
        <header className={css.hero}>
          <h1>Find public work that fits.</h1>
          <p>Tenders, grants and partners.</p>
          <div aria-hidden="true"><i data-on="met" /><i data-on="met" /><i data-on="met" /><i data-on="partner" /><i /></div>
        </header>
        {alert}
        <form onSubmit={checkLive} className={css.form}>
          {SHOW_UK && (
            <fieldset className={css.options}>
              <legend><Icon of={MapPin} />Country</legend>
              {(["DE", "UK"] as const).map((c) => <label key={c}><input type="radio" name="country" checked={form.country === c} onChange={() => set({ country: c })} />{c === "DE" ? "Germany" : "United Kingdom"}{c === "UK" && <span className={ui.tag}>Beta</span>}</label>)}
            </fieldset>
          )}
          <label className={ui.field}><span><Icon of={Building2} />Company</span><input required minLength={2} maxLength={120} value={form.companyName} onChange={(e) => set({ companyName: e.target.value })} placeholder="Example GmbH" /></label>
          <label className={ui.field}><span><Icon of={MapPin} />City</span><input maxLength={80} value={form.city} onChange={(e) => set({ city: e.target.value })} placeholder="Munich" /></label>
          <div className={`${ui.field} ${css.wide}`}>
            <span>
              <Icon of={describe ? IdCard : Globe} /><label htmlFor="who">{describe ? "Describe your company" : "Website"}</label>
              <button type="button" className={css.inline} onClick={() => setDescribe(!describe)}>{describe ? "Use a website" : "No website?"}</button>
            </span>
            {describe
              ? <textarea id="who" required minLength={30} maxLength={2000} rows={3} value={form.about} onChange={(e) => set({ about: e.target.value })} placeholder="What you do, for whom, and where" />
              : <input id="who" required inputMode="url" autoCapitalize="none" maxLength={200} value={form.website} onChange={(e) => set({ website: e.target.value })} placeholder="example.de" />}
          </div>
          <label className={ui.field}><span><Icon of={Search} />Looking for</span><input required minLength={3} maxLength={500} value={form.purpose} onChange={(e) => set({ purpose: e.target.value })} placeholder="Penetration testing" /></label>
          <label className={ui.field}><span><Icon of={CalendarClock} />Months</span><input type="number" min={1} max={240} value={form.months} onChange={(e) => set({ months: e.target.value })} placeholder="24" /></label>
          <button className={ui.button}><Icon of={Search} />Check live</button>
        </form>
        {examples.length > 0 && (
          <section className={css.examples}>
            <h2>Try an example</h2>
            <div>{examples.map((x) => <button key={x.input.companyName} type="button" className={css.example} onClick={() => showSaved(x)}><b>{x.input.companyName}</b><Icon of={ChevronRight} /></button>)}</div>
          </section>
        )}
      </div>
    </Page>
  );

  const waiting = !matches && !grants;
  return (
    <Page>
      <header className={css.top}>
        <div>
          <h1>{profile?.companyName || form.companyName}</h1>
          {look && <Facts look={look} city={form.city || profile?.city || null} change={() => setAsking(true)} />}
        </div>
        <div className={css.row}>
          {savedAt ? <span className={ui.note}>Saved result, {day(savedAt)}</span> : seconds > 0 && <span className={css.took}><Icon of={checking ? LoaderCircle : Timer} />{clock(seconds)}</span>}
          {savedAt && <button type="button" className={ui.second} onClick={() => checkLive()}><Icon of={RefreshCw} />Check live</button>}
          <button type="button" className={ui.second} onClick={() => { run.current++; setChecking(false); setAsking(true); }}><Icon of={SlidersHorizontal} />Change search</button>
        </div>
      </header>
      {alert}
      {waiting ? checking && <Waiting seconds={seconds} sources={!!look} website={!!profile} look={look} /> : (
        <Split label="Result" back="All results" open={!!picked} onBack={() => { setPicked(null); location.hash = ""; }} list={
          <>
            <div className={css.tools}>
              <div className={css.switch} role="group" aria-label="Show">
                <button type="button" aria-pressed={shownKind === "tenders"} onClick={() => { setKind("tenders"); setPicked(null); }}><Icon of={Gavel} />Tenders<i>{tenders?.length ?? "…"}</i></button>
                <button type="button" aria-pressed={shownKind === "grants"} onClick={() => { setKind("grants"); setPicked(null); }}><Icon of={Coins} />Grants<i>{programmes?.length ?? "…"}</i></button>
              </div>
              <button type="button" className={css.inline} onClick={() => setSort(sort === "fit" ? "deadline" : "fit")}><Icon of={ArrowUpDown} />{sort === "fit" ? "Best fit first" : "Deadline first"}</button>
            </div>
            {!sorted && (checking ? <p role="status" className={ui.busy}><Icon of={LoaderCircle} />Checking each requirement…</p> : <p className={ui.note}>Nothing to show.</p>)}
            {sorted?.length === 0 && <p className={ui.note}>No open {shownKind === "tenders" ? "tender" : "grant"} fits today.</p>}
            <div className={css.list}>{sorted?.map((m) => <Row key={idOf(m)} match={m} on={m === current} pick={() => { setPicked(idOf(m)); location.hash ||= "fit"; }} />)}</div>
            {shownKind === "grants" && urgent && <button type="button" className={css.urgent} onClick={() => setTip(urgent)}><Icon of={TriangleAlert} /><span>{urgent.title}</span></button>}
          </>
        }>
          {current
            ? <Result key={id} tab={tab || "fit"} setTab={(t) => { location.hash = t; }} match={current} profile={profile} extra={extras[id!] ?? {}} mine={answers[id!] ?? {}} working={(what) => !!working[`${what} ${id}`]} find={find} answer={answer} />
            : <p className={css.empty}><Icon of={MousePointerClick} />Choose a result.</p>}
        </Split>
      )}
      {tip && (
        <Dialog title="Act soon" icon={TriangleAlert} onClose={() => setTip(null)}>
          <div className={css.stack}><p><b>{tip.title}</b></p><p>{tip.action}</p><p className={ui.line}>{tip.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer"><Icon of={ExternalLink} size={16} />{s.label}</a>)}</p></div>
        </Dialog>
      )}
    </Page>
  );
}

function Row({ match, on, pick }: { match: Match; on: boolean; pick: () => void }) {
  const { met, toConfirm, missing } = match.eligibility;
  const deadline = deadlineOf(match);
  return (
    <button type="button" className={css.result} aria-pressed={on} onClick={pick}>
      <b>{titleOf(match)}</b>
      <span><Icon of={Building2} size={16} /><em>{fromOf(match)}</em></span>
      <span>
        <Icon of={CalendarClock} size={16} />{deadline ? day(deadline) : "See programme"}
        {met > 0 && <i data-status="met"><Icon of={CircleCheck} size={16} />{met} shown</i>}
        {toConfirm > 0 && <i data-status="ask"><Icon of={CircleHelp} size={16} />{toConfirm} open</i>}
        {missing > 0 && <i data-status="missing"><Icon of={CircleX} size={16} />{missing} missing</i>}
      </span>
    </button>
  );
}
