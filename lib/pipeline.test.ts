import { describe, expect, test } from "bun:test";
import examples from "../data/examples.json";
import type { AskJson } from "./claude";
import { once } from "./http";
import { asSeller, checkableFirst, directFirst, matchProfile, timeLeftFor } from "./pipeline";
import type { GrantMatch, Profile, RequirementMark, Tender } from "./types";

const profile = (examples as unknown as { profile: Profile }[])[0]!.profile;
const today = "2026-12-10";
const never = new Promise<never>(() => {});
const noLive = async () => null;
const idsIn = (text: string) => [...text.matchAll(/^(\S+) \| /gm)].map((m) => m[1]!);
/** Answers the shortlist with the first tenders of the list, and every check with `check`. */
const fake = (check: (user: string) => Promise<unknown>, pick: (ids: string[]) => Promise<unknown> = async (ids) => ({ ids: ids.slice(0, 10) })): AskJson =>
  (async ({ system, user }) => (system.includes("<tenders>") ? pick(idsIn(system)) : check(user))) as AskJson;
const plain = { fit: "partial", summary: "Fits in part.", marks: [], tips: [] };

describe("matchProfile keeps to its time", () => {
  test("a shortlist that hangs is replaced by the search order, and the answer says it is partial", async () => {
    const start = Date.now();
    const out = await matchProfile(profile, undefined, 5, { ask: fake(async () => plain, () => never), live: noLive, shortlistMs: 50, checkMs: 500, today });
    expect(Date.now() - start).toBeLessThan(2000);
    expect(out.matches.length).toBe(5);
    expect(out.matches.every((m) => m.tender.deadline > today)).toBe(true);
    expect(out).toMatchObject({ checked: 7, weak: 0, notChecked: 0, live: false, partial: true });
  });

  test("checks that hang are left out and counted, the others are returned in time", async () => {
    let n = 0;
    const start = Date.now();
    const out = await matchProfile(profile, undefined, 5, { ask: fake(() => (n++ % 2 ? never : Promise.resolve(plain))), live: noLive, shortlistMs: 500, checkMs: 50, today });
    expect(Date.now() - start).toBeLessThan(2000);
    expect(out).toMatchObject({ checked: 7, notChecked: 3, partial: true });
    expect(out.matches.length).toBe(4);
  });

  test("when every check hangs the user gets an error, not an empty list", async () => {
    await expect(matchProfile(profile, undefined, 5, { ask: fake(() => never), live: noLive, shortlistMs: 500, checkMs: 50, today })).rejects.toThrow("could not check");
  });

  test("a complete answer is not partial, counts weak fits, and keeps the shortlist order within the same fit", async () => {
    let n = 0;
    const out = await matchProfile(profile, undefined, 5, { ask: fake(async () => ({ ...plain, fit: n++ === 0 ? "weak" : "partial" })), live: async () => [], shortlistMs: 500, checkMs: 500, today });
    expect(out).toMatchObject({ checked: 7, weak: 1, notChecked: 0, live: false, partial: false });
    expect(out.matches.length).toBe(5);
    // The picker returns the list backwards; with the same fit everywhere, the result must keep that order.
    let order: string[] = [];
    const backwards = await matchProfile(profile, undefined, 5, { ask: fake(async () => plain, async (ids) => ({ ids: (order = ids.slice(0, 10).reverse()) })), live: noLive, today });
    const shown = backwards.matches.map((m) => m.tender.id);
    expect(shown).toEqual(order.filter((id) => shown.includes(id)).slice(0, 5));
    expect(shown[0]).toBe(order[0]!);
  });
});

describe("the same limits hold for the United Kingdom", () => {
  const goal = { purpose: "office cleaning", durationMonths: null };
  const uk = { country: "UK" as const, today, live: async () => { throw new Error("no live search abroad"); } };
  test("a shortlist that hangs falls back to the search order: UK cleaning notices, marked as partial and not live", async () => {
    const out = await matchProfile(profile, goal, 5, { ...uk, ask: fake(async () => plain, () => never), shortlistMs: 50, checkMs: 500 });
    expect(out).toMatchObject({ checked: 7, weak: 0, notChecked: 0, live: false, partial: true, country: "UK" });
    expect(out.matches).toHaveLength(5);
    for (const m of out.matches) {
      expect(m.tender.id).toStartWith("uk-");
      expect(m.tender.title).toMatch(/clean/i);
      expect(m.timeLeft!.days).toBeGreaterThan(0);
    }
    expect(out.credit).toContain("Open Government Licence");
  });
  test("an empty pick does not hide fitting notices", async () => {
    const out = await matchProfile(profile, goal, 5, { ...uk, ask: fake(async () => plain, async () => ({ ids: [] })) });
    expect(out).toMatchObject({ checked: 7, partial: false });
    expect(out.matches).toHaveLength(5);
    const none = await matchProfile(profile, goal, 5, { ...uk, ask: fake(async () => ({ ...plain, fit: "weak" }), async () => ({ ids: [] })) });
    expect(none).toMatchObject({ matches: [], checked: 7, weak: 7 });
  });
  test("checks that hang are counted, a complete answer is not partial", async () => {
    let n = 0;
    expect(await matchProfile(profile, goal, 5, { ...uk, ask: fake(() => (n++ % 2 ? never : Promise.resolve(plain))), shortlistMs: 500, checkMs: 50 })).toMatchObject({ checked: 7, notChecked: 3, partial: true, live: false });
    expect(await matchProfile(profile, goal, 5, { ...uk, ask: fake(async () => plain), shortlistMs: 500, checkMs: 500 })).toMatchObject({ notChecked: 0, partial: false, live: false });
  });
});

