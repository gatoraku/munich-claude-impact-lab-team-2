import { describe, expect, test } from "bun:test";
import { findPartners, pastContracts } from "./partners";
import type { Award, Profile, RequirementMark, Tender } from "./types";

const profile: Profile = { companyName: "Klein GmbH", website: null, summary: "Pentests.", services: [], technologies: [], city: null, country: "Germany", size: "small", references: [], certifications: [], languages: [], openQuestions: [] };
const quote = "drei vergleichbare Referenzen über Penetrationstests";
const insurance = "eine Haftpflichtversicherung über 500.000 Euro";
const tender: Tender = {
  id: "1", title: "Penetrationstests für die Bank", titleEn: null, buyer: "Bank", buyerCity: null, publishedAt: "2026-12-01", deadline: "2027-01-10", cpv: ["72000000"],
  descriptions: [], selectionCriteria: [`Der Bieter nennt ${quote}.`, `Der Bieter hat ${insurance}.`], awardCriteria: [], estimatedValueEur: null, url: "https://example.org/1",
};
const mark = (text: string, status: RequirementMark["status"] = "ask"): RequirementMark => ({ requirement: text, quote: text, status, evidence: "", mandatory: true });
const award = (id: string, winners: string[], buyer = "Stadt"): Award => ({
  id, title: `Durchführung von Penetrationstests, Auftrag ${"ABCD"[Number(id) - 1]}`, buyer, publishedAt: `2026-0${id}-01`, cpv: ["72000000"], bidCounts: [2], url: `https://example.org/a${id}`,
  winners: winners.map((name) => ({ name, size: "small" as const, city: "Köln" })),
});
const competition = { competitors: [], typicalBids: null, singleBidShare: null, similarAwards: 0, basis: "" };
const run = (awards: Award[], marks: RequirementMark[], pick: (user: string) => unknown) => {
  const calls: string[] = [];
  const ask = (async ({ user }: { user: string }) => { calls.push(user); return pick(user); }) as never;
  return findPartners({ profile, match: { tender, marks, competition, summary: "", tips: [] } }, { ask, awards }).then((result) => ({ result, calls }));
};
/** A fake Claude that names every contract it was shown, plus one that does not exist. */
const all = (user: string) => ({
  gaps: [
    { pointNumber: 1, kind: "references", partnerCanHelp: true, how: "Bring references.", proof: [...user.matchAll(/^(\d+)\. Durch/gm)].map((m) => ({ awardNumber: Number(m[1]), why: "Same work." })).concat({ awardNumber: 99, why: "x" }) },
    { pointNumber: 2, kind: "other", partnerCanHelp: true, how: "Own insurance.", proof: [{ awardNumber: 1, why: "x" }] },
  ],
});

describe("findPartners", () => {
  test("names only real winners, once each, and never the company itself or a private person", async () => {
    const { result } = await run([award("1", ["Partner AG", "Klein GmbH"]), award("2", ["Partner AG"]), award("3", ["Claudia Weber"])], [mark(quote), mark(insurance)], all);
    expect(result.partners.map((p) => p.name)).toEqual(["Partner AG"]);
    expect(result.partners[0]!.proof.map((p) => p.publishedAt)).toEqual(["2026-02-01", "2026-01-01"]);
    expect(result.partners[0]!.mayHelpWith).toEqual([{ requirement: quote, why: "Same work." }]);
  });

  test("looks for help only with what is missing, when something is", async () => {
    const { result } = await run([award("1", ["Partner AG"])], [mark(quote, "missing"), mark(insurance, "ask")], all);
    expect(result.gaps.map((g) => g.requirement)).toEqual([quote]);
  });

  test("insurance and other own duties are never a partner's job", async () => {
    const { result } = await run([award("1", ["Partner AG"])], [mark(quote), mark(insurance)], all);
    expect(result.gaps.map((g) => [g.requirement, g.partnerCanHelp])).toEqual([[quote, true], [insurance, false]]);
  });

  test("warns when a company already worked for this buyer, and lists it last", async () => {
    const { result } = await run([award("1", ["Hausfirma AG"], "Bank"), award("2", ["Partner AG"])], [mark(quote)], all);
    expect(result.partners.map((p) => [p.name, p.mayCompete])).toEqual([["Partner AG", false], ["Hausfirma AG", true]]);
  });

  test("asks nothing when every requirement is met or no quote can be proven", async () => {
    const { result, calls } = await run([award("1", ["Partner AG"])], [mark(quote, "met"), mark("steht nicht in der Bekanntmachung")], all);
    expect(result.gaps).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  test("shows Claude only contracts on the subject", () => {
    const other: Award = { ...award("4", ["Putz GmbH"]), title: "Unterhaltsreinigung im Rathaus", cpv: ["90910000"] };
    expect(pastContracts(tender, [mark(quote)], "", [award("1", ["Partner AG"]), other]).map((a) => a.id)).toEqual(["1"]);
  });
});
