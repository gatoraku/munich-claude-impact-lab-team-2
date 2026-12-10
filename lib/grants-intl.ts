// Funding outside Germany. The word matching itself is matchGrants in ./grants; this file picks the right programmes.
import grantData from "../data/grants.json";
import ukData from "../data/grants-uk.json";
import { matchGrants, type GrantMatch } from "./grants";
import { fold, type PlaceHints } from "./places";
import type { Grant } from "./types";

const EU: Record<string, string> = {
  at: "austria,oesterreich", be: "belgium,belgien", bg: "bulgaria,bulgarien", hr: "croatia,kroatien", cy: "cyprus,zypern", cz: "czechia,czech republic,tschechien", dk: "denmark,daenemark",
  ee: "estonia,estland", fi: "finland,finnland", fr: "france,frankreich", gr: "greece,griechenland", hu: "hungary,ungarn", ie: "ireland,irland", it: "italy,italien,italia", lv: "latvia,lettland",
  lt: "lithuania,litauen", lu: "luxembourg,luxemburg", mt: "malta", nl: "netherlands,the netherlands,niederlande,holland", pl: "poland,polen,polska", pt: "portugal", ro: "romania,rumaenien",
  sk: "slovakia,slowakei", si: "slovenia,slowenien", es: "spain,spanien,espana", se: "sweden,schweden",
};
const GERMANY = "de,deu,ger,brd,germany,deutschland,bundesrepublik deutschland,federal republic of germany";
const UK = "gb,uk,gbr,united kingdom,great britain,england,scotland,wales,northern ireland,vereinigtes koenigreich,grossbritannien";

export type FundingArea = "germany" | "uk" | "eu" | "none";

/** An empty country means Germany, as in the rest of the app. "none" is a country we have no data for. */
export function fundingArea(country: string | null | undefined): FundingArea {
  const name = fold(country ?? "").trim();
  const is = (names: string) => names.split(",").includes(name);
  if (!name || is(GERMANY)) return "germany";
  if (is(UK)) return "uk";
  return Object.entries(EU).some(([code, names]) => name === code || is(names)) ? "eu" : "none";
}

/** One line to show above the results, so nobody takes a short list for the whole picture. */
export const COVERAGE: Record<FundingArea, string> = {
  germany: "German federal and state programmes and open EU calls.",
  uk: "Open UK funding from GOV.UK, Find a grant and Innovate UK, plus Horizon Europe calls that UK companies may join.",
  eu: "Open EU calls only. They pay for joint research and development, not for purchases. We do not have this country's own national grants yet.",
  none: "We have no funding data for this country yet.",
};

// ---------- The UK: where the company is ----------

/** Postcode areas, the letters a UK postcode starts with. CH, SY and TD cross a national border, so there the town decides. */
const AREAS: Record<string, string> = {
  Scotland: "AB DD DG EH FK G HS IV KA KW KY ML PA PH ZE", Wales: "CF LD LL NP SA", "Northern Ireland": "BT", London: "E EC N NW SE SW W WC BR CR EN HA IG KT RM SM TW UB",
  "North East England": "DH DL NE SR TS", "North West England": "BB BL CA CW FY L LA M OL PR SK WA WN", "Yorkshire and the Humber": "BD DN HD HG HU HX LS S WF YO", "East Midlands": "DE LE LN NG NN",
  "West Midlands": "B CV DY HR ST TF WR WS WV", "East of England": "AL CB CM CO EN HA IG IP RM LU NR PE SG SS WD", "South East England": "BN BR CR CT DA KT SM TW GU HP ME MK OX PO RG RH SL SO TN", "South West England": "BA BH BS DT EX GL PL SN SP TA TQ TR",
};
const CITIES: Record<string, string> = {
  Scotland: "edinburgh,glasgow,aberdeen,dundee,inverness,stirling,perth", Wales: "cardiff,swansea,newport,wrexham", "Northern Ireland": "belfast,derry,londonderry,lisburn", London: "london,croydon",
  "North East England": "newcastle,newcastle upon tyne,sunderland,durham,middlesbrough,gateshead,darlington", "North West England": "manchester,liverpool,salford,preston,bolton,warrington,stockport,blackpool,chester,lancaster,carlisle,oldham",
  "Yorkshire and the Humber": "leeds,sheffield,bradford,york,hull,wakefield,doncaster,huddersfield,barnsley,rotherham", "East Midlands": "nottingham,leicester,derby,lincoln,northampton",
  "West Midlands": "birmingham,coventry,wolverhampton,stoke on trent,worcester,solihull,telford,dudley,walsall", "East of England": "cambridge,norwich,ipswich,peterborough,luton,colchester,chelmsford,southend on sea,stevenage",
  "South East England": "oxford,brighton,southampton,portsmouth,reading,milton keynes,guildford,canterbury,maidstone,slough,basingstoke", "South West England": "bristol,plymouth,exeter,bath,gloucester,cheltenham,swindon,bournemouth,truro",
};
const NATIONS = new Set(["Scotland", "Wales", "Northern Ireland"]);

