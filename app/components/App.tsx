"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import type { MatrixRow } from "@/lib/matrix";
import { answersFrom, withAnswers, type Answers, type YesNo } from "@/lib/answers";
import type { Overview } from "@/lib/standard-cards";
import type { CompanySize, Profile, SearchGoal } from "@/lib/types";
import { sampleProfile, sampleRows } from "./fixture";
import { SAVED_EXAMPLES, SAVED_LABEL, type SavedExample } from "./saved/examples";
import { Matrix } from "./Matrix";
import { Star, Stars } from "./Stars";
import { Loading } from "./Loading";
import type { PreviewPage } from "@/lib/preview";
import type { Screenshot } from "@/lib/reader";
import { validPages } from "./motion/scan";
import SAVED_PREVIEWS from "./saved/previews.json";
import SAVED_SHOTS from "./saved/shots.json";
import { Button, SafeLink, setQuery, StatusMark, statusLabel } from "./ui";
import { readSaved, SAVED_VERSION, validateMatrix, validateProfile } from "./validate";
import { LandingHero } from "./Landing";
import { Intro } from "./Intro";
import { SiteFoot } from "./SiteFoot";
import { SiteHead } from "./SiteHead";
import { ClaudeHandoffBar } from "./ClaudeHandoff";
import { AskMax } from "./AskMax";
import { StoryLanding } from "./StoryLanding";
import { ArrowLeft, ArrowRight, BookOpen, Building2, ChevronRight, Hammer, Snowflake, Volume2, CircleHelp, Eye, FileText, Globe, Lightbulb, ListChecks, Lock, MapPin, ShieldCheck, Trash2, BadgeCheck, ChevronDown, Database, Plug, PencilLine, Search } from "lucide-react";
import { Icon } from "../ui/Icon";

// Christoph's nine purposes (docs/funding-logic.md on main).
const PURPOSES = ["Research & development", "Investment/equipment", "Digitalisation", "Energy/environment", "Consulting", "Hiring/staff", "Founding", "Market entry/export", "Training"];
const SIZES: [CompanySize, string][] = [["unknown", "Not sure yet"], ["micro", "Micro: fewer than 10 people"], ["small", "Small: fewer than 50 people"], ["medium", "Medium: fewer than 250 people"], ["large", "Large: 250 people or more"]];
const YES_NO = [["no", "No"], ["yes", "Yes"], ["unsure", "Not sure"]] as const;

interface Start { url: string; companyName: string; purpose: string; purposeText: string; duration: string; text: string }
interface Saved { start: Start; profile: Profile | null; answers: Answers; rows: MatrixRow[] | null; notes: string[]; overview?: Overview | null }

