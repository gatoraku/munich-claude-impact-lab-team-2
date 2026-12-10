import grantData from "../data/grants.json";
import { homeState } from "./grants";
import type { Grant, Profile, SearchGoal } from "./types";

// Rules from our funding expert (docs/funding-logic.md on the funding-logic branch).
// Facts were read on the linked official pages on FUNDING_CHECKED_ON. No Claude, no network.

export const FUNDING_CHECKED_ON = "2026-12-10";

export type FitStatus = "fits" | "does not fit" | "ask";
export interface FundingLink { label: string; url: string }

export interface StandardCheck {
  id: "research-allowance" | "bafa-consulting" | "promotional-loan" | "state-digital-grant";
  name: string;
  status: FitStatus; // "fits" means the basic rules match the answers, never that funding is promised
  reason: string; // one line
  confirm: string[]; // what the company still has to confirm
  right: "legal entitlement" | "at the funder's discretion"; // describes the programme, not this company's case
  terms: string[]; // amounts and dates as published
  link: string; // official page
  links: FundingLink[]; // the same page plus further sources
  checkedOn: string;
}

export interface WatchItem {
  id: string;
  name: string;
  headline: "Prepare now, expected to reopen";
  expected: string;
  certainty: "targeted, not confirmed" | "no date published";
  note: string;
  prepare: string;
  regions: string[]; // empty means all of Germany
  source: string;
  links: FundingLink[];
  checkedOn: string;
}

export interface UnlockedProgramme { name: string; note: string; url: string }

export interface Recommendation {
  id:
    | "retroactive-research-allowance" | "apply-first" | "visible-research" | "think-european" | "research-partner" | "combine-funding"
    | "de-minimis-budget" | "protect-inventions" | "cyber-research" | "crisis-first" | "rejection" | "document-everything";
  kind: "urgent" | "tip" | "question";
  title: string;
  trigger: string; // why this card is shown
  action: string;
  unlocks: UnlockedProgramme[];
  deadline: string | null; // ISO date
  sources: FundingLink[];
  checkedOn: string;
}

// ---------- Links ----------

const grants = new Map((grantData as Grant[]).map((grant) => [grant.id, grant]));

/** The programme's page in the federal funding database, from data/grants.json. */
function inDatabase(id: string, label = "Federal funding database"): FundingLink[] {
  const grant = grants.get(id);
  return grant ? [{ label, url: grant.url }] : [];
}

const URLS = {
  allowance: "https://www.bescheinigung-forschungszulage.de/faq",
  allowanceLaw: "https://www.gesetze-im-internet.de/fzulg/BJNR276310019.html",
  allowanceLetter: "https://www.bundesfinanzministerium.de/Content/DE/Downloads/BMF_Schreiben/Weitere_Steuerthemen/Forschungszulagen/2026-10-27-gewaehrung-von-forschungszulage.pdf?__blob=publicationFile&v=7",
  taxCode169: "https://www.gesetze-im-internet.de/ao_1977/__169.html",
  taxCode170: "https://www.gesetze-im-internet.de/ao_1977/__170.html",
  taxBill: "https://dserver.bundestag.de/brd/2026/0693-26.pdf",
  bafa: "https://www.bafa.de/DE/Wirtschaft/Beratung_Finanzierung/Unternehmensberatung/unternehmensberatung_node.html",
  bafaWho: "https://www.bafa.de/SharedDocs/Downloads/DE/Wirtschaft/unb_merkblatt_antragsberechtigte_kmu_ab_01012027.pdf?__blob=publicationFile",
  bafaAmounts: "https://www.bafa.de/SharedDocs/Downloads/DE/Wirtschaft/unb_merkblatt_zuschuss_zahlung_nachweis_ab_01012027.pdf?__blob=publicationFile",
  kfwSme: "https://www.kfw.de/inlandsfoerderung/Unternehmen/Gr%C3%BCndung-und-Nachfolge/F%C3%B6rderprodukte/ERP-F%C3%B6rderkredit-KMU-(365-366)/",
  kfwDigital: "https://www.kfw.de/inlandsfoerderung/Unternehmen/Innovation-und-Digitalisierung/F%C3%B6rderprodukte/ERP-F%C3%B6rderkredit-Digitalisierung-(511-512)/",
  deMinimis: "https://eur-lex.europa.eu/eli/reg/2023/2831/oj",
  gber: "https://eur-lex.europa.eu/eli/reg/2014/651/oj",
  stateLaw264: "https://www.gesetze-im-internet.de/stgb/__264.html",
  zim: "https://www.bundestag.de/presse/hib/kurzmeldungen-1233464",
  cyber: "https://www.cyberagentur.de/",
  cyberNeTrust: "https://www.cyberagentur.de/presse/ne-trust-ausschreibung-fuer-neue-cybersicherheitsarchitekturen-gestartet/",
  zimStop: "https://www.ihk.de/regensburg/fachthemen/innovation/aktuelles-innovation/antragsstopp-fuer-zentrales-innovationsprogramm-mittelstand-7110608",
  eic: "https://eic.ec.europa.eu/eic-funding-opportunities/eic-accelerator_en",
  eurostars: "https://www.eureka.dlr.de/en/calls/eurostars-calls/",
  horizon: "https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/programmes/horizon",
  smeInnovative: "https://www.foerderinfo.bund.de/foerderinfo/de/foerderung/bund/kmu/kmu-innovativ/kmu-innovativ_node.html",
  wipano: "https://www.ptj.de/foerdermoeglichkeiten/wipano",
};

// ---------- What the company told us ----------

const DE_MINIMIS_CAP = 300_000; // euros in three years, whole group: Regulation (EU) 2023/2831