/** Every name a UK programme may use for the place, or [] when the hints do not settle it. */
export function ukRegions({ city, postcode }: PlaceHints): string[] {
  const area = `${postcode ?? ""} ${city ?? ""}`.toUpperCase().match(/(?<![A-Z0-9])([A-Z]{1,2})\d[A-Z\d]?\s?\d[A-Z]{2}(?![A-Z0-9])/)?.[1];
  const town = fold((city ?? "").split(",")[0]!.replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/gi, " ")).trim();
  const byArea = Object.keys(AREAS).filter((r) => area && AREAS[r]!.split(" ").includes(area)); // outer London areas reach into the next region
  const regions = byArea.length ? byArea : Object.keys(CITIES).filter((r) => CITIES[r]!.split(",").includes(town));
  if (!regions.length || NATIONS.has(regions[0]!)) return regions;
  return [...regions, "England", ...(regions.some((r) => r.endsWith(" Midlands")) ? ["Midlands"] : [])];
}

/** Places smaller than a region. GOV.UK files such a scheme under the whole region, but only companies there may apply. */
const LOCAL =
  /\b(?:council|borough|andover|bassetlaw|bristol|buckinghamshire|bucks|cornwall|coventry|cumbria|devon|durham|eden|elmbridge|essex|forest of dean|greater manchester|birmingham|brum|islington|kent|lancashire|leicestershire|lincolnshire|liverpool city region|milton keynes|norfolk|northamptonshire|north of tyne|nottingham|nottinghamshire|oldham|pendle|somerset|south yorkshire|suffolk|sunderland|surrey|sussex|warwickshire|worcestershire|york and north yorkshire)\b/i;

function appliesInUk(grant: Grant, here: string[], city: string): boolean {
  if (grant.regions.length && !grant.regions.some((r) => here.includes(r))) return false;
  if (!grant.regions.length || !LOCAL.test(`${grant.title} ${grant.funder} ${grant.summary}`)) return true;
  return city.length > 2 && fold(`${grant.title} ${grant.funder} ${grant.summary} ${grant.requirements}`).includes(` ${city} `);
}

// ---------- The programmes, prepared for matchGrants ----------

const germany = grantData as Grant[];
const uk = ukData as unknown as Grant[];
const euCalls = germany.filter((g) => g.id.startsWith("eu-"));

/**
 * UK companies may join Horizon Europe: the UK is associated for the 2024 to 2027 work programmes
 * (https://www.ukri.org/apply-for-funding/horizon-europe/, read on 10 December 2026). We found no such confirmation for
 * other programmes, such as Digital Europe, so they are left out. Some topics limit who may join; their own text decides.
 */
export function openToUk(call: Grant): boolean {
  if (!/^eu-horizon-(?!euratom)/.test(call.id)) return false;
  const limits = `${call.description} ${call.requirements}`.match(/participation[^.]{0,60}limited to (?:legal entities|SMEs)[^.]{0,400}/gi) ?? [];
  return limits.every((l) => /united kingdom/i.test(l) || (/associated countries/i.test(l) && !/following (?:additional )?associated countries/i.test(l)));
}

/** matchGrants looks for German words first. These tags let it find English texts; they stay in the copy and are never shown. */
const TAGS: [RegExp, string][] = [
  [/charge ?points?\b|electric (?:vehicle|van|truck)|depot charging|\bEVs?\b/i, "Ladeinfrastruktur"], [/heat pump|boiler|heating/i, "Wärmepumpe"], [/energy[- ]effici|net zero|low[- ]carbon|reduce energy/i, "Energieeffizienz"],
  [/apprentic/i, "Auszubildende"], [/skills (?:training|fund|bootcamp)|skills and training|training (?:grant|fund)|upskill/i, "Weiterbildung"], [/job(?:s grant| creation)|new staff|recruit/i, "Einstellung"], [/tourism|hospitality/i, "Tourismus"],
  [/digital (?:tech|transform|adopt|tool)/i, "Digitalisierung"], [/made smarter/i, "Automatisierung"], [/medical|life sciences|medtech/i, "Medizintechnik"], [/\b(?:farm|agricultur)/i, "Landwirtschaft"],
  [/coaching|mentoring|external expertise/i, "Beratungsförderung"], [/capital (?:purchase|equipment)/i, "betriebliche Investitionen"], [/freight|haulage|lorr(?:y|ies)|\bHGVs?\b/i, "Logistik"],
];
/** Schemes for one narrow group, shown only when the purpose names it. */
const NARROW: [RegExp, RegExp][] = [
  [/animal|poultry|livestock/i, /animal|poultry|chicken|livestock|cattle/i], [/farm|woodland|forest|water management/i, /farm|agri|wood|forest|soil|crop|water/i], [/\bvisa\b/i, /visa|abroad|overseas/i], [/screen fund|\bmusic\b/i, /film|screen|game|music|\btv\b|cinema/i],
  [/landlord|wheelchair/i, /landlord|wheelchair/i], [/space|aerospace/i, /space|satellite|aero|aircraft|aviation/i], [/heritage|worship|cladding/i, /heritage|worship|church|historic|cladding/i], [/young people/i, /young|youth/i],
];