const EMPTY: Saved = {
  start: { url: "", companyName: "", purpose: "", purposeText: "", duration: "", text: "" },
  profile: null, answers: { started: "", group: "", deMinimis: "", deMinimisAmount: "" }, rows: null, notes: [], overview: null,
};
const STORE = "matrix-session";

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("We could not reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const err = new Error(data?.error || "Something went wrong. Please try again.") as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

// Public, non-secret label for the disclosure; empty means we do not name one.
const PROVIDER = process.env.NEXT_PUBLIC_LLM_PROVIDER_LABEL?.trim() || "an AI model provider";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const host = (u: string) => { try { return new URL(/^https?:\/\//i.test(u.trim()) ? u.trim() : "https://" + u.trim()).hostname.replace(/^www\./, ""); } catch { return ""; } };
// Demo and offline: the real pages read from the saved examples on 10 Dec 2026.
const savedPreview = (u: string) => validPages({ pages: Object.entries(SAVED_PREVIEWS).find(([k]) => host(k) === host(u))?.[1] });
// Demo and offline: a saved real picture of the home page, labelled as saved, never claimed as live.
const savedShot = (u: string): Screenshot | null => validShot((SAVED_SHOTS as Record<string, Screenshot>)[Object.keys(SAVED_SHOTS).find((k) => host(k) === host(u)) ?? ""]);
// Trust boundary: a screenshot is only shown when it is a data-URL image with sane dimensions.
const validShot = (r: unknown): Screenshot | null => {
  const s = r as Screenshot | null;
  return s && typeof s.image === "string" && /^data:image\//.test(s.image) && typeof s.width === "number" && typeof s.height === "number" ? s : null;
};
const lines = (s: string) => s.split("\n");
const clean = (a: string[]) => a.map((x) => x.trim()).filter(Boolean);

export function App() {
  const params = useSearchParams();
  const demo = params.get("demo") === "1";
  const step = params.get("step") ?? "start";
  const [s, setS] = useState<Saved>(EMPTY);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState<"" | "profile" | "matrix">("");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [askText, setAskText] = useState(false);
  const [savedLabel, setSavedLabel] = useState("");
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [filledProfile, setFilledProfile] = useState<Profile | null>(null);
  const [pages, setPages] = useState<PreviewPage[] | null | undefined>(undefined);
  const [shot, setShot] = useState<Screenshot | null | undefined>(undefined);
  const abortRef = useRef<AbortController | null>(null);
  const retryRef = useRef<(() => void) | null>(null);
  const timedOutRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  // The profile lives in the browser only (no accounts, no server storage), so a reload keeps the user's work.
  useEffect(() => {
    // Demo never touches the saved session. Anything not of the current version or shape is cleared.
    if (!demo) try { const saved = readSaved<Saved>(sessionStorage.getItem(STORE)); if (saved) setS(saved); else sessionStorage.removeItem(STORE); } catch {}
    setReady(true);
  }, [demo]);
  useEffect(() => { if (ready && !demo) try { sessionStorage.setItem(STORE, JSON.stringify({ v: SAVED_VERSION, ...s })); } catch {} }, [s, ready, demo]);
  const clearData = () => { try { sessionStorage.removeItem(STORE); } catch {} setS(EMPTY); setAskText(false); setSavedLabel(""); go("start"); };
  // Demo links straight to a later screen fill in the fixture.
  useEffect(() => {
    if (!ready || !demo) return;
    if (step !== "start" && !s.profile) setS((p) => ({ ...p, profile: sampleProfile }));
    if (step === "matrix" && !s.rows) setS((p) => ({ ...p, rows: sampleRows, notes: ["Demo data: these rows are examples, not a real check."] }));
  }, [ready, demo, step, s.profile, s.rows]);
  useEffect(() => {
    if (!busy) return;
    setSeconds(0);
    const t = setInterval(() => setSeconds((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  const go = (next: string) => { setError(""); setQuery({ step: next === "start" ? null : next }, true); window.scrollTo(0, 0); };
  const fillExample = (ex: SavedExample) => { setAskText(false); setSavedLabel(""); setStart({ url: ex.address, companyName: ex.profile.companyName }); };
  const showSaved = (ex: SavedExample) => {
    const [rawPurpose, ...rest] = ex.goal.purpose.split(": ");
    const norm = (v: string) => v.toLowerCase().replace(/&/g, "and").replace(/\//g, "or").replace(/\s+/g, " ").trim();
    const purpose = PURPOSES.find((p) => norm(p) === norm(rawPurpose)) ?? "";
    setS((p) => ({
      ...p, profile: ex.profile, rows: ex.rows, notes: ex.notes, overview: ex.overview ?? null,
      answers: answersFrom(ex.profile.details),
      start: { ...p.start, url: ex.address, companyName: ex.profile.companyName, purpose, purposeText: purpose ? rest.join(": ") : ex.goal.purpose, duration: ex.goal.durationMonths ? String(ex.goal.durationMonths) : "" },
    }));
    setSavedLabel(SAVED_LABEL);
    go("matrix");
  };
  const start = s.start;
  const setStart = (patch: Partial<Start>) => setS((p) => ({ ...p, start: { ...p.start, ...patch } }));
  const setProfile = (patch: Partial<Profile>) => setS((p) => (p.profile ? { ...p, profile: { ...p.profile, ...patch } } : p));
  const setAnswers = (patch: Partial<Answers>) => setS((p) => ({ ...p, answers: { ...p.answers, ...patch } }));

  function beginRequest(retry: () => void): AbortSignal {
    retryRef.current = retry;
    timedOutRef.current = false;
    const ctl = new AbortController();
    abortRef.current = ctl;
    setTimeout(() => { timedOutRef.current = true; ctl.abort(); }, 90_000);
    return ctl.signal;
  }
  const abortMessage = () => timedOutRef.current ? "This took longer than 90 seconds, so we stopped waiting. Your entries are still here." : "Stopped waiting. The check may still finish on the server. Your entries are still here.";

  async function readSite(e?: FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setError(""); setBusy("profile");
    const signal = beginRequest(() => readSite());
    // The pages being read, sent at the same time as the profile call; usually back first. Failure is silent: the plain loading list stays.
    const url = start.url.trim();
    setPages(askText || !url ? null : undefined);
    setShot(askText || !url ? null : undefined);
    if (!askText && url) {
      const mine = (r: PreviewPage[] | null) => { if (!signal.aborted && abortRef.current?.signal === signal) setPages(r); };
      const mineShot = (r: Screenshot | null) => { if (!signal.aborted && abortRef.current?.signal === signal) setShot(r); };
      if (demo) {
        wait(1500).then(() => mine(savedPreview(url)));
        wait(1200).then(() => mineShot(savedShot(url)));
      } else {
        post<unknown>("/api/preview", { url }, signal).then((r) => mine(validPages(r)), () => mine(null));
        post<Screenshot>("/api/preview/screenshot", { url }, signal).then((r) => mineShot(validShot(r)), () => mineShot(null));
      }
    }
    const saved = SAVED_EXAMPLES.find((ex) => host(ex.address) === host(url));
    try {
      const body = { companyName: start.companyName.trim().slice(0, 200) || undefined, url: askText ? undefined : start.url.trim().slice(0, 500) || undefined, text: askText ? start.text.trim().slice(0, 20_000) : undefined };
      const profile = demo ? (await wait(params.get("slow") === "1" ? 8000 : 2800), saved && !askText ? saved.profile : { ...sampleProfile, website: start.url || sampleProfile.website, companyName: start.companyName || sampleProfile.companyName }) : await post<Profile>("/api/profile", body, signal);
      if (signal.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
      validateProfile(profile);
      if (!profile.summary.trim() && clean(profile.services).length === 0) {
        setAskText(true);
        throw new Error("We could not read enough from that site. Please paste a short description of the company below.");
      }
      setSavedLabel("");
      setS((p) => ({ ...p, profile, rows: null, notes: [], overview: null }));
      setFilledProfile(profile);
      setBusy("");
      if (demo && params.get("stay") === "1") return; // demo only: hold the filled scanner for screenshots
      await wait(650);
      setFilledProfile(null);
      go("review");
      return;
    } catch (err) {
      if ((err as Error).name === "AbortError") { setError(abortMessage()); return; }
      setError((err as Error).message);
      const status = (err as Error & { status?: number }).status;
      // Only the reader failure switches to the pasted description (too little text does so above). Network, 400 and other 422 errors keep the address form.
      // ponytail: lib/http.ts answers 422 for every user error, so match lib/profile.ts wording; a distinct status there is the real fix.
      if (!demo && !askText && status === 422 && /could not read that website/i.test((err as Error).message)) setAskText(true);
    } finally { setBusy(""); abortRef.current = null; }
  }

  async function match(e?: FormEvent) {
    e?.preventDefault();
    if (busy || !s.profile) return;
    setError(""); setBusy("matrix");
    const signal = beginRequest(() => match());
    const a = s.answers;
    const purpose = [start.purpose, start.purposeText.trim().slice(0, 500)].filter(Boolean).join(": ");
    const lim = (v: string) => v.trim().slice(0, 2000);
    const profile: Profile = {
      ...s.profile, companyName: lim(s.profile.companyName), summary: lim(s.profile.summary),
      services: clean(s.profile.services).slice(0, 60), technologies: clean(s.profile.technologies).slice(0, 60), certifications: clean(s.profile.certifications).slice(0, 60),
      city: s.profile.city?.trim().slice(0, 2000) || null, country: s.profile.country?.trim().slice(0, 2000) || null,
      details: withAnswers(s.profile.details, a, purpose),
    };
    const months = parseInt(start.duration, 10);
    const goal: SearchGoal = { purpose, durationMonths: months >= 1 && months <= 240 ? months : null };
    try {
      if (JSON.stringify({ profile, goal }).length >= 60_000) throw new Error("The profile is too long. Shorten a field and try again.");
      const res = demo ? (await wait(params.get("slow") === "1" ? 8000 : 3400), { rows: sampleRows, notes: ["Demo data: these rows are examples, not a real check."], overview: null }) : await post<{ rows: MatrixRow[]; notes: string[]; overview?: Overview | null }>("/api/matrix", { profile, goal }, signal);
      if (signal.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
      validateMatrix(res);
      setSavedLabel("");
      setS((p) => ({ ...p, profile, rows: res.rows, notes: res.notes, overview: res.overview ?? null }));
      go("matrix");
    } catch (err) {
      if ((err as Error).name === "AbortError") { setError(abortMessage()); return; }
      setError((err as Error).message);
    } finally { setBusy(""); abortRef.current = null; }
  }

  useEffect(() => { if (ready) headingRef.current?.focus(); }, [ready, step, s.profile?.companyName]);

  if (!ready) return <main className="page" />;
  const screen = step === "matrix" && s.rows && s.profile ? "matrix" : step !== "start" && s.profile ? "review" : "start";
  const progress = busy === "profile" ? "Reading the website and drafting a profile. This can take up to a minute."
    : busy === "matrix" ? "Checking grants and tenders against the profile. This can take up to 90 seconds." : "";

  const stepIndex = screen === "matrix" ? 2 : screen === "review" ? 1 : 0;
  return (
    <main className="page">
      <SiteHead home={demo ? "/?demo=1" : "/"}>
        {(screen !== "start" || busy || filledProfile) && <>
        <div className="head-right">
          <ol className="steps" aria-label="Progress">
            {["Website", "Profile", "Results"].map((label, i) => (
              <li key={label} aria-current={i === stepIndex ? "step" : undefined} className={i <= stepIndex ? "step-lit" : "step-dim"}>
                <Star size={12} /><span className="sr-only">Step {i + 1} of 3, </span>{label}
              </li>
            ))}
          </ol>
        </div>
        </>}
      </SiteHead>

      <div className="live" aria-live="polite">
        {progress && <p className="sr-only">{progress}</p>}
        {error && (
          <p className="error"><span aria-hidden="true">✕ </span>{error} {retryRef.current && !busy && <button type="button" className="link-btn error-retry" onClick={() => retryRef.current?.()}>Retry</button>}</p>
        )}
      </div>

      {((busy as string) === "profile" || filledProfile) && <Loading stage="A" address={start.url} seconds={seconds} filled={filledProfile} pages={pages} shot={shot} onCancel={() => abortRef.current?.abort()} />}
      {(busy as string) === "matrix" && <Loading stage="B" seconds={seconds} onCancel={() => abortRef.current?.abort()} />}

      {screen === "start" && !busy && !filledProfile && (
        <>
        <Intro />
        <StoryLanding heroForm={
        <>
        <LandingHero headingRef={headingRef} />
        <form className="start-form" id="start-field" onSubmit={readSite}>
          {!askText ? (
            <div className="hero-field">
              <label className="field hero-label">
                <span>Website address</span>
                <input type="text" required maxLength={500} inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="example.com" value={start.url} onChange={(e) => setStart({ url: e.target.value })} />
              </label>
              <Button type="submit" busy={(busy as string) === "profile"} className="hero-btn"><Search size={20} aria-hidden="true" /> Read the website</Button>
            </div>
          ) : (
            <label className="field">
              <span>Short description of the company</span>
              <textarea required rows={6} minLength={30} maxLength={20_000} value={start.text} onChange={(e) => setStart({ text: e.target.value })} placeholder="What the company does, where it is based, how many people work there." />
              <small className="counter num">{start.text.length} / 20,000 · at least 30</small>
            </label>
          )}
          {!askText && (
            <div className="examples">
              <p className="examples-label" id="examples-label"><Icon of={Lightbulb} size={16} /> Or try an example</p>
              <ul aria-labelledby="examples-label">
                {([
                  { domain: "kiutra.com", does: "Cooling for quantum labs", icon: Snowflake, saved: SAVED_EXAMPLES[0] },
                  { domain: "wilhelm-bauschlosserei.de", does: "Steel stairs and railings", icon: Hammer, saved: SAVED_EXAMPLES[1] },
                  { domain: "aware7.de", does: "IT security testing", icon: ShieldCheck, saved: SAVED_EXAMPLES[2] },
                  { domain: "hallowelt.com", does: "Wiki software", icon: BookOpen, name: "Hallo Welt! GmbH" },
                  { domain: "datakustik.com", does: "Noise mapping software", icon: Volume2, name: "DataKustik GmbH" },
                ] as { domain: string; does: string; icon: typeof Eye; saved?: SavedExample; name?: string }[]).map((x) => (
                  <li key={x.domain} className="example ex-card">
                    <span className="ex-icon"><Icon of={x.icon} size={20} /></span>
                    <span className="ex-text">
                      <button type="button" className="chip" onClick={() => fillExample(x.saved ?? ({ address: "https://" + x.domain, profile: { companyName: x.name } } as SavedExample))} aria-label={"Fill in " + x.domain}>{x.domain}</button>
                      <span className="ex-does">{x.does}</span>
                    </span>
                    {x.saved
                      ? <button type="button" className="btn btn-quiet example-saved" onClick={() => showSaved(x.saved!)} aria-label={"See result. Saved result for " + x.domain}><Icon of={Eye} size={16} /> See result</button>
                      : <button type="button" className="btn btn-quiet example-saved" onClick={() => fillExample({ address: "https://" + x.domain, profile: { companyName: x.name } } as SavedExample)} aria-label={"Fill in the address " + x.domain}><Icon of={PencilLine} size={16} /> Fill it in</button>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {askText && (
            <div className="start-more">
              <button type="button" className="link-btn mode-switch" onClick={() => { setAskText(false); setError(""); }}><Icon of={Globe} /> Use the website address instead</button>
            </div>
          )}
          {askText && <Button type="submit" busy={(busy as string) === "profile"}>Draft the profile</Button>}
        </form>
        <details className="more-info" id="privacy">
          <summary><Lock size={18} aria-hidden="true" /><span><b>Good to know, and more options</b><small>Your text goes to Jina and {PROVIDER}. Nothing is stored on our server.</small></span><ChevronDown className="more-chev" size={20} aria-hidden="true" /></summary>
          <div className="more-actions">
            {!askText && <button type="button" className="link-btn" onClick={() => { setAskText(true); setError(""); setTimeout(() => document.querySelector<HTMLTextAreaElement>("#start-field textarea")?.focus(), 0); }}><Icon of={FileText} /> No public website? Paste a description instead</button>}
            <button type="button" className="disclosure-btn" aria-expanded={optionalOpen} aria-controls="optional-fields" onClick={() => setOptionalOpen(!optionalOpen)}><Icon of={ChevronRight} /> Optional details</button>
          </div>
          <div id="optional-fields" hidden={!optionalOpen}>
          <label className="field">
            <span>Company name <small>optional</small></span>
            <input autoComplete="organization" maxLength={200} value={start.companyName} onChange={(e) => setStart({ companyName: e.target.value })} />
          </label>
          <div className="row2">
            <label className="field">
              <span>What should be funded?</span>
              <select value={start.purpose} onChange={(e) => setStart({ purpose: e.target.value })}>
                <option value="">Choose a purpose</option>
                {PURPOSES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Duration in months <small>optional</small></span>
              <input type="number" inputMode="numeric" min={1} max={240} value={start.duration} onChange={(e) => setStart({ duration: e.target.value })} />
            </label>
          </div>
          <label className="field">
            <span>The project in your own words <small>optional</small></span>
            <input value={start.purposeText} maxLength={500} onChange={(e) => setStart({ purposeText: e.target.value })} placeholder="For example: a new sensor housing made of recycled aluminium" />
            <small className="counter num">{start.purposeText.length} / 500</small>
          </label>
          </div>
          <div className="more-grid">
            <div>
              <strong>What we search</strong>
              <ul>
                <li><Database size={16} aria-hidden="true" />1,531 grants and 1,786 tenders from Germany and the EU</li>
                <li><MapPin size={16} aria-hidden="true" /><a href="#countries">UK, US and Canada in Claude (beta)</a></li>
                <li><Plug size={16} aria-hidden="true" /><a href="#ways">Also inside Claude</a></li>
                <li><BadgeCheck size={16} aria-hidden="true" />No login needed</li>
              </ul>
            </div>
            <div>
              <strong>What leaves this page</strong>
              <ul>
                <li><Globe size={16} aria-hidden="true" />Website address: to the reader service Jina (third party)</li>
                <li><FileText size={16} aria-hidden="true" />Site text, profile, answers and purpose: to {PROVIDER}</li>
                <li><ShieldCheck size={16} aria-hidden="true" />Public websites only. No confidential details.</li>
                <li><Lock size={16} aria-hidden="true" />Nothing stored on our server. This tab keeps your entries until you close it or clear them.</li>
              </ul>
              <button type="button" className="link-btn clear-data" onClick={clearData}><Trash2 size={16} aria-hidden="true" /> Clear data in this tab</button>
            </div>
          </div>
        </details>
        </>
        } />
        </>
      )}

      {screen === "review" && (busy as string) !== "matrix" && s.profile && (() => {
        const prof = s.profile;
        const readCount = [prof.companyName, prof.summary, prof.services.join(""), prof.technologies.join(""), prof.city ?? "", prof.country ?? "", prof.size !== "unknown" ? "x" : "", prof.certifications.join("")].filter((v) => v.trim()).length;
        const answered = [start.purpose ? 1 : 0, s.answers.started ? 1 : 0, s.answers.group ? 1 : 0, s.answers.deMinimis ? 1 : 0].reduce((a, b) => a + b, 0);
        return (
        <form onSubmit={match}>
          <div className="review-head">
            <div>
              <h1 ref={headingRef} tabIndex={-1}>Check the profile</h1>
              <p>Claude filled this in from {prof.website ? <SafeLink href={prof.website}>the website</SafeLink> : "your description"}. Please correct what is wrong.</p>
            </div>
            <Meter value={readCount} of={8} label="fields filled" />
          </div>
          <div className="review-grid">
            <div className="review-fields">
              <section className="rv-card" aria-labelledby="rv-company"><h2 id="rv-company" className="rv-title"><span><Icon of={Building2} /> Company</span></h2>
                <label className="field"><span>Company name</span><input maxLength={2000} value={prof.companyName} onChange={(e) => setProfile({ companyName: e.target.value })} /></label>
                <label className="field"><span>Summary</span><textarea rows={4} maxLength={2000} value={prof.summary} onChange={(e) => setProfile({ summary: e.target.value })} /></label>
              </section>
              <section className="rv-card" aria-labelledby="rv-what"><h2 id="rv-what" className="rv-title"><span><Icon of={ListChecks} /> What it does</span></h2>
                <label className="field"><span>Services <small>one per line, at most 60</small></span><textarea rows={4} value={prof.services.join("\n")} onChange={(e) => setProfile({ services: lines(e.target.value).slice(0, 60) })} /></label>
                <label className="field"><span>Technologies <small>one per line, at most 60</small></span><textarea rows={3} value={prof.technologies.join("\n")} onChange={(e) => setProfile({ technologies: lines(e.target.value).slice(0, 60) })} /></label>
              </section>
              <section className="rv-card" aria-labelledby="rv-where"><h2 id="rv-where" className="rv-title"><span><Icon of={MapPin} /> Where</span></h2>
                <div className="row2">
                  <label className="field"><span>City</span><input maxLength={2000} autoComplete="address-level2" value={prof.city ?? ""} onChange={(e) => setProfile({ city: e.target.value })} /></label>
                  <label className="field"><span>Country</span><input maxLength={2000} autoComplete="country-name" value={prof.country ?? ""} onChange={(e) => setProfile({ country: e.target.value })} /></label>
                </div>
                {!prof.city?.trim() && <p className="hint">No city: region checks show a question mark.</p>}
              </section>
              <section className="rv-card" aria-labelledby="rv-cert"><h2 id="rv-cert" className="rv-title"><span><Icon of={ShieldCheck} /> Certifications</span></h2>
                <label className="field"><span><span className="sr-only">Certifications </span><small>one per line, at most 60</small></span><textarea rows={2} value={prof.certifications.join("\n")} onChange={(e) => setProfile({ certifications: lines(e.target.value).slice(0, 60) })} /></label>
              </section>
            </div>
            <aside className="review-side">
              <div className="rv-side-head">
                <h2 className="rv-title"><span><Icon of={CircleHelp} /> Four questions</span></h2>
                <div aria-live="polite"><Meter value={answered} of={4} label="answered" /></div>
              </div>
              <div className="q">
                <h3 className="q-title"><QNumber n={1} />What should be funded?</h3>
                <label className="field"><span>Purpose <small>optional</small></span>
                  <select value={start.purpose} onChange={(e) => setStart({ purpose: e.target.value })}>
                    <option value="">Not sure yet</option>
                    {PURPOSES.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </label>
                <label className="field"><span>In your own words <small>optional</small></span><input maxLength={500} value={start.purposeText} onChange={(e) => setStart({ purposeText: e.target.value })} /><small className="counter num">{start.purposeText.length} / 500</small></label>
              </div>
              <Choice n={2} title="Has the project already started?" hint="Begun, or contracts signed." value={s.answers.started} onChange={(v) => setAnswers({ started: v })} name="started" />
              <div className="q">
                <h3 className="q-title"><QNumber n={3} />Size and group</h3>
                <label className="field"><span>Company size</span>
                  <select value={prof.size} onChange={(e) => setProfile({ size: e.target.value as CompanySize })}>
                    {SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <Choice title="Linked to other companies (25% or more)?" value={s.answers.group} onChange={(v) => setAnswers({ group: v })} name="group" />
              </div>
              <Choice n={4} title="De-minimis aid in the last three years?" hint="Cap: €300,000 with linked companies." value={s.answers.deMinimis} onChange={(v) => setAnswers({ deMinimis: v })} name="deminimis" />
              {s.answers.deMinimis === "yes" && (
                <label className="field"><span>Roughly how much? <small>optional</small></span><input maxLength={2000} value={s.answers.deMinimisAmount} onChange={(e) => setAnswers({ deMinimisAmount: e.target.value })} placeholder="e.g. €40,000" /></label>
              )}
              {prof.openQuestions.length > 0 && (
                <section className="open-q" aria-labelledby="openq">
                  <h3 id="openq"><Icon of={Lightbulb} /> Good to know before applying</h3>
                  <ul>{prof.openQuestions.map((q) => <li key={q}>{q}</li>)}</ul>
                </section>
              )}
            </aside>
          </div>
          <div className="sticky-bar">
            <span className="sticky-note">Fields, answers and purpose go to {PROVIDER}. No confidential details.</span>
            <button type="button" className="btn btn-quiet" onClick={() => go("start")}><Icon of={ArrowLeft} /> Back</button>
            <Button type="submit" busy={(busy as string) === "matrix"}>Find fits <Icon of={ArrowRight} /></Button>
          </div>
        </form>
        );
      })()}

      {screen === "matrix" && s.rows && s.profile && (
        <>
          <AskMax profile={s.profile} rows={s.rows} demo={demo} />
          <ClaudeHandoffBar profile={s.profile} rows={s.rows} />
          {savedLabel && <p className="saved-label" role="status">{savedLabel}</p>}
          <Matrix rows={s.rows} notes={s.notes} overview={s.overview} company={s.profile.companyName} purpose={[start.purpose, start.purposeText].filter(Boolean).join(": ")}
            profileLines={[
              s.profile.city ? "City: " + s.profile.city + (s.profile.country ? ", " + s.profile.country : "") : "",
              "Size: " + (SIZES.find(([v]) => v === s.profile!.size)?.[1] ?? "Not sure yet"),
              clean(s.profile.services).length ? "Services: " + clean(s.profile.services).slice(0, 8).join(", ") : "",
            ].filter(Boolean)} onEdit={() => go("review")} />
        </>
      )}
      <SiteFoot />
    </main>
  );
}

const QNumber = ({ n }: { n: number }) => <span className="q-n num">{n}</span>;

/** A small bar with its words: "4 of 8 fields filled". */
function Meter({ value, of, label }: { value: number; of: number; label: string }) {
  return (
    <p className="meter"><span className="meter-dots" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className={i < value ? "on" : ""} />)}</span><span className="num">{value} of {of} {label}</span></p>
  );
}

function Choice({ n, title, hint, name, value, onChange }: { n?: number; title: string; hint?: string; name: string; value: YesNo; onChange: (v: YesNo) => void }) {
  return (
    <fieldset className="q choice">
      <legend className="q-title">{n && <QNumber n={n} />}{title}</legend>
      {hint && <p className="hint">{hint}</p>}
      <div className="radios">
        {YES_NO.map(([v, l], i) => (
          <label key={v} className="radio">
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} required={i === 0} />
            {l}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