/** "about 4 million euros", "1.500.000", "1,5 Mio", "12 people". Null when it is missing or could mean several amounts. */
export function readNumber(text: string | null | undefined): number | null {
  if (!text?.trim()) return null;
  if (/^\s*(none|no|nothing|keine?|nein|zero|never)\b/i.test(text) && !/\d/.test(text)) return 0;
  const found = [...text.matchAll(/(\d+(?:[.,\s ']\d{3})+(?!\d)|\d+)(?:[.,](\d+))?\s*(million(?:en)?s?|mio|mrd|billion|bn|thousand|tausend|tsd|[mk](?![a-z]))?/gi)].map((m) => {
    const unit = m[3]?.toLowerCase() ?? "";
    const factor = /^(mrd|billion|bn)/.test(unit) ? 1e9 : /^m/.test(unit) ? 1e6 : unit ? 1e3 : 1;
    return { value: Number(`${m[1]!.replace(/\D/g, "")}.${m[2] ?? 0}`) * factor, year: !unit && /^(19|20)\d\d$/.test(m[0].trim()) };
  });
  const amounts = found.length > 1 ? found.filter((n) => !n.year) : found;
  return amounts.length === 1 ? amounts[0]!.value : null;
}

interface Facts {
  state: string | null; // German state, "abroad" or null
  purposes: Set<string>;
  started: "no" | "signed" | "yes" | null;
  staff: number | null;
  turnover: number | null;
  linked: boolean | null;
  publicFunding: number | null;
  research: "yes" | "partly" | "no" | null;
  founded: number | null;
  sme: boolean | null;
  small: boolean | null; // fewer than 50 staff and at most 10 million euros, with the group
  smallAlone: boolean | null; // the same without the group
  nonProfit: boolean;
}

const PURPOSES: [string, RegExp][] = [
  ["research", /research|r&d|\bdevelop(?:ment)? of (?:a |an )?(?:new|novel)|forschung|innovation/i],
  ["investment", /invest|equipment|machine|maschine/i],
  ["digital", /digital|software|\bcloud\b|\berp\b|it.security/i],
  ["energy", /energy|environment|energie|umwelt/i],
  ["consulting", /consult|beratung/i],
  ["hiring", /hiring|staff|personal/i],
  ["founding", /found|start.?up|gründ/i],
  ["export", /market entry|export/i],
  ["training", /training|schulung/i],
];

/** The topic names this file reads from profile.details. A screen that asks its own questions must send exactly these. */
export const FACT_TOPICS = ["Purpose", "Project start", "Staff", "Yearly turnover", "Linked companies", "Earlier public funding", "Research and development", "Year founded"] as const;
type FactTopic = (typeof FACT_TOPICS)[number];

function factsOf(profile: Profile, goal?: SearchGoal): Facts {
  const answer = (topic: FactTopic) => profile.details?.findLast((d) => d.topic.trim().toLowerCase() === topic.toLowerCase())?.detail.trim() || null;
  const start = answer("Project start");
  const links = answer("Linked companies");
  const research = answer("Research and development");
  const purpose = `${answer("Purpose") ?? ""} ${goal?.purpose ?? ""}`;
  const staff = readNumber(answer("Staff"));
  const written = readNumber(answer("Yearly turnover"));
  const turnover = written !== null && written < 1000 ? null : written; // "4" may mean 4 million
  const linked = !links || /not sure|unsure|don't know/i.test(links) ? null : /^(no|none|nein|keine)\b/i.test(links) ? false : true;
  // "Large" was picked or confirmed by the user and means 250 people or more. Smaller bands say nothing about turnover.
  const large = profile.size === "large" && staff === null;
  const smallAlone = large ? false : staff !== null && staff >= 50 ? false : staff === null || turnover === null || turnover > 10e6 ? null : true;
  const smeAlone = large ? false : staff !== null && staff >= 250 ? false : staff === null || turnover === null || turnover > 50e6 ? null : true;
  return {
    state: homeState(profile),
    purposes: new Set(PURPOSES.filter(([, words]) => words.test(purpose)).map(([name]) => name)),
    started: !start || /not sure|unsure/i.test(start) ? null : /not (?:yet )?start|not begun|^no\b/i.test(start) ? "no" : /sign/i.test(start) ? "signed" : /start|begun|yes/i.test(start) ? "yes" : null,
    staff, turnover, linked,
    publicFunding: readNumber(answer("Earlier public funding")),
    research: !research || /not sure|unsure/i.test(research) ? null : /^no\b|^none/i.test(research) ? "no" : /part/i.test(research) ? "partly" : /^yes/i.test(research) ? "yes" : null,
    founded: readNumber(answer("Year founded")),
    // Linked companies count towards the size, so the answer is only certain without them.
    sme: smeAlone === true && linked !== false ? null : smeAlone,
    small: smallAlone === true && linked !== false ? null : smallAlone,
    smallAlone,
    nonProfit: /\bg(?:emeinnützige )?gmbh\b|\bggmbh\b|\be\.?\s?v\.?(?:\s|$)|stiftung|foundation/i.test(profile.companyName),
  };
}

// ---------- 1. Standard check ----------

interface Verdict { status: FitStatus; reason: string; confirm: string[] }

/** The first hard stop wins, then the open questions, then "fits". */
function decide(stops: (string | false)[], questions: (readonly [reason: string, confirm: string] | false)[], fits: string, always: string[]): Verdict {
  const open = questions.filter((q) => q !== false);
  const stop = stops.find((s) => s !== false);
  if (stop) return { status: "does not fit", reason: stop, confirm: always };
  return { status: open.length ? "ask" : "fits", reason: open[0]?.[0] ?? fits, confirm: [...open.map((q) => q[1]), ...always] };
}

const sizeQuestion = (f: Facts, known: boolean | null, limits: string) =>
  known === null && ([
    f.linked !== false && f.staff !== null && f.turnover !== null ? "Linked companies count towards the size limits, so the size is still open." : "The company's size is not clear yet.",
    `Is the company within ${limits}, together with linked and partner companies?`,
  ] as const);

const fundingQuestion = (f: Facts) =>
  f.publicFunding === null
    ? (["We do not know how much small-scale state aid (De-minimis) the group already had.", "How much De-minimis aid did the whole group receive in the last three years? The cap is EUR 300,000."] as const)
    : f.publicFunding >= DE_MINIMIS_CAP && (["Earlier public funding may have used up the De-minimis cap.", "How much of the earlier public funding was De-minimis aid? The cap is EUR 300,000 in three years for the whole group."] as const);

const SME_LIMITS = "the EU limits for small and medium-sized companies (fewer than 250 staff, and at most EUR 50 million turnover or EUR 43 million balance sheet total)";
const SMALL_LIMITS = "the limits for small companies (fewer than 50 staff, and at most EUR 10 million turnover or balance sheet total)";

function researchAllowance(f: Facts): StandardCheck {
  return {
    id: "research-allowance",
    name: "Tax allowance for research and development (Forschungszulage)",
    ...decide(
      [f.research === "no" && "The company says it does no research or development."],
      [
        f.state === "abroad" && ["The company has to be taxable in Germany.", "Does the company pay income or corporate tax in Germany?"],
        f.nonProfit && ["Tax-exempt organisations cannot claim it.", "Is the organisation, or the part doing the research, taxable?"],
        f.research !== "yes" && ["It depends on whether the company does research or development.", "Does a project aim at something new, with a technical risk and a systematic plan? Routine software work does not count."],
      ],
      "The company does research or development; the certification office (BSFZ) decides whether a project counts.",
      ["The company was not in financial difficulty in the EU's sense.", "A tax adviser checks the claim itself."],
    ),
    right: "legal entitlement",
    terms: [
      "Law: 25% of the eligible costs; small and medium-sized companies can ask for 10 points more.",
      "For projects started after 31 Dec 2025, a 20% overhead flat rate is added to the eligible costs.",
      "A tax credit: anything above the tax due is paid out, so it works even without profit.",
      "Two steps: a certificate from the BSFZ, then the claim at the tax office after the financial year ends.",
      "A project that has already started can still count.",
    ],
    link: URLS.allowance,
    links: [{ label: "Certification office (BSFZ), questions and answers", url: URLS.allowance }, { label: "Law (FZulG)", url: URLS.allowanceLaw }, ...inDatabase("fdb-bund-bmbf-zulage-forschung-entwicklung")],
    checkedOn: FUNDING_CHECKED_ON,
  };
}

function bafaConsulting(profile: Profile, f: Facts): StandardCheck {
  const advises = /consult|advis|training|coach|berat|schulung|law firm|audit|accounting|rechtsanw|steuer/i.test(profile.services.join(" "));
  const consulting = f.purposes.has("consulting");
  return {
    id: "bafa-consulting",
    name: "Grant for business consulting (Förderung von Unternehmensberatungen, BAFA)",
    ...decide(
      [
        f.state === "abroad" && "The company's seat and business have to be in Germany.",
        f.sme === false && "It is only for small and medium-sized companies.",
        consulting && (f.started === "signed" || f.started === "yes") && "Signing the consulting contract counts as a start, and the application has to come first.",
      ],
      [
        f.nonProfit && ["Non-profit companies are excluded.", "Is the organisation recognised as non-profit?"],
        advises && ["Companies that advise or train others on business matters are excluded.", "Does the company itself work in business consulting, auditing, tax, law or similar advice or training?"],
        !consulting && ["It only fits if the company wants outside business advice.", "Does the company plan to hire a business consultant?"],
        f.state === null && ["The company's location is not clear yet.", "Are the company's seat and business in Germany?"],
        sizeQuestion(f, f.sme, SME_LIMITS),
        consulting && f.started === null && ["The consulting contract must not be signed yet.", "Is the consulting contract still unsigned?"],
        fundingQuestion(f),
      ],
      "A small or medium-sized company in Germany that wants consulting and has not signed a contract.",
      ["Wait for BAFA's information letter before signing anything.", "The company is not mainly owned by a public body and not insolvent."],
    ),
    right: "at the funder's discretion",
    terms: [
      "Up to EUR 3,500 of consulting costs count. The grant is 80% (at most EUR 2,800) in the eastern states without Berlin and the Leipzig region, and in the Lüneburg and Trier regions; 50% (at most EUR 1,750) elsewhere.",
      "At most 5 consultations, 2 per year. Runs until 31 December 2028, with changed conditions from 1 January 2027.",
    ],
    link: URLS.bafa,
    links: [
      { label: "BAFA programme page", url: URLS.bafa },
      { label: "BAFA leaflet: who can apply from 2027", url: URLS.bafaWho },
      { label: "BAFA leaflet: amounts from 2027", url: URLS.bafaAmounts },
      ...inDatabase("fdb-bund-bmwi-rahmenrichtlinie-zur-foerderung-unternehmerischen"),
    ],
    checkedOn: FUNDING_CHECKED_ON,
  };
}

interface StateFunding {
  loan: { bank: string; name?: string; id?: string; note?: string };
  digital: {
    name: string; // programme, or what is known when there is none
    /** open: general grant; narrow: only some projects; partly: only some regions; none: no open grant found */
    open: "open" | "narrow" | "partly" | "none";
    say: string; // the reason shown when it is not simply open
    ask?: string;
    size?: "small" | "small alone" | "sme";
    deMinimis?: boolean;
    terms: string[];
    url: string;
    id?: string;
    more?: FundingLink[];
  };
}

/** Digital grants were read on the linked pages. State loans come from the federal database; their current status was not checked with the banks. */
const STATES: Record<string, StateFunding> = {
  "Baden-Württemberg": {
    loan: { bank: "L-Bank", name: "Gründungs- und Wachstumsfinanzierung", id: "fdb-land-baden-wuerttemberg-guw-bw" },
    digital: {
      name: "Digitalisation loan with repayment grant (Digitalisierungsfinanzierung, L-Bank)", open: "none",
      say: "No open stand-alone digitalisation grant: the state premium (Digitalisierungsprämie Plus) ended on 30 November 2026.",
      ask: "Would a digitalisation loan with a small repayment grant from L-Bank help instead?",
      terms: ["Alternative: an L-Bank loan of which at least 2% does not have to be repaid (small and medium-sized companies)."],
      url: "https://www.l-bank.de/produkte/wirtschaftsfoerderung/digitalisierungsfinanzierung.html", id: "fdb-land-baden-wuerttemberg-digitalisierungsfinanzierung",
    },
  },
  Bayern: {
    loan: { bank: "LfA Förderbank Bayern", name: "Universalkredit", id: "fdb-land-bayern-universalkredit" },
    digital: {
      name: "Digital bonus Bavaria (Digitalbonus Bayern)", open: "open", say: "", size: "small alone", deMinimis: true,
      ask: "Is it a commercial business (not a freelancer, non-profit or publicly owned company)?",
      terms: ["Up to 50% of the costs: at most EUR 7,500 (Standard) or EUR 30,000 (Plus).", "Runs until 31 December 2027. The monthly quota opens on the first working day at 10:00."],
      url: "https://www.digitalbonus.bayern/foerderprogramm/", id: "fdb-land-bayern-digitalbonus",
    },
  },
  Berlin: {
    loan: { bank: "Investitionsbank Berlin (IBB)", name: "KMU-Fonds", id: "fdb-land-berlin-guw-kmu-fonds" },
    digital: {
      name: "No digitalisation grant confirmed in Berlin", open: "none",
      say: "We could not confirm an open digitalisation grant in Berlin; the former Digitalprämie is no longer listed by the state's funding office.",
      ask: "Is it a development project with a research partner? Then the Transfer BONUS may be worth a look.",
      terms: ["Narrower alternative: the Transfer BONUS supports development projects carried out with research partners."],
      url: "https://www.ibb-business-team.de/transfer-bonus/", id: "fdb-land-berlin-transfer-bonus",
    },
  },
  Brandenburg: {
    loan: { bank: "Investitionsbank des Landes Brandenburg (ILB)", name: "Brandenburg-Kredit", id: "fdb-land-brandenburg-brandenburg-kredit-unternehmen" },
    digital: {
      name: "Brandenburg innovation voucher (BIG-Digital)", open: "open", say: "", size: "sme",
      ask: "Has the company had the required first talk with the state's business agency (WFBB)?",
      terms: ["Up to 50%: at most EUR 50,000 for consulting, EUR 250,000 for implementation and EUR 50,000 for training. Eligible costs of at least EUR 5,000.", "The guideline runs until 30 June 2027."],
      url: "https://www.ilb.de/de/wirtschaft/zuschuesse/brandenburgischer-innovationsgutschein-big-digital/", id: "fdb-land-brandenburg-brandenburgischer-innovationsgutschein-big-digital",
    },
  },
  Bremen: {
    loan: { bank: "Bremer Aufbau-Bank (BAB)", name: "Bremer Förderkredit", id: "fdb-land-bremen-erp-bremer-foerderkredit" },
    digital: {
      name: "Consulting grant for digitalisation (Beratungsförderung Digitalisierung und Arbeit 4.0)", open: "narrow", size: "sme",
      say: "Only consulting is funded right now; the larger Bremen grant has no money left for 2026.", ask: "Does the company need advice on digitalisation, rather than money for software or equipment?",
      terms: ["Up to 50%, at most EUR 5,000 per project."],
      url: "https://www.bab-bremen.de/de/page/programm/beratungsfoerderung-digitalisierung", id: "fdb-land-bremen-digitalisierung-und-arbeit-4-0",
      more: [{ label: "Larger grant, paused (Digitaler Mittelstand)", url: "https://www.bab-bremen.de/de/page/programm/digitaler-mittelstand" }],
    },
  },
  Hamburg: {
    loan: { bank: "IFB Hamburg", name: "Hamburg-Kredit Universal", id: "fdb-land-hamburg-hamburg-kredit-universal" },
    digital: {
      name: "Hamburg Digital Check", open: "narrow", size: "sme", deMinimis: true,
      say: "Only consulting is funded as a grant; implementation is supported with a loan (Hamburg-Kredit Digital).", ask: "Does the company need advice on digitalisation, rather than money for software or equipment?",
      terms: ["Up to 50%, at most EUR 7,500. Applications until 16 November 2028, as long as there is money."],
      url: "https://www.ifbhh.de/foerderprogramm/hamburg-digital-check", id: "fdb-land-hamburg-hamburg-digital-check",
      more: [{ label: "Loan with grant (Hamburg-Kredit Digital)", url: "https://www.ifbhh.de/foerderprogramm/hamburg-kredit-digital" }],
    },
  },
  Hessen: {
    loan: { bank: "WIBank", name: "Gründungs- und Wachstumsfinanzierung Hessen", id: "fdb-land-hessen-guw-hessen-gruendung" },
    digital: {
      name: "Digital grant Hesse (DIGI-Zuschuss), closed", open: "none", say: "No open digitalisation grant: the DIGI-Zuschuss ended in June 2026 and no further calls are planned.",
      terms: [], url: "https://www.wibank.de/wibank/digital-zuschuss",
    },
  },
  "Mecklenburg-Vorpommern": {
    loan: { bank: "the state", note: "We found no general state loan for established companies in the federal database, only a micro loan for founders. The KfW loan is the starting point." },
    digital: {
      name: "Grant for using AI (Förderung der Anwendung von Künstlicher Intelligenz)", open: "narrow", size: "sme", deMinimis: true,
      say: "Only projects that use AI are funded; we could not confirm a general digitalisation grant.", ask: "Is the project about using AI, and does the company have at most 100 staff?",
      terms: ["50%, at most EUR 50,000, for companies with up to 100 staff (as published by the IHK Rostock)."],
      url: "https://www.tbi-mv.de/ki-foerderung/antragstellung.html",
      more: [{ label: "IHK Rostock: conditions", url: "https://www.ihk.de/rostock/fachkraeftesicherung-und-digitalisierung/digitalisierung/foerderung-von-kuenstlicher-intelligenz-7111334" }],
    },
  },
  Niedersachsen: {
    loan: { bank: "NBank", name: "NBank-Investkredit", id: "fdb-land-niedersachsen-nbank-investkredit", note: "The federal database lists applications only until 21 December 2026. Ask NBank what follows." },
    digital: {
      name: "Digital bonus Lower Saxony (Digitalbonus.Niedersachsen), closed", open: "none", say: "No open digitalisation grant: the Digitalbonus.Niedersachsen expired on 31 December 2025.",
      terms: [], url: "https://www.nbank.de/F%C3%B6rderprogramme/Ausgelaufene-F%C3%B6rderungen/Digitalbonus.Niedersachsen-innovativ-(ausgelaufen).html",
    },
  },
  "Nordrhein-Westfalen": {
    loan: { bank: "NRW.BANK", name: "NRW.BANK.Universal Direkt", id: "fdb-land-nrw-nrw-bank-universal-direkt" },
    digital: {
      name: "Grants for digital products and IT security (Mittelstand Innovativ & Digital, MID)", open: "narrow", size: "sme",
      say: "Only digital products or services with advanced technology and IT security are funded; the grant for internal processes is closed for 2026.",
      ask: "Is the project a new digital product using AI, data analysis or similar, or a measure for IT security?",
      terms: ["50%, at most EUR 15,000 for each part. A monthly lottery decides who may apply."],
      url: "https://www.nrwbank.de/mid-digitalisierung", id: "fdb-land-nrw-mid-digitalisierung-nrw",
      more: [{ label: "IT security (MID-Digitale Sicherheit)", url: "https://www.nrwbank.de/mid-digitale-sicherheit" }, { label: "Internal processes, closed for 2026", url: "https://www.nrwbank.de/mid-digitale-prozesse" }],
    },
  },
  "Rheinland-Pfalz": {
    loan: { bank: "ISB Rheinland-Pfalz", name: "Mittelstandskredit", id: "fdb-land-rheinland-pfalz-isb-mittelstandskredit" },
    digital: {
      name: "No digitalisation grant open in Rhineland-Palatinate", open: "none", say: "No open digitalisation grant found: the former DigiBoost took applications until 31 March 2022 and the state bank lists no successor.",
      ask: "Would subsidised consulting days on digitalisation help instead?",
      terms: ["Alternative: the state subsidises business consulting days, including on digitalisation and AI."],
      url: "https://isb.rlp.de/wirtschaft/innovation-digitalisierung.html", more: [{ label: "Subsidised consulting", url: "https://isb.rlp.de/wirtschaft/beratungsfoerderung.html" }],
    },
  },
  Saarland: {
    loan: { bank: "SIKB", name: "Gründungs- und Wachstumsfinanzierung Saarland", id: "fdb-land-saarland-guw-saarland" },
    digital: {
      name: "Digital grant Saarland (DigitalInvest KMU)", open: "open", say: "", size: "sme", ask: "Does the project take place at a site in Saarland?",
      terms: ["Up to 50% for small and 30% for medium-sized companies: at most EUR 12,500 (Basis) or EUR 20,000 (Plus)."],
      url: "https://www.saarland.de/mwide/DE/portale/digitalisierung/digitalisierung-wirtschaft/digitalinvest/digitalinvest",
    },
  },
  Sachsen: {
    loan: { bank: "Sächsische Aufbaubank (SAB)", name: "Sachsenkredit Universal", id: "fdb-land-sachsen-sachsenkredit-universal" },
    digital: {
      name: "Digitalisation grant Saxony (Digitalisierung Zuschuss EFRE)", open: "partly", size: "sme",
      say: "Applications are only open for the city of Leipzig and the districts of Leipzig and Nordsachsen; the rest of Saxony has been stopped since 17 July 2026.",
      ask: "Does the project take place in the city of Leipzig, the Leipzig district or Nordsachsen?",
      terms: ["Up to 50% for small companies (at most EUR 60,000) and 35% for medium-sized ones (at most EUR 100,000); up to 60% for a very small company's first project (at most EUR 10,000)."],
      url: "https://www.sab.sachsen.de/en/f%C3%B6rderrichtlinie-digitalisierung-zuschuss-efre-2021-bis-2027", id: "fdb-land-sachsen-digitalisierung-zuschuss-efre",
    },
  },
  "Sachsen-Anhalt": {
    loan: { bank: "Investitionsbank Sachsen-Anhalt", name: "Mittelstandsdarlehen", id: "fdb-land-sachsen-anhalt-ib-mittelstandsdarlehen" },
    digital: {
      name: "Digital Innovation, between rounds", open: "none", say: "No open digitalisation grant right now: the last Digital Innovation round started on 16 November 2026 and is closed; no next date is published.",
      terms: ["Earlier rounds: up to 50%, at most EUR 70,000, closed after 90 applications."],
      url: "https://www.ib-sachsen-anhalt.de/de/unternehmen/digitalisieren/digital-innovation", more: [{ label: "State list of calls", url: "https://eufonds.sachsen-anhalt.de/efre-und-jtf/foerderaufrufe" }],
    },
  },
  "Schleswig-Holstein": {
    loan: { bank: "Investitionsbank Schleswig-Holstein (IB.SH)", name: "Mittelstandskredit", id: "fdb-land-schleswig-holstein-ib-sh-mittelstandskredit" },
    digital: {
      name: "Digitalisation grant for small companies (Digitalisierungsmaßnahmen in kleinen Unternehmen)", open: "open", say: "", size: "small", deMinimis: true,
      ask: "Is it a commercial business with a site in Schleswig-Holstein?",
      terms: ["Up to 40%. Consulting projects from EUR 2,500 to 20,000 and implementation projects from EUR 10,000 to 200,000 of costs."],
      url: "https://wtsh.de/de/foerderung-niedrigschwelliger-innovativer-digitalisierungsmassnahmen-in-kleinen-unternehmen", id: "fdb-land-schleswig-holstein-lpw-21-27-digitalisierungsmassnahmen-ku",
    },
  },
  Thüringen: {
    loan: { bank: "Thüringer Aufbaubank (TAB)", name: "Thüringen-Kredit", id: "fdb-land-thueringen-thueringen-kredit" },
    digital: {
      name: "Digital bonus Thuringia (Digitalbonus Thüringen), closed", open: "none", say: "No open digitalisation grant: the funds of the Digitalbonus Thüringen are used up and no relaunch is planned.",
      ask: "Is the digital project an innovation for the company? Then InnoInvest may be worth a look.",
      terms: ["Alternative: InnoInvest is open and covers digital investments from EUR 5,000 that are new for the company."],
      url: "https://www.aufbaubank.de/Foerderprogramme/Digitalbonus-Thueringen", more: [{ label: "InnoInvest", url: "https://www.aufbaubank.de/foerderprogramme/innoinvest" }],
    },
  },
};

function promotionalLoan(f: Facts): StandardCheck {
  const loan = STATES[f.state ?? ""]?.loan;
  return {
    id: "promotional-loan",
    name: loan?.name ? `Promotional loan: KfW or ${loan.bank} (${loan.name})` : "Promotional loan: KfW or the state's promotional bank",
    ...decide(
      [f.state === "abroad" && "These loans are for projects and companies in Germany.", f.started === "yes" && "Projects that have already begun cannot be refinanced."],
      [
        f.state === null && ["We need the company's state to name the right bank.", "In which German state is the company based?"],
        f.sme === false && ["The KfW loan for small and medium-sized companies is closed to larger ones.", "Is the group's turnover at most EUR 500 million? Then the KfW digitalisation loan may be open."],
        f.started === "signed" && ["Signed contracts may already count as a start.", "Ask the bank whether the signed contracts count as a start of the project."],
        sizeQuestion(f, f.sme, SME_LIMITS),
        f.started === null && ["The application has to come before the project starts.", "Is the project still unstarted, with no contracts signed?"],
        !f.purposes.size && ["It depends on what the money is for.", "Is there an investment or a need for working capital?"],
      ],
      "A small or medium-sized company in Germany with a project that has not started; the bank decides.",
      ["The company's own bank passes on the application and checks whether the loan can be repaid."],
    ),
    right: "at the funder's discretion",
    terms: ["A loan has to be repaid; the application goes through the company's own bank.", ...(loan?.note ? [loan.note] : []), ...(loan?.id ? [`${loan.name}: listed in the federal funding database; confirm the current terms with ${loan.bank}.`] : [])],
    link: URLS.kfwSme,
    links: [
      { label: "KfW loan for small and medium-sized companies (365/366)", url: URLS.kfwSme },
      { label: "KfW loan for digitalisation (511/512)", url: URLS.kfwDigital },
      ...inDatabase("fdb-bund-kfw-erp-foerderkredit-kmu", "KfW loan 365/366 (federal funding database)"),
      ...(loan?.id ? inDatabase(loan.id, `${loan.bank}: ${loan.name} (federal funding database)`) : []),
    ],
    checkedOn: FUNDING_CHECKED_ON,
  };
}

const LEIPZIG = /^(?:city of )?(?:leipzig|markkleeberg|borna|grimma|schkeuditz|delitzsch|torgau|eilenburg)\b/i;
const STOPPED_IN_SAXONY = /^(?:dresden|chemnitz|zwickau|bautzen|görlitz|goerlitz|meißen|meissen|pirna|freiberg|plauen|annaberg)/i;

function stateDigitalGrant(profile: Profile, f: Facts): StandardCheck {
  const base = { id: "state-digital-grant", right: "at the funder's discretion", checkedOn: FUNDING_CHECKED_ON } as const;
  const digital = STATES[f.state ?? ""]?.digital;
  if (!digital) {
    const abroad = f.state === "abroad";
    const url = "https://www.foerderdatenbank.de/";
    return {
      ...base, name: "The state's digitalisation grant", terms: [], link: url, links: [{ label: "Federal funding database", url }],
      status: abroad ? "does not fit" : "ask",
      reason: abroad ? "State grants need a site in that German state." : "We need the company's state to name the right grant.",
      confirm: [abroad ? "Does the company have a site in Germany?" : "In which German state is the company based?"],
    };
  }
  const city = profile.city?.replace(/^\s*(?:D-?)?\d{5}\s*/, "").trim() ?? "";
  const partlyOpenHere = digital.open === "partly" && LEIPZIG.test(city);
  const limits = digital.size === "sme" ? SME_LIMITS : SMALL_LIMITS;
  const size = digital.size === "small" ? f.small : digital.size === "small alone" ? f.smallAlone : f.sme;
  const verdict = digital.open === "none"
    ? { status: "does not fit" as const, reason: digital.say, confirm: digital.ask ? [digital.ask] : [] }
    : decide(
        [
          digital.open === "partly" && STOPPED_IN_SAXONY.test(city) && digital.say,
          size === false && (digital.size === "sme" ? "It is only for small and medium-sized companies." : "It is only for small companies with fewer than 50 staff."),
          (f.started === "yes" || f.started === "signed") && "The application has to come before the project starts or contracts are signed.",
        ],
        [
          (digital.open === "narrow" || (digital.open === "partly" && !partlyOpenHere)) && [digital.say, digital.ask!],
          !f.purposes.has("digital") && ["It only fits if the project is about digitalisation.", "Is there a planned digitalisation project?"],
          digital.size === "small alone"
            ? size === null && ["The company's size is not clear yet.", `Is the company itself within ${limits}?`]
            : sizeQuestion(f, size, limits),
          f.started === null && ["The application has to come before the project starts.", "Is the project still unstarted, with no contracts signed?"],
          digital.deMinimis ? fundingQuestion(f) : f.publicFunding !== null && f.publicFunding >= DE_MINIMIS_CAP && fundingQuestion(f),
        ],
        `The basic rules match, and ${digital.name.replace(/ \(.*/, "")} takes applications.`,
        [...(digital.open === "open" || partlyOpenHere ? [digital.ask!] : []), "The funder has money left when the application is made."],
      );
  return {
    ...base, name: digital.name, ...verdict, terms: digital.terms, link: digital.url,
    links: [{ label: "Official page", url: digital.url }, ...(digital.more ?? []), ...(digital.id ? inDatabase(digital.id) : [])],
  };
}

/** Four checks for every company, always in this order. */
export function standardCheck(profile: Profile, goal?: SearchGoal): StandardCheck[] {
  const facts = factsOf(profile, goal);
  return [researchAllowance(facts), bafaConsulting(profile, facts), promotionalLoan(facts), stateDigitalGrant(profile, facts)];
}

// ---------- 2. Watch list ----------

/** Paused or upcoming programmes. None of them takes applications today. */
export function watchList(): WatchItem[] {
  const item = (w: Omit<WatchItem, "headline" | "checkedOn" | "source">): WatchItem => ({ ...w, headline: "Prepare now, expected to reopen", source: w.links[0]!.url, checkedOn: FUNDING_CHECKED_ON });
  return [
    item({
      id: "zim", name: "Central innovation programme for small and medium-sized companies (ZIM)", regions: [],
      expected: "Early 2027", certainty: "targeted, not confirmed",
      note: "New applications have been stopped since 7 July 2026, except for open calls with partner countries. Reopening depends on the 2027 federal budget.",
      prepare: "Describe the project, what is new about it and its technical risk, and line up partners.",
      links: [{ label: "German parliament, November 2026", url: URLS.zim }, { label: "Chamber of commerce (IHK): application stop", url: URLS.zimStop }, ...inDatabase("fdb-bund-bmwi-fue-einzelprojekte-zim")],
    }),
    item({
      id: "bremen-digital", name: "Bremen grant for digital projects and AI (Digitaler Mittelstand)", regions: ["Bremen"],
      expected: "2027, date to follow", certainty: "no date published", note: "The money for 2026 is used up. The state bank says information about 2027 will follow.",
      prepare: "Plan the project and collect quotes, but do not sign contracts.", links: [{ label: "Bremer Aufbau-Bank", url: "https://www.bab-bremen.de/de/page/programm/digitaler-mittelstand" }],
    }),
    item({
      id: "sachsen-anhalt-digital", name: "Digital Innovation, Saxony-Anhalt", regions: ["Sachsen-Anhalt"],
      expected: "Next round not announced", certainty: "no date published", note: "The last round started on 16 November 2026 and is closed. Earlier rounds closed after 90 applications.",
      prepare: "Have the application complete before a round opens, because places go quickly.",
      links: [{ label: "State list of calls", url: "https://eufonds.sachsen-anhalt.de/efre-und-jtf/foerderaufrufe" }, { label: "Investitionsbank Sachsen-Anhalt", url: "https://www.ib-sachsen-anhalt.de/de/unternehmen/digitalisieren/digital-innovation" }],
    }),
    item({
      id: "bik", name: "Federal funding for industry and climate protection (BIK)", regions: [],
      expected: "Next call not announced", certainty: "no date published", note: "The last call, for research and development, closed on 6 December 2026.",
      prepare: "Work out how much CO2 the project saves in production.",
      links: [{ label: "Competence centre for climate protection in industry", url: "https://www.klimaschutz-industrie.de/foerderung/bundesfoerderung-industrie-und-klimaschutz-modul-1/foerderaufruf/" }, ...inDatabase("fdb-bund-bmwi-bik-modul1-2")],
    }),
    item({
      id: "bayvfp-digital", name: "Bavarian joint research programme, digitalisation (BayVFP)", regions: ["Bayern"],
      expected: "Next call not announced", certainty: "no date published", note: "The last cut-off was 16 April 2026.",
      prepare: "Find a project partner in Bavaria and agree on the research question.",
      links: [{ label: "Bayern Innovativ", url: "https://www.bayern-innovativ.de/emagazin/detail/bekanntmachungen-der-bayvfp-foerderlinie-digitalisierung" }, ...inDatabase("fdb-land-bayern-verbundforschungsprogramm-bayvfp-digitalisierung")],
    }),
    item({
      id: "ipcei-cic", name: "European project for cloud and edge computing infrastructure (IPCEI-CIC)", regions: [],
      expected: "Next round not announced", certainty: "no date published",
      note: "The German call for project outlines closed on 16 October 2026. Selection and EU approval follow. It pays for building and running data centres, cloud and edge nodes, not for research projects.",
      prepare: "Only for companies that build and run computing infrastructure and give others open access to it. Others can follow the ministry page for partner roles in selected projects.",
      links: [
        { label: "Federal economics ministry: IPCEI-CIC", url: "https://www.bundeswirtschaftsministerium.de/Redaktion/EN/Dossier/ipcei-cic.html" },
        { label: "Federal economics ministry: call of 11 September 2026", url: "https://www.bundeswirtschaftsministerium.de/Redaktion/DE/Pressemitteilungen/2026/09/20260911-ki-rechenknoten-ipcei-cic.html" },
      ],
    }),
    item({
      id: "life", name: "EU programme for environment and climate (LIFE)", regions: [],
      expected: "2027 call dates not announced", certainty: "no date published", note: "The 2026 calls for standard projects closed on 22 September 2026.",
      prepare: "Define the environmental effect and look for European partners.", links: [{ label: "EU agency CINEA", url: "https://cinea.ec.europa.eu/programmes/life_en" }],
    }),
  ];
}

// ---------- 3. Recommendations ----------

const TECHNICAL = /software|platform|\bsaas\b|\bai\b|artificial intelligence|machine learning|sensor|robot|algorithm|\bapps?\b|hardware|electronic|semiconductor|photonic|laser|biotech|medical device|medtech|engineering|automation|simulation|embedded|battery|drone|3d print/i;
const RESEARCH = /(?<!market |user |desk )\bresearch(?:ers?|ing)?\b|r&d|patent|prototype|forschung|novel (?:method|technology|algorithm)|ph\.?d|scientific (?:publication|paper)/i;
const INSTITUTE = "(?:universit|hochschul|fraunhofer|max planck|helmholtz|leibniz|research institute|research partner|\\btum\\b|\\brwth\\b|\\bkit\\b|\\bdlr\\b)";
const RESEARCH_PARTNER = new RegExp(`research partner|(?:cooperat|collaborat|partner|joint|together with|spin-?off|consortium)[^.]{0,80}${INSTITUTE}|${INSTITUTE}[^.]{0,60}(?:cooperat|collaborat|partner|joint|spin-?off|consortium)`, "i");
const INTERNATIONAL = /horizon (?:europe|2020)|eurostars|eureka|\beu[- ](?:funded|project)|(?:international|european|foreign)[^.]{0,30}(?:partner|consortium|cooperation)|partners? (?:in|from) (?:france|austria|switzerland|italy|spain|poland|denmark|sweden|norway|finland|belgium|the netherlands|czechia|europe)/i;
const PATENT = /patent|utility model|gebrauchsmuster/i;
const CYBER = /cyber|it[- ]security|information security|security research|encrypt|cryptograph|penetration test|malware|intrusion detection|zero[- ]trust|threat detection|vulnerabilit/i;

const VOUCHERS: Record<string, [id: string, name: string]> = {
  Bayern: ["fdb-land-bayern-innovationsgutscheine-ku-handwerk", "Bavarian innovation voucher (Innovationsgutschein)"],
  "Baden-Württemberg": ["fdb-land-baden-wuerttemberg-bw-innovationsgutscheine-fuer-kleine-und-mittlere", "Baden-Württemberg innovation voucher (Innovationsgutschein)"],
  Niedersachsen: ["fdb-land-niedersachsen-innovationsgutscheine", "Lower Saxony innovation voucher (Innovationsgutschein)"],
  Berlin: ["fdb-land-berlin-transfer-bonus", "Berlin Transfer BONUS"],
};

/**
 * The expert's "how to become fundable" cards, only those whose trigger applies; urgent ones first.
 * The crisis card is always a question: we never conclude that a company is in difficulty.
 */
export function recommendations(profile: Profile, goal?: SearchGoal, today = new Date().toISOString().slice(0, 10)): Recommendation[] {
  const f = factsOf(profile, goal);
  const told = (profile.details ?? []).map((d) => `${d.topic}: ${d.detail}`);
  const website = [profile.summary, ...profile.services, ...profile.technologies, ...profile.references.map((r) => `${r.client}: ${r.description}`)].join(". ");
  const all = [website, ...told].join(". ");
  const own = [profile.summary, ...profile.services, ...profile.technologies].join(". "); // not what clients do

  const signals = RESEARCH.test(own);
  const doesResearch = f.research === "yes" || f.research === "partly" || (signals && f.research !== "no");
  const hasResearch = doesResearch || f.purposes.has("research");
  const technical = TECHNICAL.test(own);
  const started = f.started === "yes" || f.started === "signed";
  const why = f.research === "yes" || f.research === "partly" ? "The company says it does research or development" : signals ? "The website mentions research or development" : "The company plans a research or development project";

  const allowance: UnlockedProgramme = { name: "Research allowance (Forschungszulage)", note: "Needs projects with a plan, something new and a technical risk.", url: URLS.allowance };
  const zim: UnlockedProgramme = { name: "ZIM", note: "Paused. Prepare now, expected to reopen in early 2027 (not confirmed).", url: URLS.zim };
  const smeInnovative: UnlockedProgramme = { name: "KMU-innovativ", note: "Federal research grants for small and medium-sized companies; cut-offs depend on the topic, mostly 15 April and 15 October.", url: URLS.smeInnovative };
  const eic: UnlockedProgramme = { name: "EIC Accelerator", note: "Short proposals at any time; next dates for full proposals are 20 January and 17 March 2027.", url: URLS.eic };

  const cards: Recommendation[] = [];
  const add = (card: Omit<Recommendation, "checkedOn" | "deadline" | "kind" | "sources" | "unlocks"> & Partial<Recommendation>) =>
    cards.push({ kind: "tip", deadline: null, sources: [], unlocks: [], ...card, checkedOn: FUNDING_CHECKED_ON });

  const year = Number(today.slice(0, 4));
  if (doesResearch && f.state !== "abroad" && !(f.founded && f.founded >= year)) {
    // Four years from the end of the calendar year in which the financial year ended (AO sections 169, 170; finance ministry letter of 27 October 2026, no. 221).
    const urgent = today <= "2026-12-31" && !(f.founded && f.founded > 2022);
    add({
      id: "retroactive-research-allowance", kind: urgent ? "urgent" : "tip", deadline: urgent ? "2026-12-31" : null,
      title: urgent ? "Research in 2022? The claim has to reach the tax office by 31 December 2026" : "Check the research allowance for past years",
      trigger: `${why}, and the research allowance (Forschungszulage) can also be claimed for past financial years.`,
      action: urgent
        ? "Ask a tax adviser this week whether a claim for financial year 2022 is possible. The tax office needs the claim by 31 December 2026, and the certificate from the certification office (BSFZ) has to exist before that. Without a certificate time is very short, because the office aims to decide within three months of a complete application. Ask the adviser whether to file the certificate application before 31 December anyway: official sources differ on whether that alone keeps a 2022 claim open, and a bill to settle it is still waiting for the Bundesrat. A financial year that ended during 2022 has the same date; one that ended in 2023 has until 31 December 2027."
        : "Ask a tax adviser which past financial years are still open. The claim generally has to reach the tax office within four years after the end of the calendar year in which the financial year ended, and the certificate from the certification office (BSFZ) has to exist first.",
      unlocks: [{ name: "Research allowance (Forschungszulage) for past years", note: "A legal entitlement if the conditions are met; a tax adviser checks the claim.", url: URLS.allowance }],
      sources: [
        { label: "Finance ministry letter, 27 October 2026, no. 220 to 221b, 228, 230", url: URLS.allowanceLetter },
        { label: "Four-year period (section 169 AO)", url: URLS.taxCode169 },
        { label: "Start of the period (section 170 AO)", url: URLS.taxCode170 },
        { label: "Certification office (BSFZ): deadlines (reads more generously than the ministry letter)", url: URLS.allowance },
        { label: "Bill not yet in force (Bundesrat 693/26, article 12)", url: URLS.taxBill },
      ],
    });
  }

  if (!started && (f.started === "no" || f.purposes.size > 0))
    add({
      id: "apply-first", title: "Apply first, start later",
      trigger: f.started === "no" ? "The project has not started and no contracts are signed." : "A project is planned, and we do not know yet whether contracts are signed.",
      action: "Do not sign supply or service contracts before the application is in. Some funders want you to wait for their approval, so check the rule of each programme. Ask the funder whether a contract that depends on the funding, or an early start (vorzeitiger Maßnahmebeginn), is allowed.",
      unlocks: [{ name: "Most grants and promotional loans", note: "They usually exclude projects that have already started. The research allowance is an exception.", url: URLS.bafa }],
      sources: [{ label: "BAFA: start only after its letter", url: URLS.bafa }, { label: "KfW: no projects that have begun", url: URLS.kfwSme }],
    });

  if (technical && !signals && f.research !== "no")
    add({
      id: "visible-research", title: "Make your research and development visible",
      trigger: "The product is technical, but the website says little about research or development.",
      action: "If you develop something new, run it as a project with a plan, a claim of what is new and a technical risk, and keep records. Then show it: a tech blog, publications, patents or the researchers in your team.",
      unlocks: [allowance, zim, smeInnovative, eic],
      sources: [{ label: "What counts as research and development (BSFZ)", url: URLS.allowance }],
    });

  if (hasResearch && !INTERNATIONAL.test(all))
    add({
      id: "think-european", title: "Think European", trigger: `${why}, but we found no international partner.`,
      action: "Look for a partner in another European country and check EU calls next to the German ones.",
      unlocks: [
        { name: "Eurostars", note: "For projects led by an innovative small or medium-sized company with partners from at least two countries. Next cut-off: 4 March 2027.", url: URLS.eurostars },
        eic,
        { name: "Horizon Europe", note: "EU research calls, usually for groups of partners from several countries.", url: URLS.horizon },
      ],
      sources: [{ label: "Eurostars in Germany (DLR)", url: URLS.eurostars }, ...inDatabase("fdb-bund-bmbf-eurostars-3", "Eurostars (federal funding database)"), ...inDatabase("eu-horizon-eic-2027-accelerator-01", "EIC Accelerator (EU funding portal)")],
    });

  if ((hasResearch || technical) && f.research !== "no" && !RESEARCH_PARTNER.test(all)) {
    const voucher = VOUCHERS[f.state ?? ""];
    const url = voucher && grants.get(voucher[0])?.url;
    add({
      id: "research-partner", title: "Work with a university or research institute", trigger: "We found no research partner on the website or in your answers.",
      action: "Bring in a university, a Fraunhofer institute or another research partner for the next development project.",
      unlocks: [
        ...(voucher && url ? [{ name: voucher[1], note: "Listed in the federal funding database; confirm that it is open.", url }] : []),
        { name: "KMU-innovativ joint projects", note: smeInnovative.note, url: smeInnovative.url },
        { ...zim, name: "ZIM cooperation projects" },
        { name: "Research allowance (Forschungszulage)", note: "Counts 70% of the cost of research ordered from others after 27 March 2024.", url: URLS.allowanceLaw },
      ],
      sources: [{ label: "Law (FZulG), section 3", url: URLS.allowanceLaw }],
    });
  }

  if (hasResearch && !PATENT.test(all))
    add({
      id: "protect-inventions", title: "Protect your inventions", trigger: `${why}, but we found no patents.`,
      action: "Talk to a patent attorney about a patent or utility model, before you publish details. A patent also helps to show that you do research.",
      unlocks: [{ name: "WIPANO patent support", note: "For small and medium-sized companies that file for the first time or whose last filing is more than three years ago. Applications until 31 October 2027.", url: URLS.wipano }],
      sources: [{ label: "WIPANO (Projektträger Jülich)", url: URLS.wipano }, ...inDatabase("fdb-bund-bmwi-wipano-foerderung")],
    });

  if (hasResearch && CYBER.test(own))
    add({
      id: "cyber-research", title: "Research contracts from the Cyberagentur",
      trigger: `${why}, and the company works on cyber security.`,
      action: "The federal Cyberagentur pays for high-risk research in cyber security through tenders, not grants: it orders the research and pays for it as a contract. Companies, universities and start-ups can take part. Watch its calls and apply through the competition for participation (Teilnahmewettbewerb).",
      unlocks: [{ name: "Cyberagentur research calls", note: "One call open at the time of checking: Negative-Trust architectures against insider threats (Ne-Trust), until 4 February 2027.", url: URLS.cyberNeTrust }],
      sources: [{ label: "Cyberagentur", url: URLS.cyber }, { label: "Cyberagentur: Ne-Trust call, November 2026", url: URLS.cyberNeTrust }],
    });

  const checks = standardCheck(profile, goal);
  const possible = checks.filter((check) => check.status !== "does not fit");
  if (possible.length > 1)
    add({
      id: "combine-funding", title: "Combine funding", trigger: `${possible.length} of the 4 standard programmes are not ruled out for this company.`,
      action: "A grant, a promotional loan and the research allowance can go together. Check the combination rules of each programme first: the same costs cannot be funded twice beyond the limits.",
      unlocks: possible.map((check) => ({ name: check.name, note: check.status === "fits" ? "The basic rules match." : check.reason, url: check.link })),
      sources: [{ label: "EU state aid rules (Regulation 651/2014, article 8)", url: URLS.gber }],
    });

  const deMinimis = possible.filter((check) => check.id === "bafa-consulting" || (check.id === "state-digital-grant" && STATES[f.state ?? ""]?.digital.deMinimis));
  if (deMinimis.length || (f.publicFunding ?? 0) > 0)
    add({
      id: "de-minimis-budget", title: "Plan your De-minimis budget",
      trigger: deMinimis.length ? "Some of the possible programmes pay De-minimis aid, which is capped." : "The company already had public funding, and part of it may be De-minimis aid, which is capped.",
      action: "The cap is EUR 300,000 in three years for the whole group. List what you already had, and use the rest for the programmes that matter most instead of many small ones.",
      unlocks: deMinimis.map((check) => ({ name: check.name, note: "Counts towards the cap.", url: check.link })),
      sources: [{ label: "EU De-minimis rules (Regulation 2023/2831)", url: URLS.deMinimis }],
    });

  if (told.some((t) => /reject|refus|declin|turned down|abgelehnt|ablehnung/i.test(t) && !/never|not (?:been )?(?:reject|refus|declin)|no reject/i.test(t)))
    add({
      id: "rejection", title: "A rejection is not always the end", trigger: "You told us that an application was rejected.",
      action: "Ask for the reasons in writing and look for a deadline in the letter. Have a lawyer check it: there is usually no right to the money, but there is a right to a fair decision.",
    });

  if ((f.publicFunding ?? 0) > 0)
    add({
      id: "document-everything", title: "After approval: document everything", trigger: "The company has already received public funding.",
      action: "Keep timesheets, invoices and a project log from day one, meet the reporting dates and hand in the proof of use (Verwendungsnachweis). Wrong statements can mean repayment or a criminal case.",
      sources: [{ label: "Subsidy fraud (section 264 StGB)", url: URLS.stateLaw264 }],
    });

  if (!(profile.details ?? []).some((d) => /financial difficult/i.test(d.topic) && /^no\b/i.test(d.detail.trim())))
    add({
      id: "crisis-first", kind: "question", title: "A question before you apply",
      trigger: "We ask every company this; it does not come from your website.",
      action: "Is the company in financial difficulty, for example with losses that use up much of its capital, a restructuring or insolvency proceedings? If so, talk to a restructuring adviser first, because most state aid excludes companies in difficulty. If not, ignore this card.",
      sources: [{ label: "EU state aid rules (Regulation 651/2014, articles 1(4)(c) and 2(18))", url: URLS.gber }],
    });

  return cards;
}
