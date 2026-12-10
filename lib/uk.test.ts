/// <reference types="bun" />
import { expect, test } from "bun:test";
import { isDigital, oncePerContract, parseUkAward, parseUkTender, scrub } from "./uk";

const release = (tender: object = {}, extra: object = {}) => ({
  ocid: "ocds-1", id: "000123-2026", date: "2026-12-01T10:00:00Z", buyer: { id: "B", name: "Test Council" },
  parties: [{ id: "B", roles: ["buyer"], address: { locality: "Leeds" }, contactPoint: { name: "Jane Doe", email: "jane.doe@test.gov.uk", telephone: "+44 1234567890" } }],
  tender: {
    title: "Website redesign", description: "Ask Jane Doe (jane.doe@test.gov.uk, 01234 567 890) for details.", status: "active",
    classification: { scheme: "CPV", id: "72413000", description: "World wide web (www) site design services" },
    tenderPeriod: { endDate: "2027-01-15T12:00:00Z" }, value: { amount: 50000, currency: "GBP" },
    lots: [{ id: "1", description: "Build and host", contractPeriod: { durationInDays: 730 } }], ...tender,
  }, ...extra,
});

test("an open notice becomes a tender, without contact data and without a value in euros", () => {
  const t = parseUkTender(release(), "fts", "2026-12-10")!;
  expect(t).toMatchObject({ id: "uk-fts-000123-2026", deadline: "2027-01-15", buyer: "Test Council", buyerCity: "Leeds", cpv: ["72413000"], durationMonths: 24, estimatedValueEur: null });
  expect(t.titleEn).toBe("United Kingdom – World wide web (www) site design services – Website redesign");
  expect(t.url).toBe("https://www.find-tender.service.gov.uk/Notice/000123-2026");
  expect(JSON.stringify(t)).not.toMatch(/Jane|Doe|@|567/);
});

test("closed, cancelled and undated notices are left out", () => {
  expect(parseUkTender(release(), "fts", "2027-01-16")).toBeNull();
  expect(parseUkTender(release({ status: "cancelled" }), "fts", "2026-12-10")).toBeNull();
  expect(parseUkTender(release({ tenderPeriod: {} }), "fts", "2026-12-10")).toBeNull();
});

test("Contracts Finder ids lose their running number", () => {
  const t = parseUkTender({ ...release(), id: "a78b22df-dfee-4035-94f7-a62caa5ae714-924189" }, "cf", "2026-12-10")!;
  expect(t.url).toBe("https://www.contractsfinder.service.gov.uk/Notice/a78b22df-dfee-4035-94f7-a62caa5ae714");
});

test("scrub removes contact data and keeps dates, references and organisations", () => {
  for (const text of ["Tel: 020 7946 0958", "call +44 (0)20 7946 0958", "a.b@c.org.uk", "Contact: John Smith", "for the attention of John Smith", "Mrs J Smith", "+353 1 234 5678"])
    expect(scrub(text)).toContain("removed]");
  for (const text of ["0900 2026-12-10 Ipswich", "Ref 2026/0012345", "£1,000,000 to 2,000,000", "Contact: Procurement Team", "Contact Centre Services", "72413000", "Mr Clutch Limited"])
    expect(scrub(text)).toBe(text);
  expect(scrub("<p>Fish &amp; chips</p><p>Daily</p>")).toBe("Fish & chips\nDaily");
});

test("awards keep companies and leave out people trading under their own name", () => {
  const a = parseUkAward(release({}, {
    awards: [{ status: "active", suppliers: [{ id: "S1", name: "Acme Web Ltd" }, { id: "S2", name: "John Smith" }] }],
    bids: { statistics: [{ measure: "bids", value: 4 }, { measure: "smeBids", value: 2 }] },
  }), "fts")!;
  expect(a.winners.map((w) => w.name)).toEqual(["Acme Web Ltd"]);
  expect(a.bidCounts).toEqual([4]);
  expect(parseUkAward(release(), "fts")).toBeNull();
});

test("a contract on both sites is kept once, and digital contracts are recognised", () => {
  const x = { title: "Web Hosting", buyer: "Test Council" };
  expect(oncePerContract([{ id: "1", ...x }, { id: "2", title: "Web hosting ", buyer: "TEST COUNCIL" }, { id: "3", ...x, buyer: "Other" }]).map((i) => i.id)).toEqual(["1", "3"]);
  expect(isDigital(["72413000"])).toBe(true);
  expect(isDigital(["45000000"])).toBe(false);
});
