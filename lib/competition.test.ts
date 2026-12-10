import { describe, expect, test } from "bun:test";
import awardsJson from "../data/awards.json";
import tendersJson from "../data/tenders.json";
import { chanceFor, companyKey, competitionFor, withoutLegalForm } from "./competition";
import type { Award, Competition, MarkStatus, RequirementMark, Tender } from "./types";

const awards = awardsJson as Award[];
const tenders = tendersJson as Tender[];

let id = 0;
const award = (title: string, winners: string[], extra: Partial<Award> = {}): Award => ({
  id: `a${++id}`,
  title,
  buyer: `Buyer ${id}`,
  publishedAt: "2026-01-01",
  cpv: ["72000000"],
  winners: winners.map((name) => ({ name, size: "unknown", city: null })),
  bidCounts: [2],
  url: "",
  ...extra,
});
const tender = (title: string, extra: Partial<Tender> = {}): Tender => ({
  id: "t1",
  title,
  titleEn: null,
  buyer: "Stadt Bonn",
  buyerCity: "Bonn",
  publishedAt: "2026-12-01",
  deadline: "2027-01-10",
  cpv: ["72000000"],
  descriptions: [],
  selectionCriteria: [],
  awardCriteria: [],
  estimatedValueEur: null,
  url: "",
  ...extra,
});

describe("companyKey", () => {
  const same = (a: string, b: string) => expect(companyKey(a)).toBe(companyKey(b));
  const different = (a: string, b: string) => expect(companyKey(a)).not.toBe(companyKey(b));

  test("merges spelling variants found in the data", () => {
    same("Computacenter AG & Co. oHG", "Computacenter AG &Co.oHG");
    same("SoftwareONE Deutschland GmbH", "SoftwareOne Deutschland GmbH");
    same("]init[ AG für digitale Kommunikation", "init Aktiengesellschaft für Digitale Kommunikation");
    same("Bechtle Network & Security Solutions GmbH", "Bechtle Network und Security Solutions GmbH");
    same("PricewaterhouseCoopers GmbH WPG", "PricewaterhouseCoopers GmbH Wirtschaftsprüfungsgesellschaft");
  });

  test("keeps different legal entities apart", () => {
    different("Bechtle GmbH", "Bechtle AG");
    different("Bechtle GmbH", "Bechtle GmbH & Co. KG");
    different("SVA GmbH", "SVA System Vertrieb Alexander GmbH");
    different("SoftwareONE Deutschland GmbH", "SoftwareONE Netherlands B.V.");
  });
});

