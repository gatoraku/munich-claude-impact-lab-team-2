/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { readNumber, recommendations, standardCheck, watchList } from "./funding";
import type { Profile } from "./types";

const today = "2026-12-10";
const answers = (more: Record<string, string> = {}) =>
  Object.entries({
    Purpose: "Digitalisation, Consulting", "Project start": "Not started", Staff: "12", "Yearly turnover": "1500000", "Linked companies": "No",
    "Earlier public funding": "0", "Research and development": "Yes", "Year founded": "2015", ...more,
  }).filter(([, detail]) => detail).map(([topic, detail]) => ({ topic, detail }));
const company = (more: Record<string, string> = {}, rest: Partial<Profile> = {}): Profile => ({
  companyName: "Isar Code GmbH", website: null, summary: "We build a software platform for mid-sized companies.", services: ["Software development"],
  technologies: ["Java"], city: "Munich", country: "Germany", size: "small", references: [], certifications: [], languages: ["German"], openQuestions: [], details: answers(more), ...rest,
});
const bare = (rest: Partial<Profile> = {}) => company({}, { details: undefined, ...rest });
const statuses = (profile: Profile) => standardCheck(profile).map((c) => c.status);
const cards = (profile: Profile, on = today) => recommendations(profile, undefined, on).map((c) => c.id);

const CITIES: Record<string, string> = {
  "Baden-Württemberg": "Stuttgart", Bayern: "Munich", Berlin: "Berlin", Brandenburg: "Potsdam", Bremen: "Bremen", Hamburg: "Hamburg", Hessen: "Wiesbaden",
  "Mecklenburg-Vorpommern": "Schwerin", Niedersachsen: "Hannover", "Nordrhein-Westfalen": "Düsseldorf", "Rheinland-Pfalz": "Mainz", Saarland: "Saarbrücken",
  Sachsen: "Dresden", "Sachsen-Anhalt": "Magdeburg", "Schleswig-Holstein": "Kiel", Thüringen: "Erfurt",
};

describe("standardCheck", () => {
  const places = [...Object.values(CITIES), null, "Vienna"].map((city) => [city, city === "Vienna" ? "Austria" : "Germany"] as const);
  test.each(places)("always returns the four checks, with links (%s)", (city, country) => {
    for (const profile of [company({}, { city, country }), bare({ city, country })]) {
      const checks = standardCheck(profile);
      expect(checks.map((c) => c.id)).toEqual(["research-allowance", "bafa-consulting", "promotional-loan", "state-digital-grant"]);
      for (const check of checks) {
        expect(check.reason).toMatch(/^[^\n]{20,}\.$/);
        expect(check.links[0]!.url).toBe(check.link);
        for (const link of check.links) expect(link.url).toStartWith("https://");
        expect(check.right).toBe(check.id === "research-allowance" ? "legal entitlement" : "at the funder's discretion");
      }
    }
  });

  test("names each state's loan, linked from our data", () => {
    for (const [state, city] of Object.entries(CITIES)) {
      const loan = standardCheck(company({}, { city }))[2]!;
      expect([state, loan.links.length]).toEqual([state, state === "Mecklenburg-Vorpommern" ? 3 : 4]);
    }
  });

  test("a small Bavarian company with all answers fits everything", () => expect(statuses(company())).toEqual(["fits", "fits", "fits", "fits"]));

  test("without answers nothing is called a fit", () => {
    for (const city of Object.values(CITIES)) expect(statuses(bare({ city }))).not.toContain("fits");
  });

  test("only states with an open general grant can fit", () => {
    const fitting = Object.entries(CITIES).filter(([, city]) => statuses(company({}, { city }))[3] === "fits").map(([state]) => state);
    expect(fitting).toEqual(["Bayern", "Brandenburg", "Saarland", "Schleswig-Holstein"]);
    for (const city of ["Stuttgart", "Berlin", "Wiesbaden", "Hannover", "Mainz", "Magdeburg", "Erfurt"]) {
      const check = standardCheck(company({}, { city }))[3]!;
      expect(check.status).toBe("does not fit");
      expect(check.reason).toMatch(/no open|could not confirm/i);
    }
  });

  test("Saxony depends on the region", () => {
    const at = (city: string) => statuses(company({}, { city }))[3];
    expect([at("Leipzig"), at("Dresden"), at("Döbeln")]).toEqual(["fits", "does not fit", "ask"]);
  });

  test.each(["Contracts signed", "Already started"])("a late application blocks grants, not the research allowance (%s)", (start) => {
    const [allowance, bafa, loan, digital] = statuses(company({ "Project start": start }));
    expect([allowance, bafa, digital]).toEqual(["fits", "does not fit", "does not fit"]);
    expect(loan).toBe(start === "Already started" ? "does not fit" : "ask");
  });

  test("size and linked companies", () => {
    expect(statuses(company({ Staff: "400" }))).toEqual(["fits", "does not fit", "ask", "does not fit"]);
    expect(statuses(company({ "Linked companies": "Not sure" })).slice(1, 3)).toEqual(["ask", "ask"]);
    expect(statuses(company({ "Yearly turnover": "4" }))[1]).toBe("ask"); // 4 euros, or 4 million?
  });

  test("a used-up De-minimis budget is a question", () => expect(statuses(company({ "Earlier public funding": "300000" }))).toEqual(["fits", "ask", "fits", "ask"]));

  test("research allowance follows the answer", () => {
    const allowance = (answer: string) => statuses(company({ "Research and development": answer }))[0];
    expect(["Yes", "Partly", "No", "Not sure", ""].map(allowance)).toEqual(["fits", "ask", "does not fit", "ask", "ask"]);
    expect(standardCheck(company())[0]!.terms.join(" ")).not.toMatch(/EUR|€/);
  });

  test("consulting firms and non-profits get a question", () => {
    expect(statuses(company({}, { services: ["IT consulting"] }))[1]).toBe("ask");
    expect(statuses(company({}, { companyName: "Isar Hilfe gGmbH" })).slice(0, 2)).toEqual(["ask", "ask"]);
  });
});

