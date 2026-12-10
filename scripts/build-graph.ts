// Builds docs/graph/graph.json: every open grant and tender, linked to shared theme and place hubs,
// for the network view in docs/graph/index.html. Run: bun scripts/build-graph.ts
import { writeFile } from "node:fs/promises";
import cascade from "../data/grants-cascade.json";
import grantData from "../data/grants.json";
import euTenders from "../data/tenders-eu.json";
import examples from "../data/examples.json";
import national from "../data/tenders-national.json";
import ted from "../data/tenders.json";
import { factsFor, purposesOf } from "../lib/facts";
import { homeState } from "../lib/grants";
import type { Grant, Tender } from "../lib/types";

const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

// Themes shared by grants (through the 9 purposes) and tenders (through the first two digits of the CPV code).
const THEMES: { id: string; label: string; purposes: string[]; cpv: string[] }[] = [
  { id: "digital", label: "Digital & IT", purposes: ["digitalisation"], cpv: ["72", "48", "30", "32"] },
  { id: "research", label: "Research & innovation", purposes: ["research"], cpv: ["73"] },
  { id: "energy", label: "Energy & environment", purposes: ["energy"], cpv: ["09", "31", "38", "90"] },
  { id: "advice", label: "Consulting & services", purposes: ["consulting"], cpv: ["79", "71", "66", "75", "98"] },
  { id: "training", label: "Training & education", purposes: ["training"], cpv: ["80", "92"] },
  { id: "founding", label: "Founding", purposes: ["founding"], cpv: [] },
  { id: "investment", label: "Investment & equipment", purposes: ["investment"], cpv: ["39", "42", "44", "45", "50", "51"] },
  { id: "hiring", label: "Hiring & staff", purposes: ["hiring"], cpv: [] },
  { id: "export", label: "Export & markets", purposes: ["export"], cpv: [] },
];
// Cascade calls carry no purpose tags, so their title and keywords decide.
const WORDS: [string, RegExp][] = [
  ["digital", /digital|software|\bAI\b|artificial intelligence|data|cyber|cloud|robot|photonic|chip|semiconductor|5G|6G|quantum/i],
  ["research", /research|innovation|pilot|prototype|experiment|technolog/i],
  ["energy", /energy|climate|green|circular|sustainab|biodiversit|hydrogen|clean|environment/i],
  ["training", /training|education|skills|traineeship|internship|student|school/i],
  ["founding", /start-?up|founder|entrepreneur|accelerat|incubat|scale-?up/i],
  ["advice", /support services|coaching|mentoring|advisory|consult/i],
];
const OTHER = { id: "other", label: "Other supplies & services" };
const STATES = ["Baden-Württemberg", "Bayern", "Berlin", "Brandenburg", "Bremen", "Hamburg", "Hessen", "Mecklenburg-Vorpommern", "Niedersachsen",
  "Nordrhein-Westfalen", "Rheinland-Pfalz", "Saarland", "Sachsen", "Sachsen-Anhalt", "Schleswig-Holstein", "Thüringen"];

type Hub = { id: string; label: string; kind: "theme" | "place" };
const hubs: Hub[] = [
  ...THEMES.map((t) => ({ id: `theme:${t.id}`, label: t.label, kind: "theme" as const })),
  { id: `theme:${OTHER.id}`, label: OTHER.label, kind: "theme" },
  { id: "place:eu", label: "European Union", kind: "place" },
  { id: "place:de", label: "Germany (federal)", kind: "place" },
  ...STATES.map((s) => ({ id: `place:${s}`, label: s, kind: "place" as const })),
];
const hubIndex = new Map(hubs.map((h, i) => [h.id, i]));
const at = (id: string) => hubIndex.get(id)!;

type Item = { id: string; t: string; k: "g" | "c" | "t"; f: string; d: string | null; u: string; s?: string; ty?: string; x?: { r: string; m: string; n: string; v: boolean }; h: number[] };
const items: Item[] = [];