/** matchGrants knows only German states, so places are checked here and the copies it gets carry none. */
const copies = new WeakMap<Grant, Grant>();
const originals = new WeakMap<Grant, Grant>();
function asCopy(grant: Grant): Grant {
  let copy = copies.get(grant);
  if (!copy) {
    const text = `${grant.title}. ${grant.summary}`;
    const keywords = grant.id.startsWith("uk-") ? [grant.summary, ...TAGS.flatMap(([words, tag]) => (words.test(text) ? [tag] : []))] : grant.keywords;
    copy = { ...grant, level: "federal", regions: [], keywords };
    copies.set(grant, copy);
    originals.set(copy, grant);
  }
  return copy;
}
const back = (hits: GrantMatch[]) => hits.map((h) => ({ ...h, grant: originals.get(h.grant) ?? h.grant }));

const DEVELOPS = / develop | developing | development |prototyp|research|innovat| ai | ki |artificial intelligence|machine learning| invent|entwickeln|entwicklung|forschung/;
/** Deployment by authorities, operating grants and public health work, whatever their topic. */
const NOT_A_COMPANY_CALL = /^eu-(?:eu4h|digital-eccc|isf|imreg|imcap|jtm|huma|ed-|emfaf|edf-edip|pppa)|-og$/;

const HEALTH = /health|medic|hospital|clinic|patient|drug|pharma|biotech|diagnos|disease|gesundheit|medizin|klinik|krank/;

/** EU calls pay for joint development, never for buying something. So only purposes that develop something get any. */
function callsFor(purpose: string, calls: Grant[], today: string, limit: number): GrantMatch[] {
  const text = fold(purpose);
  if (!DEVELOPS.test(text)) return [];
  const hits = back(matchGrants(`${purpose} development`, calls.filter((g) => !NOT_A_COMPANY_CALL.test(g.id) && (HEALTH.test(text) || !g.id.startsWith("eu-horizon-hlth"))).map(asCopy), {}, { today, limit: 40 }));
  // Many calls share a topic such as AI. The purpose's other words decide between them.
  const words = [...new Set(text.split(" "))].filter((w) => w.length >= 5 && !/^(?:develop|about|their|which|using|entwick)/.test(w)).map((w) => ` ${w.slice(0, 7).replace(/s$/, "")}`);
  const overlap = ({ grant }: GrantMatch) => {
    const title = fold(grant.title), body = fold(grant.description);
    return words.reduce((sum, w) => sum + (title.includes(w) ? 3 : 0) + Math.min(3, body.split(w).length - 1) / 3, 0);
  };
  return hits.map((hit, i) => ({ hit, score: overlap(hit) - i / 10 })).sort((a, b) => b.score - a.score).slice(0, limit).map(({ hit }) => hit);
}

/** Broad UK programmes, picked by hand from data/grants-uk.json on 10 December 2026. */
const UK_GENERAL = [
  { id: "uk-gov-innovate-uk-grant-funding-innovation-loans-and-expert-support", matched: "research and development", asked: DEVELOPS },
  { id: "uk-gov-growth-guarantee-scheme", matched: "investment", asked: / cnc |new machine|equipment|warehouse|expand|modernis|renovat|refurbish|investment| buy | vehicle| van/ },
  { id: "uk-gov-start-up-loans", matched: "founding", asked: /start (?:a|my|our) |starting a|new business|found a|startup|start up/ },
];

/** Grants for a short purpose in any country we cover, best first and the general ones last. `country` as a name or a two-letter code. */
export function matchGrantsFor(
  country: string | null | undefined, purpose: string, place: PlaceHints = {},
  { today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }), limit = 5 }: { today?: string; limit?: number } = {},
): GrantMatch[] {
  const area = fundingArea(country);
  if (area === "none") return [];
  if (area === "germany") return matchGrants(purpose, germany, { ...place, country: null }, { today, limit });
  if (area === "eu") return callsFor(purpose, euCalls, today, Math.min(limit, 3));

  const here = ukRegions(place);
  const city = fold((place.city ?? "").split(",")[0]!).trim();
  const usable = uk.filter((g) => appliesInUk(g, here, city) && NARROW.every(([group, named]) => !group.test(g.title) || named.test(purpose)));
  const text = fold(purpose);
  const general = UK_GENERAL.flatMap((p) => {
    const grant = p.asked.test(text) && usable.find((g) => g.id === p.id);
    return grant ? [{ grant, matched: [p.matched], general: true }] : [];
  }).slice(0, 2);
  const specific = back(matchGrants(purpose, usable.filter((g) => !UK_GENERAL.some((p) => p.id === g.id)).map(asCopy), {}, { today, limit }));
  const calls = callsFor(purpose, euCalls.filter(openToUk), today, 2);
  const own = specific.slice(0, Math.max(1, limit - general.length - Math.min(calls.length, 1)));
  return [...own, ...calls.slice(0, Math.max(0, limit - own.length - general.length)), ...general].slice(0, limit);
}
