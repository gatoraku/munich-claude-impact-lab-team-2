"use client";
// For companies: publish a profile in three short steps, so that public offices can find you.
import { ArrowLeft, ArrowRight, Building2, CalendarClock, Check, ChevronRight, CircleCheck, FileText, Globe, Handshake, IdCard, Info, ListChecks, LoaderCircle, MapPin, Search, ShieldCheck, Trash2, TriangleAlert, UserPlus, Users, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Company } from "@/lib/registry";
import type { Profile } from "@/lib/types";
import { Dialog } from "../ui/Dialog";
import { How } from "../ui/How";
import { Icon } from "../ui/Icon";
import { Page } from "../ui/Page";
import { Tabs } from "../ui/Tabs";
import ui from "../ui/theme.module.css";
import css from "./join.module.css";
import { TagField } from "./TagField";

const EMPTY = { name: "", website: "", city: "", size: "small" as Company["size"], services: [] as string[], about: "", interests: [] as string[], references: [] as string[], certificates: [] as string[], openToPartners: true, mayPublish: false };
const SIZES = { micro: "1 to 9", small: "10 to 49", medium: "50 to 249", large: "250 or more" } as const;
const STEPS = ["Website", "Interests", "Check and publish"];
const cut = (all: string[], items: number) => [...new Set(all.map((x) => x.trim().slice(0, 150)).filter(Boolean))].slice(0, items);
const berlinDay = (time: Date) => time.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const joinedText = (iso: string) => (berlinDay(new Date(iso)) === berlinDay(new Date()) ? "Joined today" : `Joined ${new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Berlin" })}`);

async function send<T>(method: string, url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => { throw new Error("No connection. Please try again."); });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data;
}