test("readNumber reads typical answers and leaves unclear ones open", () => {
  const read = (t: string) => readNumber(t);
  expect(["about 4 million euros", "1.500.000", "1,5 Mio. EUR", "250k", "12 people", "1,200,000 euros in 2025", "none", "50 000 €"].map(read)).toEqual([4e6, 1.5e6, 1.5e6, 250e3, 12, 1.2e6, 0, 50e3]);
  expect(["", "not sure", "10 to 12 million", "100,000 and 250,000"].map(read)).toEqual([null, null, null, null]);
});

test("the watch list starts with ZIM and never asks anyone to apply now", () => {
  const list = watchList();
  expect(list[0]).toMatchObject({ id: "zim", expected: "Early 2027", certainty: "targeted, not confirmed" });
  for (const item of list) {
    expect(item.headline).toBe("Prepare now, expected to reopen");
    expect(item.source).toStartWith("https://");
  }
  expect(list.find((w) => w.id === "ipcei-cic")).toMatchObject({ certainty: "no date published", regions: [] });
});

describe("recommendations", () => {
  test("research cards follow their triggers", () => {
    const silent = company({ "Research and development": "" });
    expect(cards(silent)).toContain("visible-research");
    expect(cards(silent)).not.toContain("think-european");
    const researcher = company({}, { summary: "We develop laser sensors. Our researchers hold two patents and work in a joint project with the University of Stuttgart and a European partner." });
    for (const id of ["visible-research", "think-european", "research-partner", "protect-inventions"] as const) expect(cards(researcher)).not.toContain(id);
    expect(cards(company())).toEqual(expect.arrayContaining(["think-european", "research-partner", "protect-inventions"]));
  });

  test("the Cyberagentur card only for research in cyber security", () => {
    expect(cards(company())).not.toContain("cyber-research");
    expect(cards(company({}, { summary: "We develop intrusion detection software for industrial networks." }))).toContain("cyber-research");
    expect(cards(company({ "Research and development": "" }, { summary: "We sell firewalls and IT security services." }))).not.toContain("cyber-research");
  });

  test("a university as a client is not a research partner", () =>
    expect(cards(company({}, { references: [{ client: "University of Munich", description: "Built a booking portal.", publicSector: true }] }))).toContain("research-partner"));

  test("the 2022 claim is urgent, comes first and names no amount", () => {
    const card = recommendations(company(), undefined, today)[0]!;
    expect(card).toMatchObject({ id: "retroactive-research-allowance", kind: "urgent", deadline: "2026-12-31" });
    expect(card.action).toMatch(/tax adviser/);
    expect(card.action).toMatch(/certificate/);
    expect(JSON.stringify(card)).not.toMatch(/EUR|€|\d%/);
  });

  test("the 2022 claim is hidden without research, and loses its date when it cannot apply", () => {
    for (const answer of ["No", ""]) expect(cards(company({ "Research and development": answer }))).not.toContain("retroactive-research-allowance");
    for (const card of [recommendations(company({ "Year founded": "2024" }), undefined, today)[0]!, recommendations(company(), undefined, "2027-01-01")[0]!]) {
      expect(card).toMatchObject({ id: "retroactive-research-allowance", kind: "tip", deadline: null });
      expect(JSON.stringify([card.title, card.action])).not.toContain("2026");
    }
    expect(cards(company({ "Year founded": "2026" }))).not.toContain("retroactive-research-allowance");
  });

  test("apply first only before contracts are signed", () => {
    expect(cards(company())).toContain("apply-first");
    expect(cards(company({ "Project start": "Contracts signed" }))).not.toContain("apply-first");
  });

  test("the crisis card is always a question and never a conclusion", () => {
    for (const profile of [company(), bare(), bare({ summary: "The company is restructuring after heavy losses." })]) {
      const card = recommendations(profile, undefined, today).find((c) => c.id === "crisis-first")!;
      expect(card.kind).toBe("question");
      expect(card.trigger).toContain("every company");
    }
  });

  test("rejection and documentation need the user's word", () => {
    expect(cards(company())).not.toContain("rejection");
    expect(cards(company())).not.toContain("document-everything");
    expect(cards(company({ "Earlier public funding": "50000", "Earlier applications": "One was rejected in 2025" }))).toEqual(expect.arrayContaining(["rejection", "document-everything", "de-minimis-budget"]));
  });

  test("links are https, ZIM is always marked as paused, nothing says apply now", () => {
    const everything = [company(), bare(), company({ "Research and development": "" })].flatMap((p) => recommendations(p, undefined, today));
    for (const card of everything) {
      for (const link of [...card.sources, ...card.unlocks]) expect(link.url).toStartWith("https://");
      for (const p of card.unlocks) if (p.name.startsWith("ZIM")) expect(p.note).toContain("Paused");
    }
    expect(JSON.stringify([everything, watchList(), Object.values(CITIES).map((city) => standardCheck(company({}, { city })))])).not.toMatch(/apply now/i);
  });
});
