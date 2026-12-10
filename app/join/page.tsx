"use client";
// For companies: publish a profile and say what interests you, so that public offices can find you.
import { useEffect, useState } from "react";
import type { Company } from "@/lib/registry";
import type { Profile } from "@/lib/types";
import base from "../demo/demo.module.css";
import css from "./join.module.css";

const EMPTY = { name: "", website: "", city: "", size: "small" as Company["size"], services: "", about: "", interests: "", references: "", certificates: "", openToPartners: true, mayPublish: false };
const SIZES = { micro: "Under 10 people", small: "10 to 49", medium: "50 to 249", large: "250 or more" } as const;
const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const cut = (all: string[], items: number) => all.slice(0, items).map((l) => l.slice(0, 150)).join("\n");

async function send<T>(method: string, url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => { throw new Error("No connection. Please try again."); });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

export default function Join() {
  const [form, setForm] = useState(EMPTY);
  const [all, setAll] = useState<Company[]>([]);
  const [mine, setMine] = useState<Record<string, string>>({}); // profile id → key, only in this browser
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<Company | null>(null);

  const load = () => fetch("/api/companies").then((r) => r.json()).then((d) => setAll(d.companies)).catch(() => setError("No connection. Please try again."));
  useEffect(() => { load(); setMine(JSON.parse(localStorage.getItem("my-profiles") ?? "{}")); }, []);
  const remember = (keys: Record<string, string>) => { setMine(keys); localStorage.setItem("my-profiles", JSON.stringify(keys)); };
  const set = (part: Partial<typeof EMPTY>) => setForm((now) => ({ ...now, ...part }));

  async function run(text: string, work: () => Promise<void>) {
    setBusy(text); setError(null);
    try { await work(); } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }

  const fill = () => run("Reading your website…", async () => {
    const p = await send<Profile>("POST", "/api/profile", { url: form.website });
    set({
      name: p.companyName, city: p.city ?? "", size: p.size === "unknown" ? form.size : p.size, services: cut(p.services, 6), about: p.summary.slice(0, 400),
      references: cut(p.references.map((r) => [r.client, r.description].filter(Boolean).join(": ")), 4), certificates: cut(p.certifications, 8),
    });
  });

  const publish = () => run("Publishing…", async () => {
    const { company, key } = await send<{ company: Company; key: string }>("POST", "/api/companies", { ...form, services: lines(form.services), references: lines(form.references), certificates: lines(form.certificates) });
    remember({ ...mine, [company.id]: key }); setJoined(company); setForm(EMPTY); await load();
  });

  const remove = (id: string) => run("Removing…", async () => {
    await send("DELETE", "/api/companies", { id, key: mine[id] });
    const { [id]: _, ...rest } = mine;
    remember(rest); if (joined?.id === id) setJoined(null); await load();
  });

  return (
    <main className={base.page}>
      <header className={base.top}>
        <nav className={base.sides}><a href="/demo">For companies</a><a aria-current="page">Join</a><a href="/buyer">For public offices</a></nav>
        <h1>Let public offices find you.</h1>
        <p>Publish your profile. Say what interests you.</p>
      </header>
      {error && <p role="alert" className={base.error}>{error}</p>}
      {joined && <p role="status" className={css.done}><b>{joined.name} is on the platform.</b> Public offices can find you now.</p>}

      <div className={css.work}>
        <form className={css.form} onSubmit={(e) => { e.preventDefault(); publish(); }}>
          <label className={css.wide}>Website<span className={css.with}><input value={form.website} onChange={(e) => set({ website: e.target.value })} placeholder="example.de" /><button type="button" className={css.second} disabled={!!busy || !form.website} onClick={fill}>Fill in for me</button></span></label>
          <label>Company<input required value={form.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></label>
          <label>City<input value={form.city} maxLength={80} onChange={(e) => set({ city: e.target.value })} /></label>
          <label className={css.wide}>What interests you?<input required value={form.interests} maxLength={300} onChange={(e) => set({ interests: e.target.value })} placeholder="Websites for cities and schools" /></label>
          <label>Services, one per line<textarea required rows={4} value={form.services} onChange={(e) => set({ services: e.target.value })} /></label>
          <label>Past work, one per line<textarea rows={4} value={form.references} onChange={(e) => set({ references: e.target.value })} /></label>
          <label>Certificates, one per line<textarea rows={2} value={form.certificates} onChange={(e) => set({ certificates: e.target.value })} /></label>
          <label>About you<textarea rows={2} maxLength={400} value={form.about} onChange={(e) => set({ about: e.target.value })} /></label>
          <label>People<select value={form.size} onChange={(e) => set({ size: e.target.value as Company["size"] })}>{Object.entries(SIZES).map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select></label>
          <label className={css.check}><input type="checkbox" checked={form.openToPartners} onChange={(e) => set({ openToPartners: e.target.checked })} />Open to partners</label>
          <label className={`${css.check} ${css.wide}`}><input type="checkbox" required checked={form.mayPublish} onChange={(e) => set({ mayPublish: e.target.checked })} />I may publish this. Everyone can see it.</label>
          <p className={`${base.note} ${css.wide}`}>Please add no names, emails or phone numbers.</p>
          <button className={base.ask} disabled={!!busy}>Publish profile</button>
          {busy && <p role="status" className={base.busy}><i />{busy}</p>}
        </form>

        <section>
          <h2>On the platform</h2>
          <ul className={css.cards}>
            {all.map((c) => (
              <li key={c.id}>
                <b>{c.name}</b>{c.example && <em>Example</em>}
                <small>{[c.city, SIZES[c.size]].filter(Boolean).join(" · ")}</small>
                <span>{c.services.slice(0, 3).join(", ")}</span>
                <span><strong>Looking for:</strong> {c.interests}</span>
                {c.website && <a href={c.website} target="_blank" rel="noreferrer nofollow">Website</a>}
                {mine[c.id] && <button type="button" className={css.second} disabled={!!busy} onClick={() => remove(c.id)}>Remove</button>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