export default function Join() {
  const [form, setForm] = useState(EMPTY);
  const [step, setStep] = useState(0);
  const [tab, setTab] = useState("add");
  const [all, setAll] = useState<Company[]>([]);
  const [shown, setShown] = useState<Company | null>(null);
  const [mine, setMine] = useState<Record<string, string>>({}); // profile id → key, only in this browser
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState(false); // "Fill from website" without a website
  const website = useRef<HTMLInputElement>(null);
  const [joined, setJoined] = useState<Company | null>(null);

  const load = () => fetch("/api/companies").then((r) => r.json()).then((d) => setAll(d.companies)).catch(() => setError("No connection. Please try again."));
  useEffect(() => { load(); setMine(JSON.parse(localStorage.getItem("my-profiles") ?? "{}")); }, []);
  const remember = (keys: Record<string, string>) => { setMine(keys); localStorage.setItem("my-profiles", JSON.stringify(keys)); };
  const set = (part: Partial<typeof EMPTY>) => setForm((now) => ({ ...now, ...part }));

  async function run(text: string, work: () => Promise<void>) {
    setBusy(text); setError(null);
    try { await work(); } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }

  function fill() {
    if (form.website.trim()) return read();
    setHint(true); website.current?.focus();
  }
  const read = () => run("Reading your website…", async () => {
    const p = await send<Profile>("POST", "/api/profile", { url: form.website });
    set({
      name: p.companyName, city: p.city ?? "", size: p.size === "unknown" ? form.size : p.size, services: cut(p.services, 6), about: p.summary.slice(0, 400),
      references: cut(p.references.map((r) => [r.client, r.description].filter(Boolean).join(": ")), 4), certificates: cut(p.certifications, 8),
    });
    setStep(1);
  });

  const publish = () => run("Publishing…", async () => {
    const { company, key } = await send<{ company: Company; key: string }>("POST", "/api/companies", { ...form, interests: form.interests.join(", ") });
    remember({ ...mine, [company.id]: key });
    setJoined(company); setForm(EMPTY); setStep(0); setTab("all");
    await load();
  });

  const remove = (id: string) => run("Removing…", async () => {
    setShown(null);
    await send("DELETE", "/api/companies", { id, key: mine[id] });
    const { [id]: _, ...rest } = mine;
    remember(rest); if (joined?.id === id) setJoined(null);
    await load();
  });

  const add = (
    <div className={css.both}>
    <form className={css.form} onSubmit={(e) => { e.preventDefault(); if (step === 2) publish(); else setStep(step + 1); }}>
      <ol className={css.steps}>
        {STEPS.map((word, i) => <li key={word} aria-current={i === step ? "step" : undefined} data-done={i < step}><i>{i < step ? <Icon of={Check} size={16} /> : i + 1}</i>{word}</li>)}
      </ol>
      <div className={`${ui.box} ${css.fields}`} key={step}>
        {step === 0 && (
          <div className={`${ui.field} ${css.wide} ${css.first}`}>
            <span><Icon of={Globe} /><label htmlFor="website">Website</label><small>We read it for you</small></span>
            <div className={css.with}>
              <input ref={website} id="website" aria-describedby="hint" inputMode="url" autoCapitalize="none" value={form.website} maxLength={200} onChange={(e) => { set({ website: e.target.value }); setHint(false); }} placeholder="example.de" />
              <button type="button" className={ui.button} disabled={!!busy} onClick={fill}><Icon of={ListChecks} />Fill from website</button>
            </div>
            <p id="hint" role="status" className={css.hint}>{hint && "Enter a website first."}</p>
          </div>
        )}
        {step === 1 && (
          <>
            <div className={css.wide}><TagField word="Interests" hint="What you look for" icon={Search} required max={4} length={70} values={form.interests} onChange={(interests) => set({ interests })} /></div>
            <label className={`${css.check} ${css.wide}`}><input type="checkbox" checked={form.openToPartners} onChange={(e) => set({ openToPartners: e.target.checked })} /><Icon of={Handshake} />Open to partners</label>
          </>
        )}
        {step === 2 && (
          <>
            <label className={ui.field}><span><Icon of={Building2} />Name</span><input required minLength={2} value={form.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></label>
            <div className={css.pair}>
              <label className={ui.field}><span><Icon of={MapPin} />City</span><input value={form.city} maxLength={80} onChange={(e) => set({ city: e.target.value })} /></label>
              <label className={ui.field}><span><Icon of={Users} />Size</span><select value={form.size} onChange={(e) => set({ size: e.target.value as Company["size"] })}>{Object.entries(SIZES).map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>
            </div>
            <TagField word="Services" hint="What you offer" icon={ListChecks} required max={10} values={form.services} onChange={(services) => set({ services })} />
            <TagField word="References" hint="Public clients, with year" icon={FileText} max={6} values={form.references} onChange={(references) => set({ references })} />
            <TagField word="Certificates" icon={ShieldCheck} max={8} values={form.certificates} onChange={(certificates) => set({ certificates })} />
            <label className={ui.field}><span><Icon of={IdCard} />About<small>Two short sentences</small></span><textarea rows={3} maxLength={400} value={form.about} onChange={(e) => set({ about: e.target.value })} /></label>
          </>
        )}
      </div>
      {step === 2 && (
        <div className={css.consent}>
          <label className={css.check}><input type="checkbox" required checked={form.mayPublish} onChange={(e) => set({ mayPublish: e.target.checked })} />Show my profile to public offices</label>
          <p className={ui.note}>Your profile is public. Add no contact data.</p>
        </div>
      )}
      <div className={css.bar}>
        {step > 0 && <button type="button" className={ui.second} onClick={() => setStep(step - 1)}><Icon of={ArrowLeft} />Back</button>}
        {step === 2
          ? <button className={ui.button} disabled={!!busy}><Icon of={UserPlus} />Publish profile</button>
          : <button className={step === 0 ? ui.second : ui.button} disabled={!!busy}>{step === 0 ? "Fill in myself" : "Next"}<Icon of={ArrowRight} /></button>}
      </div>
    </form>
    <aside className={css.side}>
      {step === 0 && <div className={`${ui.box} ${css.how}`}><h2>How it works</h2><How /></div>}
      <div className={css.preview}><h2>Your public profile</h2><div className={`${ui.box} ${css.card}`}><Card of={{ ...form, interests: form.interests.join(", ") }} /></div></div>
    </aside>
    </div>
  );

  const examples = all.filter((c) => c.example).length;
  const companies = (
    <>
      {examples > 0 && <p className={css.info}><Icon of={Info} />{examples} invented examples</p>}
      <ul className={`${ui.boxes} ${css.cards}`}>
        {all.map((c) => (
          <li key={c.id}>
            <button type="button" className={`${ui.box} ${ui.pick} ${css.card}`} data-new={c.id === joined?.id} onClick={() => setShown(c)}><Card of={c} isNew={c.id === joined?.id} /><Icon of={ChevronRight} size={20} /></button>
          </li>
        ))}
      </ul>
    </>
  );

  return (
    <Page>
      <header className={css.top}><h1>Add your company.</h1><p>Public offices can find you for fitting tenders.</p></header>
      {error && <p role="alert" className={ui.error}><Icon of={TriangleAlert} />{error}</p>}
      {busy && <p role="status" className={ui.busy}><Icon of={LoaderCircle} />{busy}</p>}
      {joined && tab === "all" && <p role="status" className={ui.done}><Icon of={CircleCheck} />Your profile is public.</p>}
      <Tabs label="Join" value={tab} onChange={setTab} tabs={[{ id: "add", word: "Your profile", icon: UserPlus, panel: add }, { id: "all", word: "Companies", icon: Users, count: all.length, panel: companies }]} />
      {shown && (
        <Dialog title={shown.name} icon={Building2} onClose={() => setShown(null)}>
          <div className={css.full}>
            <Checked of={shown} />
            <Facts of={shown} />
            {shown.about && <p>{shown.about}</p>}
            <Part icon={Search} word="Interests" items={[shown.interests]} />
            <Part icon={ListChecks} word="Services" items={shown.services} />
            <Part icon={FileText} word="References" items={shown.references} />
            <Part icon={ShieldCheck} word="Certificates" items={shown.certificates} />
            {mine[shown.id] && <button type="button" className={ui.second} disabled={!!busy} onClick={() => remove(shown.id)}><Icon of={Trash2} />Remove profile</button>}
          </div>
        </Dialog>
      )}
    </Page>
  );
}

/** The same card in the list and, while you type, as a preview. An empty part shows a dashed field. */
function Card({ of: c, isNew }: { of: Pick<Company, "name" | "city" | "size" | "services" | "interests" | "openToPartners"> & Partial<Company>; isNew?: boolean }) {
  return (
    <>
      <span className={ui.square}><Icon of={Building2} /></span>
      <span className={css.text}>
        {c.name ? <b>{c.name}</b> : <span className={css.gap}>Name</span>}
        <span className={ui.line}>{c.city ? <span><Icon of={MapPin} size={16} />{c.city}</span> : <span className={css.gap}>City</span>}{c.openToPartners && <span><Icon of={Handshake} size={16} />Open to partners</span>}</span>
        {c.services.length ? <span className={ui.tags}>{c.services.slice(0, 2).map((x) => <span key={x} className={ui.tag}>{x}</span>)}</span> : <span className={css.gap}>Services</span>}
        <span className={ui.line}>{isNew && <span className={css.new}><Icon of={UserPlus} size={16} />Joined just now</span>}<span>{c.example ? "Invented example" : "Not checked by us"}</span></span>
      </span>
    </>
  );
}

function Facts({ of: c }: { of: Company }) {
  return (
    <p className={ui.line}>
      {c.city && <span><Icon of={MapPin} />{c.city}</span>}<span><Icon of={Users} />{SIZES[c.size]}</span>
      {c.openToPartners && <span><Icon of={Handshake} />Open to partners</span>}
      {c.website && <a href={c.website} target="_blank" rel="noreferrer nofollow"><Icon of={Globe} />Website</a>}
    </p>
  );
}

/** Anyone can publish a profile, so this stands beside the facts every time. */
function Checked({ of: c }: { of: Company }) {
  return (
    <p className={ui.line}>
      <span className={ui.status} data-status="ask"><Icon of={Info} />{c.example ? "Invented example" : "Not checked by us"}</span>
      {!c.example && <span><Icon of={CalendarClock} />{joinedText(c.createdAt)}</span>}
    </p>
  );
}

function Part({ icon, word, items }: { icon: LucideIcon; word: string; items: string[] }) {
  return items.length ? <section><h3><Icon of={icon} />{word}</h3><ul className={ui.tags}>{items.map((x) => <li key={x} className={ui.tag}>{x}</li>)}</ul></section> : null;
}