describe("competitionFor", () => {
  test("a shared generic code or generic words do not make a match", () => {
    const c = competitionFor(tender("Rahmenvertrag Penetrationstests"), [
      award("Rahmenvertrag Dienstleistungen", ["Generic GmbH"]),
      award("Durchführung Penetrationstest", ["Pentest GmbH"]),
    ]);
    expect(c.competitors.map((x) => x.name)).toEqual(["Pentest GmbH"]);
    expect(c.basis).toContain("a closely similar contract");
  });

  test("counts a notice once, merges name variants, and groups split notices", () => {
    const split = { buyer: "ITZBund", publishedAt: "2026-02-02" };
    const c = competitionFor(tender("Veeam Lizenzen"), [
      award("Veeam Lizenzen", ["Acme GmbH", "ACME  GmbH"], { bidCounts: [1, 2, 3] }),
      award("Veeam Lizenzen Los 1", ["Acme GmbH"], split),
      award("Veeam Lizenzen Los 2", ["Acme GmbH"], split),
    ]);
    expect(c.similarAwards).toBe(2);
    expect(c.competitors).toHaveLength(1);
    expect(c.competitors[0].wins).toBe(2);
  });

  test("a framework with many winners does not outrank a direct winner", () => {
    const many = Array.from({ length: 30 }, (_, i) => `Pool ${i} GmbH`);
    const c = competitionFor(tender("Veeam Lizenzen"), [
      award("Veeam Lizenzen", many),
      award("Veeam Lizenzen", ["Direct GmbH"]),
    ]);
    expect(c.competitors[0].name).toBe("Direct GmbH");
  });

  test("leaves out the user's company, with or without its legal form", () => {
    const list = [award("Veeam Lizenzen", ["adesso SE"]), award("Veeam Lizenzen", ["Bechtle AG", "Bechtle GmbH"])];
    const names = (excludeCompany: string) =>
      competitionFor(tender("Veeam Lizenzen"), list, { excludeCompany }).competitors.map((c) => c.name).sort();
    expect(names("adesso")).toEqual(["Bechtle AG", "Bechtle GmbH"]);
    expect(names("Bechtle AG")).toEqual(["Bechtle GmbH", "adesso SE"]);
    expect(names("Bechtle")).toEqual(["adesso SE"]);
  });

  test("bid numbers need enough data and one large notice cannot decide them", () => {
    const few = [award("Veeam Lizenzen", ["A GmbH"], { bidCounts: [1, 1, 1] })];
    expect(competitionFor(tender("Veeam Lizenzen"), few)).toMatchObject({ typicalBids: null, singleBidShare: null });

    const list = Array.from({ length: 12 }, () => award("Veeam Lizenzen", ["A GmbH"], { bidCounts: [2] }));
    list.push(award("Veeam Lizenzen", ["B GmbH"], { bidCounts: Array(60).fill(20) }));
    expect(competitionFor(tender("Veeam Lizenzen"), list)).toMatchObject({ typicalBids: 2, singleBidShare: 0 });
  });

  test("a name without legal form joins its only full name, and stays apart when there are several", () => {
    const list = [
      award("Veeam Lizenzen", ["NetApp Deutschland GmbH"]),
      award("Veeam Lizenzen", ["NetApp Deutschland"]),
      award("Veeam Lizenzen", ["Bechtle"]),
      award("Veeam Lizenzen", ["Bechtle AG", "Bechtle GmbH"]),
    ];
    const names = competitionFor(tender("Veeam Lizenzen"), list).competitors.map((c) => c.name).sort();
    expect(names).toEqual(["Bechtle", "Bechtle AG", "Bechtle GmbH", "NetApp Deutschland GmbH"]);
  });

  test("one ambiguous word, the buyer, or a framework prefix never names a company", () => {
    const buyer = "IT-Dienstleistungszentrum Berlin";
    const c = competitionFor(tender("ITDZ Berlin: OV RV Datenschleuse Detektion", { buyer, cpv: ["72212100"] }), [
      award("ITDZ Berlin: OV RV Grafik, PPT, Text", ["Grafik GmbH"], { buyer }),
      award("ITDZ Berlin: RV Wasser", ["Wasser GmbH"], { buyer, cpv: ["72212100"] }),
      award("KI-basierte Detektion von Totästen", ["Wald GmbH"]),
      award("Datenplattform", ["Daten GmbH"], { cpv: ["72212100"] }),
    ]);
    expect(c.competitors).toEqual([]);
    expect(c.basis).toContain("no past winners of closely similar contracts");
  });

  test("a subject word needs a second one, its neighbour, or a specific code", () => {
    const names = (title: string, other: string, cpv = ["72000000"]) => {
      const filler = Array.from({ length: 400 }, (_, i) => award(`Thema${i}`, [`F${i} GmbH`]));
      const list = [...filler, award(other, ["X GmbH"], { cpv })];
      return competitionFor(tender(title, { cpv }), list).competitors.length;
    };
    expect(names("Wartung Citrix Farm", "Citrix Schulung Verkehr")).toBe(0);
    expect(names("Wartung Citrix Farm", "Citrix Schulung", ["72212100"])).toBe(1);
    expect(names("Citrix Lizenzen 2027", "Verlängerung Citrix-Lizenzen")).toBe(1);
    expect(names("Jira und Confluence", "Confluence sowie Jira Hosting")).toBe(1);
  });

  test("placeholders are not companies, and no match gives an honest empty answer", () => {
    const list = [award("Veeam Lizenzen", ["vertraulich", "wird nicht veröffentlicht"])];
    expect(competitionFor(tender("Veeam Lizenzen"), list).competitors).toEqual([]);
    expect(competitionFor(tender("Drohnen"), list)).toMatchObject({ similarAwards: 0, competitors: [], typicalBids: null });
  });

  test("real data: Atlassian licences find Atlassian resellers", () => {
    const t = tenders.find((x) => x.title.startsWith("Atlassian Lizenzen"));
    if (!t) return; // the data file is refreshed from TED
    const top = competitionFor(t, awards).competitors[0];
    expect(top.examples[0].title).toMatch(/Atlassian|Jira|Confluence/i);
  });

  test("real data: every result is well formed, and fast once the index is built", () => {
    competitionFor(tenders[0], awards);
    const start = performance.now();
    const all = tenders.map((t) => competitionFor(t, awards));
    expect((performance.now() - start) / tenders.length).toBeLessThan(40); // 5 tenders: under 200 ms
    const byId = new Map(awards.map((a) => [a.id, a]));
    for (const c of all) {
      expect(c.competitors.length).toBeLessThanOrEqual(5);
      for (const x of c.competitors) {
        // The evidence must hold: every example notice really names this company.
        for (const e of x.examples)
          expect(byId.get(e.awardId)!.winners.map((w) => withoutLegalForm(w.name))).toContain(withoutLegalForm(x.name));
        expect(x.examples.length).toBeGreaterThan(0);
        expect(x.examples.length).toBeLessThanOrEqual(3);
        expect(x.wins).toBeGreaterThanOrEqual(x.examples.length);
      }
    }
  });
});