describe("timeLeftFor", () => {
  const mark = (status: RequirementMark["status"], mandatory = true): RequirementMark => ({ requirement: "r", quote: "q", evidence: "e", status, mandatory });
  test("counts days and required points that are not met, in at most 8 words", () => {
    expect(timeLeftFor("2026-12-18", [mark("ask"), mark("missing"), mark("met"), mark("ask", false)], today)).toEqual({ days: 8, note: "8 days left, 2 required points open" });
    expect(timeLeftFor("2026-12-11", [mark("ask")], today)).toEqual({ days: 1, note: "1 day left, 1 required point open" });
    expect(timeLeftFor("2027-01-09", [mark("met")], today)).toEqual({ days: 30, note: "30 days left" });
    expect(timeLeftFor("2026-12-18", Array.from({ length: 12 }, () => mark("ask")), today)!.note.split(" ").length).toBeLessThanOrEqual(8);
  });
  test("gives nothing without a deadline or after it", () => {
    expect(timeLeftFor("", [], today)).toBeNull();
    expect(timeLeftFor("2026-12-01", [], today)).toBeNull();
  });
});

describe("saved answers", () => {
  test("a partial answer is not kept, a complete one is", async () => {
    let runs = 0;
    const partial = () => once("test partial", async () => ({ partial: true, run: ++runs }));
    await partial();
    await new Promise((r) => setTimeout(r, 0));
    expect(await partial()).toEqual({ partial: true, run: 2 });
    let full = 0;
    const complete = () => once("test complete", async () => ({ partial: false, run: ++full }));
    await complete();
    await new Promise((r) => setTimeout(r, 0));
    expect(await complete()).toEqual({ partial: false, run: 1 });
  });
});

describe("checkableFirst", () => {
  test("results without requirements come after checkable ones, and the order inside each group stays", () => {
    const row = (id: string, marks: number) => ({ id, marks: Array(marks).fill(0) });
    expect(checkableFirst([row("a", 0), row("b", 2), row("c", 0), row("d", 1)]).map((r) => r.id)).toEqual(["b", "d", "a", "c"]);
    expect(checkableFirst([row("a", 0), row("c", 0)]).map((r) => r.id)).toEqual(["a", "c"]);
  });
});

describe("tenders by what the company sells", () => {
  const metal = { ...profile, services: ["Railings and fall protection", "Steel stairs", "Fences", "Stainless steel fabrication"], technologies: [], city: "Feldkirchen bei München",
    details: [{ topic: "Purpose", detail: "Investment/equipment: a new CNC laser cutting machine" }, { topic: "Project start", detail: "No" }, { topic: "Year founded", detail: "1990" }] };
  test("a metalworker who wants a laser cutter is shown metalwork, and Claude never reads about the laser", async () => {
    const seen: string[] = [];
    let offered: string[] = [];
    const ask: AskJson = async ({ system, user, schema }) => {
      seen.push(user);
      const list = /<tenders>\n([\s\S]*)\n<\/tenders>/.exec(system)?.[1];
      if (list) offered = list.split("\n").map((l) => l.split(" | ")[0]!);
      return schema.parse(list ? { ids: ["857503-2026", "858950-2026"] } : { fit: "strong", summary: "s", marks: [], tips: [] }) as never;
    };
    await matchProfile(asSeller(metal), undefined, 5, { ask, live: async () => null, today });
    expect(offered).toContain("857503-2026");
    expect(offered).toContain("858950-2026");
    expect(seen.length).toBe(3);
    expect(seen.join(" ")).not.toMatch(/laser|Purpose|Project start/);
    expect(seen.join(" ")).toContain("Year founded");
  });
});

describe("directFirst", () => {
  test("what nobody can apply to directly comes last, the rest keeps its order", () => {
    const row = (id: string, access?: GrantMatch["access"]) => ({ id, access });
    const list = [row("call", "needs a call"), row("allowance", "plannable"), row("ipcei", "partner only"), row("a", "chance"), row("old")];
    expect(directFirst(list).map((g) => g.id)).toEqual(["allowance", "a", "old", "call", "ipcei"]);
  });
});
