/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import saved from "../data/examples.json";
import type { SavedExample } from "./examples";
import { partnerMessage } from "./outreach";
import type { Profile, RequirementMark, Tender } from "./types";

const profile: Profile = {
  companyName: "Müller IT GmbH", website: null, summary: "", services: ["Hosting (SaaS)", "Training", "Security advice", "Audits", "Penetration testing"], technologies: [], city: "Augsburg", country: "Germany", size: "small",
  references: [{ client: "Shop AG", description: "", publicSector: false }, { client: "Stadt Augsburg", description: "", publicSector: true }],
  certifications: ["ISO 27001"], languages: [], openQuestions: [],
};
const tender: Tender = {
  id: "1-2026", title: "Rahmenvertrag  Penetrationstests", titleEn: null, buyer: "Stadt Ulm", buyerCity: "Ulm", publishedAt: "2026-12-01", deadline: "2026-12-29", cpv: [], descriptions: [],
  selectionCriteria: [], awardCriteria: [], estimatedValueEur: null, url: "https://ted.europa.eu/en/notice/-/detail/1-2026",
};
const mark = (requirement: string, quote: string, status: RequirementMark["status"]): RequirementMark => ({ requirement, quote, status, evidence: "", mandatory: true });
const marks = [mark("A test in English", "in englischer Sprache erbracht", "missing"), mark("Ten days of work", "Umfang von 10 Personentagen", "ask"), mark("Insurance", "mind. 500.000 Euro", "missing")];
const partner = {
  name: "Beispiel Security GmbH",
  mayHelpWith: [{ requirement: "Ten days of work", why: "Newest contract for Stadtwerke Köln." }, { requirement: "A test in English", why: "Test for the Förderbank; English still to be asked." }],
  proof: [
    { title: "Sicherheitstest", buyer: "Stadtwerke Köln", publishedAt: "2026-02-19", url: "https://ted.europa.eu/en/notice/-/detail/2-2026" },
    { title: "Penetrationstests", buyer: "Förderbank", publishedAt: "2025-03-13", url: "https://ted.europa.eu/en/notice/-/detail/3-2025" },
  ],
};
const draft = (over: Partial<Parameters<typeof partnerMessage>[0]> = {}) => partnerMessage({ profile, match: { tender, marks }, partner, ...over });

describe("partnerMessage", () => {
  test("has the tender, what we bring, the missing point and the placeholders, in both languages", () => {
    const { german, english } = draft()!;
    for (const text of [german, english])
      for (const part of ["Rahmenvertrag Penetrationstests", "Stadt Ulm", tender.url, partner.name, "Müller IT GmbH", "Augsburg", ": Stadt Augsburg, Shop AG", "ISO 27001"]) expect(text).toContain(part);
    expect(german).toContain("Angebotsfrist: 29. Dezember 2026");
    expect(german).toContain("„… in englischer Sprache erbracht“");
    expect(german).toContain("[Ihre Telefonnummer]");
    expect(english).toContain("We cannot show this alone:\nA test in English");
    expect(english).toContain("[your name]");
  });

  test("names the past contract that fits the missing point, not just the newest one", () => {
    expect(draft()!.german).toContain("„Penetrationstests“, 2025\nhttps://ted.europa.eu/en/notice/-/detail/3-2025");
    expect(draft()!.german).not.toContain("Stadtwerke Köln");
  });

  test("puts the services closest to the tender first", () => {
    expect(draft()!.german).toContain("- Leistungen: Penetration testing, Hosting\n");
  });

  test("speaks only of points that are missing and that this partner may help with", () => {
    expect(draft()!.german).not.toContain("10 Personentagen");
    expect(draft()!.german).not.toContain("500.000");
    expect(draft({ match: { tender, marks: marks.slice(1) } })).toBeNull();
  });

  test("stays under 110 German words for every saved partner, whatever is missing", () => {
    const lengths = (saved as unknown as SavedExample[]).flatMap((x) => (x.matches ?? []).flatMap((m) => (x.partners[m.tender.id]?.partners ?? []).map((p) => {
      const match = { tender: m.tender, marks: m.marks.map((k) => ({ ...k, status: "missing" as const })) };
      return partnerMessage({ profile: x.profile!, match, partner: p })!.german.split(/\s+/).filter((word) => /[\p{L}\d]/u.test(word)).length;
    })));
    expect(lengths.length).toBeGreaterThan(5);
    expect(Math.max(...lengths)).toBeLessThan(110);
  });

  test("claims nothing the profile does not show", () => {
    const { german, english } = draft({ profile: { ...profile, city: null, services: [], references: [], certifications: [] } })!;
    expect(german).toContain("Müller IT GmbH sucht Partner");
    expect(german).toContain("- Leistungen: [Ihre Leistungen]");
    expect(german).not.toMatch(/Referenzen:|Zertifikat:|null|undefined/);
    expect(english).not.toMatch(/References:|Certificate:|null|undefined/);
  });
});