describe("chanceFor", () => {
  const mark = (status: MarkStatus, mandatory = false): RequirementMark => ({
    requirement: "ISO 27001 certificate",
    status,
    quote: "",
    evidence: "",
    mandatory,
  });
  const marks = (met: number, ask = 0, missing = 0) => [
    ...Array.from({ length: met }, () => mark("met", true)),
    ...Array.from({ length: ask }, () => mark("ask")),
    ...Array.from({ length: missing }, () => mark("missing")),
  ];
  const market = (typicalBids: number | null): Competition => ({
    competitors: [],
    typicalBids,
    singleBidShare: typicalBids === null ? null : 0.2,
    similarAwards: 12,
    basis: "",
  });

  test.each([
    ["no marks", marks(0), null, 2, "unknown"],
    ["only open questions", marks(0, 4), null, 2, "unknown"],
    ["missing mandatory, else perfect", [...marks(5), mark("missing", true)], 95, 1, "low"],
    ["strong fit, few bids", marks(5), 90, 2, "high"],
    ["strong fit, no score", marks(5), null, 2, "high"],
    ["strong fit, crowded", marks(5), 90, 8, "medium"],
    ["strong fit, bids unknown", marks(5), 90, null, "medium"],
    ["strong fit, many open", marks(3, 3), 90, 2, "medium"],
    ["strong fit, one mandatory open", [...marks(5), mark("ask", true)], 90, 2, "medium"],
    ["middling fit", marks(3, 0, 2), 60, 3, "medium"],
    ["middling fit, crowded", marks(3, 0, 2), 60, 9, "low"],
    ["weak fit", marks(1, 0, 3), 25, 2, "low"],
  ] as const)("%s", (_, m, score, bids, level) => {
    const c = chanceFor([...m], score, market(bids));
    expect(c.level).toBe(level);
    expect(c.reasons.length).toBeGreaterThanOrEqual(2);
    expect(c.reasons.length).toBeLessThanOrEqual(4);
    expect(c.reasons.join(" ")).not.toMatch(/%|will bid|undefined|null/);
  });

  test("names the facts", () => {
    expect(chanceFor(marks(5), 90, market(2)).reasons).toContain("Similar contracts usually get 2 bids.");
    expect(chanceFor(marks(5), 90, market(1.5)).reasons).toContain("Similar contracts usually get 1 to 2 bids.");
    expect(chanceFor([mark("missing", true)], 0, market(1)).reasons[0]).toContain("ISO 27001 certificate");
  });
});
