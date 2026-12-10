// Every country we cover, in one table. A further country is one more entry here plus its files in data/.
// Germany keeps its own path: live search on TED, German funding rules, German drafts. The others use saved notices and English.
import type { Award, Grant, Tender } from "./types";

export const COUNTRY_CODES = ["DE", "UK", "US", "CA"] as const;
export type Country = (typeof COUNTRY_CODES)[number];
export type CountryAbroad = Exclude<Country, "DE">;

export interface CountryData { tenders: Tender[]; awards: Award[]; grants: Grant[] }

export interface CountryInfo {
  name: string; // as in "public tenders in the United Kingdom"
  currency: string; // ISO code
  /** Credit line the licence asks for. Show it with the results. */
  credit: string;
  tenderSource: string;
  /** How a company profile names this country. */
  home: RegExp;
  /** Official pages to look up a company. */
  registers: { label: string; why: string; url: string }[];
  /** Reads the files, only when somebody asks for this country. */
  load: () => Promise<CountryData>;
}

const rows = <T>(file: { default: unknown }) => file.default as T[];

/** Tender, award and grant ids start with the country code in lower case, such as "uk-fts-000123-2026". */
export const COUNTRIES: Partial<Record<CountryAbroad, CountryInfo>> = {
  UK: {
    name: "the United Kingdom",
    currency: "GBP",
    credit: "Contains public sector information licensed under the Open Government Licence v3.0.",
    tenderSource: "Find a Tender and Contracts Finder",
    home: /^(uk|u\.k\.|gb|gbr|united kingdom|great britain|england|scotland|wales|northern ireland)\b/i,
    registers: [{ label: "Companies House", why: "The official UK company register, with filed accounts.", url: "https://find-and-update.company-information.service.gov.uk/" }],
    load: async () => {
      const [tenders, awards, grants] = await Promise.all([import("../data/tenders-uk.json"), import("../data/awards-uk.json"), import("../data/grants-uk.json")]);
      return { tenders: rows<Tender>(tenders), awards: rows<Award>(awards), grants: rows<Grant>(grants) };
    },
  },
  US: {
    name: "the United States",
    currency: "USD",
    credit: "Source: SAM.gov, USAspending.gov and Grants.gov, U.S. Government, public domain.",
    tenderSource: "SAM.gov (federal tenders only)",
    home: /^(us|usa|u\.s\.a?\.?|united states|america)\b/i,
    registers: [{ label: "SAM.gov", why: "Companies must usually be registered here to win a US federal contract.", url: "https://sam.gov/search" }],
    load: async () => {
      const [tenders, awards, grants] = await Promise.all([import("../data/tenders-us.json"), import("../data/awards-us.json"), import("../data/grants-us.json")]);
      return { tenders: rows<Tender>(tenders), awards: rows<Award>(awards), grants: rows<Grant>(grants) };
    },
  },
  CA: {
    name: "Canada",
    currency: "CAD",
    credit: "Contains information licensed under the Open Government Licence – Canada.",
    tenderSource: "CanadaBuys",
    home: /^(ca|can|canada)\b/i,
    registers: [{ label: "Corporations Canada", why: "The official register of federal corporations.", url: "https://ised-isde.canada.ca/cc/lgcy/fdrlCrpSrch.html" }],
    load: async () => {
      const [tenders, awards] = await Promise.all([import("../data/tenders-ca.json"), import("../data/awards-ca.json")]);
      return { tenders: rows<Tender>(tenders), awards: rows<Award>(awards), grants: [] }; // we found no list that says which programmes are open
    },
  },
};

const loaded = new Map<CountryAbroad, Promise<CountryData>>();
export function dataFor(country: CountryAbroad): Promise<CountryData> {
  let data = loaded.get(country);
  if (!data) {
    data = infoFor(country).load().then(async (d) => {
      const { isOpenCompetition } = await import("./access"); // loaded here, because access.ts needs this table
      return country === "UK" ? d : { ...d, tenders: d.tenders.filter(isOpenCompetition) };
    });
    data.catch(() => loaded.delete(country));
    loaded.set(country, data);
  }
  return data;
}

export const isCovered = (country: Country) => country === "DE" || !!COUNTRIES[country];
export function infoFor(country: CountryAbroad): CountryInfo {
  const info = COUNTRIES[country];
  if (!info) throw new Error(`No data for ${country}`);
  return info;
}

/** The country of a saved notice, from its id. Everything without a known prefix is German or from the EU. */
export function countryOf(id: string): Country {
  const code = String(id ?? "").slice(0, 2).toUpperCase();
  return id?.[2] === "-" && Object.hasOwn(COUNTRIES, code) ? (code as CountryAbroad) : "DE";
}
/** The same for notices outside Germany, or null. */
export function abroadOf(id: string): CountryInfo | null {
  const country = countryOf(id);
  return country === "DE" ? null : infoFor(country);
}

/** Sent along with every result from abroad. Says nothing about who may bid. */
export const tenderNote = (info: CountryInfo) =>
  `Beta: saved notices from ${info.tenderSource}, not a live search. If your company is not based in ${info.name}, check the rules on access for foreign bidders.`;
export const NO_GRANTS = (info: CountryInfo) => `We have no list of open funding programmes in ${info.name} yet, so we cannot show any. This does not mean that there are none.`;
export const grantNote = (info: CountryInfo) =>
  `Beta: a saved list. Many programmes ask for a company based or working in ${info.name}, so check who may apply first.`;

/** "£120,000" */
export const money = (value: { amount: number; currency: string }) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: value.currency, maximumFractionDigits: 0 }).format(value.amount);
