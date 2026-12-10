// Funding outside Germany. The word matching itself is in ./grants; this file picks the right programmes and places.
import type { AskJson } from "./claude";
import type { CountryAbroad } from "./countries";
import { matchGrants, shortlistGrants, type GrantMatch } from "./grants";
import { fold, type PlaceHints } from "./places";
import type { Grant, Profile, SearchGoal } from "./types";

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

// ---------- The programmes, prepared for the word matching ----------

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
/** Broad UK programmes, picked by hand from data/grants-uk.json on 10 December 2026. */
const UK_GENERAL = [
  { id: "uk-gov-innovate-uk-grant-funding-innovation-loans-and-expert-support", matched: "research and development", asked: DEVELOPS },
  { id: "uk-gov-growth-guarantee-scheme", matched: "investment", asked: / cnc |new machine|equipment|warehouse|expand|modernis|renovat|refurbish|investment| buy | vehicle| van/ },
  { id: "uk-gov-start-up-loans", matched: "founding", asked: /start (?:a|my|our) |starting a|new business|found a|startup|start up/ },
];

/** US programmes list who may apply. Many are only for universities or public bodies. */
const FOR_COMPANIES = /unrestricted|small business|for[- ]profit|\bothers?\b/i;

/** Programmes open to a company at this place. A programme for a region we cannot confirm is left out. */
function usableFor(country: CountryAbroad, grants: Grant[], place: PlaceHints, purpose: string): Grant[] {
  const where = fold(place.city ?? "");
  const city = fold((place.city ?? "").split(",")[0]!).trim();
  const here = country === "UK" ? ukRegions(place) : [];
  const applies = (g: Grant) => (country === "UK" ? appliesInUk(g, here, city) : (!g.regions.length || g.regions.some((r) => where.includes(fold(r)))) && FOR_COMPANIES.test(g.requirements));
  return grants.filter((g) => applies(g) && NARROW.every(([group, named]) => !group.test(g.title) || named.test(purpose)));
}

/** Grants for a short purpose, best first and the general ones last. No Claude call. */
export function matchGrantsAbroad(
  country: CountryAbroad, purpose: string, grants: Grant[], place: PlaceHints = {}, { today, limit = 5 }: { today?: string; limit?: number } = {},
): GrantMatch[] {
  const usable = usableFor(country, grants, place, purpose);
  const text = fold(purpose);
  const general = UK_GENERAL.flatMap((p) => {
    const grant = p.asked.test(text) && usable.find((g) => g.id === p.id);
    return grant ? [{ grant, matched: [p.matched], general: true }] : [];
  }).slice(0, 2);
  const specific = back(matchGrants(purpose, usable.filter((g) => !UK_GENERAL.some((p) => p.id === g.id)).map(asCopy), {}, { today, limit }));
  return [...specific.slice(0, Math.max(1, limit - general.length)), ...general].slice(0, limit);
}

/** The programmes Claude picks for a full profile. `name` is the country in words. */
export async function shortlistGrantsAbroad(
  country: CountryAbroad, name: string, profile: Profile, grants: Grant[], { goal, limit, ask }: { goal?: SearchGoal; limit: number; ask?: AskJson },
): Promise<Grant[]> {
  const purpose = [goal?.purpose, ...profile.services, ...profile.technologies].join(". ");
  const usable = usableFor(country, grants, { city: profile.city }, purpose).map(asCopy);
  return (await shortlistGrants(profile, usable, { goal, limit, ask, abroad: name })).map((g) => originals.get(g) ?? g);
}