for (const g of [...(grantData as Grant[]), ...(cascade as Grant[])]) {
  if (g.deadline && g.deadline < today) continue;
  const words = `${g.title} ${g.keywords.join(" ")}`;
  const themes = g.id.startsWith("eu-fstp-")
    ? WORDS.filter(([, re]) => re.test(words)).map(([id]) => at(`theme:${id}`))
    : THEMES.filter((t) => t.purposes.some((p) => purposesOf(g).includes(p))).map((t) => at(`theme:${t.id}`));
  const places = g.level === "eu" ? [at("place:eu")] : g.level === "federal" || !g.regions.length ? [at("place:de")] : g.regions.filter((r) => hubIndex.has(`place:${r}`)).map((r) => at(`place:${r}`));
  const facts = factsFor(g.id);
  const status = facts?.status;
  items.push({
    id: g.id, t: g.title.slice(0, 160), k: g.id.startsWith("eu-fstp-") ? "c" : "g", f: g.funder.slice(0, 120), d: g.deadline ?? facts?.deadline ?? null, u: g.url,
    ...(facts ? { x: { r: facts.fundingRate, m: facts.maxAmount, n: facts.statusNote, v: facts.verified } } : {}),
    ...(status && status !== "open" ? { s: status } : {}), ty: g.fundingTypes.join(", "), h: [...themes, ...places],
  });
}

for (const t of [...(ted as Tender[]), ...(national as Tender[]), ...(euTenders as Tender[])]) {
  if (t.deadline < today) continue;
  const divisions = new Set(t.cpv.map((c) => c.slice(0, 2)));
  const themes = THEMES.filter((th) => th.cpv.some((c) => divisions.has(c))).map((th) => at(`theme:${th.id}`));
  const state = t.id.startsWith("eu-tender-") ? null : homeState({ city: t.buyerCity });
  const place = t.id.startsWith("eu-tender-") ? "place:eu" : state && hubIndex.has(`place:${state}`) ? `place:${state}` : "place:de";
  items.push({ id: t.id, t: t.title.slice(0, 160), k: "t", f: t.buyer.slice(0, 120), d: t.deadline, u: t.url, h: [...(themes.length ? themes : [at("theme:other")]), at(place)] });
}

// Vahid's saved demo companies (data/examples.json) and what the app matched for each, strongest first.
// The map places a rocket for each one where its matches sit.
const ids = new Set(items.map((i) => i.id));
const WEIGHT: Record<string, number> = { strong: 3, partial: 2, possible: 1.5 };
const companies = (examples as any[]).map((e) => {
  const found = new Map<string, { id: string; fit: string; why: string; w: number }>();
  const add = (id: string, fit: string, why: string, w: number) => {
    if (!ids.has(id)) return; // closed since, or not in the open lists
    const had = found.get(id);
    if (!had || had.w < w) found.set(id, { id, fit, why: (why ?? "").slice(0, 260), w });
  };
  for (const m of e.matches ?? []) add(m.tender.id, m.fit, m.summary, WEIGHT[m.fit] ?? 1);
  for (const g of e.grants?.grants ?? []) add(g.grant.id, g.fit, g.summary, WEIGHT[g.fit] ?? 1);
  for (const t of e.firstLook?.tenders ?? []) add(t.tender.id, t.view, (t.reasons ?? []).join(" "), (WEIGHT[t.view] ?? 1) * 0.6);
  for (const g of e.firstLook?.grants ?? []) add(g.grant.id, "first look", "", 0.8);
  const p = e.profile ?? {};
  return {
    name: e.input.companyName, city: p.city ?? e.input.city, state: homeState({ city: p.city ?? e.input.city }),
    purpose: e.input.purpose, summary: (p.summary ?? "").slice(0, 300), website: p.website ?? e.input.website,
    matches: [...found.values()].sort((a, b) => b.w - a.w),
  };
});

const counts = { grants: items.filter((i) => i.k === "g").length, cascade: items.filter((i) => i.k === "c").length, tenders: items.filter((i) => i.k === "t").length };
await writeFile(new URL("../docs/graph/graph.json", import.meta.url), JSON.stringify({ built: today, counts, hubs, items, companies }));
console.log(companies.map((c) => `${c.name} (${c.state}): ${c.matches.length} matches`).join("\n"));
console.log(`${items.length} items (${JSON.stringify(counts)}), ${hubs.length} hubs, ${items.reduce((n, i) => n + i.h.length, 0)} links.`);
