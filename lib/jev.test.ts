import { describe, expect, test } from "bun:test";
import { buildRequest, criteriaFor, marksFrom, yesProbabilities } from "./jev";
import type { Grant, Profile } from "./types";

const grant: Grant = {
  id: "fdb-test", title: "Test programme", funder: "Ministry", level: "federal", regions: [], fundingTypes: ["grant"],
  summary: "", description: "Funds digitalisation projects of small companies.", requirements: "Small companies may apply.",
  deadline: null, deadlineNote: "", keywords: [], applyBeforeStart: true, url: "https://example.org", source: "test",
};
const profile: Profile = {
  companyName: "Example Kältetechnik GmbH", website: null, summary: "Builds cooling systems.", services: ["cooling"],
  technologies: [], city: "Augsburg", country: "Germany", size: "small", references: [], certifications: [], languages: [],
  openQuestions: [],
};

describe("jev spike", () => {
  test("asks about the start for grants, except the Forschungszulage", () => {
    const started = criteriaFor({ ...grant, applyBeforeStart: false }).find((c) => c.id === "started");
    expect(started?.mandatory).toBe(true);
    expect(criteriaFor({ ...grant, title: "Forschungszulagengesetz – FZulG" }).map((c) => c.id)).not.toContain("started");
  });

  test("puts programme text, profile and answers into the state", () => {
    const req = buildRequest(grant, profile, { purpose: "new ERP system", durationMonths: null },
      { alreadyStarted: null, employees: 12, turnoverEur: null, partOfGroup: false, deMinimisLast3YearsEur: null });
    expect(req.state).toMatchObject({ purpose: "new ERP system", answers: { employees: 12, alreadyStarted: "unknown" } });
    expect(Object.values(req.questions).every((q) => q.type === "noul")).toBe(true);
  });

  test("maps probabilities to met / missing / ask, and inverts questions where yes is bad", () => {
    const criteria = criteriaFor(grant);
    const yes = yesProbabilities({ answers: { applicant: { noul: 0.95 }, purpose: { noul: 0.5 }, sme: { noul: 0.1 }, started: { noul: 0.9 } } });
    const byReq = Object.fromEntries(marksFrom(criteria, yes).map((m, i) => [criteria[i].id, m.status]));
    expect(byReq).toEqual({ applicant: "met", purpose: "ask", sme: "missing", started: "missing" });
  });

  test("an unreadable answer becomes ask", () => {
    const criteria = criteriaFor(grant);
    expect(marksFrom(criteria, yesProbabilities({ answers: { applicant: { noul: "yes" } } })).every((m) => m.status === "ask")).toBe(true);
  });
});
