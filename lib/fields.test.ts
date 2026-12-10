import { describe, expect, test } from "bun:test";
import awardsJson from "../data/awards.json";
import tendersJson from "../data/tenders.json";
import { competitionFor } from "./competition";
import { awardsIn, fieldOf, inSameFields, otherTrade, sameTrade } from "./fields";
import { isPrivatePerson } from "./history";
import { searchSaved } from "./ted";
import type { Award, Tender } from "./types";

const awards = awardsJson as Award[], tenders = tendersJson as Tender[];
const tender = (title: string, cpv: string[], extra: Partial<Tender> = {}): Tender => ({
  id: title, title, titleEn: null, buyer: "Stadt Bonn", buyerCity: "Bonn", publishedAt: "2026-12-01", deadline: "2027-01-10", cpv,
  descriptions: [], selectionCriteria: [], awardCriteria: [], estimatedValueEur: null, url: "", ...extra,
});
const award = (title: string, cpv: string[], winner: string): Award => ({ id: winner, title, buyer: `Buyer ${winner}`, publishedAt: "2026-01-01", cpv, winners: [{ name: winner, size: "small", city: null }], bidCounts: [3], url: "" });

describe("fields", () => {
  test("a contract with an IT service is IT, everything else goes by its main code", () => {
    expect(fieldOf(["45000000", "72212100"])).toBe("it");
    expect(fieldOf(["90910000", "48000000"])).toBe("90");
    expect(fieldOf(["48000000"])).toBe("goods-48");
    expect(fieldOf([])).toBeNull();
  });

  test("tells trades apart, and general codes name no trade", () => {
    expect(sameTrade(["45311200"], ["45310000", "45000000"])).toBe(true);
    expect(sameTrade(["45311200"], ["45442100"])).toBe(false);
    expect(sameTrade(["45311200"], ["45312100"])).toBe(false); // sockets and fire alarms
    expect(sameTrade(["45000000"], ["45000000"])).toBe(false);
    expect(sameTrade(["90911200"], ["90900000"])).toBe(true);
    expect(sameTrade(["90911200"], ["90511000"])).toBe(false);
    expect([["45310000", "45421000"], ["45310000", "45000000"], ["72212100", "45421000"]].map(([a, b]) => otherTrade([a!], [b!]))).toEqual([true, false, false]);
  });

  test("fills up a list only from the fields most hits are in", () => {
    const it = Array.from({ length: 5 }, (_, i) => tender(`it${i}`, ["72000000"])), cleaning = tender("c", ["90910000"]);
    expect(inSameFields([...it, cleaning], [...it, cleaning])).toEqual(it);
    expect(inSameFields([...it, cleaning], [])).toHaveLength(6);
  });

  test("an IT tender is compared with IT contracts only, so other fields cannot change its numbers", () => {
    const it = awardsIn("it", awards);
    expect(it.every((a) => a.cpv.some((c) => c.startsWith("72")))).toBe(true);
    const pentest = tenders.find((t) => t.id === "826634-2026");
    if (pentest) expect(competitionFor(pentest, awards)).toEqual(competitionFor(pentest, it));
  });

  test("outside IT one long word and the same code do not name a rival, and another trade never does", () => {
    const filler = Array.from({ length: 60 }, (_, i) => award(`Thema${i} Gebäude`, ["90910000"], `F${i} GmbH`));
    const rivals = (title: string, cpv: string) => competitionFor(tender("Unterhaltsreinigung und Glasreinigung Grundschule", ["90911200"]), [...filler, award(title, [cpv], "X GmbH")]).competitors.length;
    expect(rivals("Unterhaltsreinigung Klärwerk", "90911200")).toBe(0);
    expect(rivals("Unterhaltsreinigung, Glasreinigung Rathaus", "90911200")).toBe(1);
    expect(rivals("Unterhaltsreinigung, Glasreinigung Rathaus", "90511000")).toBe(0);
  });

  test("tenders of EU institutions are not compared with German contracts", () => {
    const c = competitionFor(tender("Penetrationstest", ["72000000"], { id: "eu-tender-1" }), [award("Penetrationstest", ["72000000"], "X GmbH")]);
    expect([c.competitors.length, c.typicalBids]).toEqual([0, null]);
  });
});

describe("saved data of all fields", () => {
  const others = awards.filter((a) => fieldOf(a.cpv) !== "it");

  test("names no private persons and holds no email addresses", () => {
    expect(others.flatMap((a) => a.winners).filter((w) => isPrivatePerson(w.name))).toEqual([]);
    expect(JSON.stringify(tenders)).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/);
  });

  test.each([
    ["Office cleaning and window cleaning", /^909/], ["Garden and landscape maintenance", /^(77|45|71|90)/], ["Electrical installation", /^(45|71|50|51|31)/],
    ["Painting work", /^45/], ["Architectural services for schools", /^71/], ["Road construction and civil works", /^(45|71)/], ["Vocational training for job seekers", /^80/],
  ])("finds open tenders for %s", (purpose, codes) => {
    const hits = searchSaved(purpose, tenders, { limit: 5, today: "2026-12-10" });
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(hits.filter((h) => codes.test(h.tender.cpv[0]!)).length).toBeGreaterThanOrEqual(hits.length - 1);
  });
});
