import { expect, test } from "bun:test";
import { assertNoContacts, isFirm, parseCanadaAward, parseCanadaTender, parseUsAward, parseUsGrant, parseUsTender, personNames, readCsv, scrub, spread } from "./north-america";

const TODAY = "2026-12-13";
const long = "The buyer needs a company to clean its offices every working day, including floors, windows and meeting rooms, for a base period of one year with four option years. ".repeat(2);

const usRow = {
  NoticeId: "abc123", Title: "S--JANITORIAL SERVICES FOR THE HASTINGS OFFICE", Type: "Solicitation", Active: "Yes", ClassificationCode: "S201", ResponseDeadLine: "2026-12-20T10:00:00-06:00", PostedDate: "2026-12-08 12:33:31",
  "Department/Ind.Agency": "COMMERCE, DEPARTMENT OF", "Sub-Tier": "NATIONAL WEATHER SERVICE", Office: "AMD", City: "SEATTLE", SetASide: "Small Business Set Aside - Total", PopCity: "Hastings", PopState: "NE", PopCountry: "USA",
  PrimaryContactFullname: "Doe, Jane", Link: "https://sam.gov/workspace/contract/opp/abc123/view", Description: `${long} Questions go to Jane B. Doe, jane.doe@noaa.gov, 613-555-0123.`,
};

test("readCsv handles quotes, commas and line breaks, also when the file comes in pieces", async () => {
  const csv = '﻿a,b\r\n"x, ""y""","two\nlines"\r\n1,2';
  const rows = await Array.fromAsync(readCsv(csv.match(/[\s\S]{1,3}/g)!));
  expect(rows).toEqual([{ a: 'x, "y"', b: "two\nlines" }, { a: "1", b: "2" }]);
});

test("scrub removes contact data and keeps dates, part numbers and offices", () => {
  const out = scrub("<p>Point of Contact: John Smith at john.smith@navy.mil or (757) 555-0199 ext. 4.</p><p>NSN 4720-01-602-9899, due 2026-12-20. Contact the Contracting Officer. R&eacute;gion</p>");
  expect(out).not.toMatch(/Smith|navy\.mil|0199/);
  expect(out).toContain("NSN 4720-01-602-9899, due 2026-12-20. Contact the Contracting Officer. Région");
  expect(scrub("Write to William (Ted) Schaeffer or Kirk A. Middleton.", personNames(["William (Ted) Schaeffer", "Kirk Middleton"]))).toBe("Write to [name removed] or [name removed].");
});

test("parseUsTender reads a notice without contact data or dollar amounts", () => {
  const t = parseUsTender(usRow, TODAY)!;
  expect(t).toMatchObject({
    id: "us-abc123", title: "Janitorial Services for the Hastings Office", titleEn: "United States – Cleaning services (custodial and janitorial) – Janitorial Services for the Hastings Office",
    buyer: "Department of Commerce, National Weather Service", buyerCity: "Seattle", deadline: "2026-12-20", publishedAt: "2026-12-08", cpv: ["90910000"], estimatedValueEur: null, selectionCriteria: ["Set-aside: Small Business Set Aside - Total"],
  });
  expect(JSON.stringify(t)).not.toMatch(/Doe|noaa\.gov|0123/);
  assertNoContacts([t]);
});

test("parseUsTender leaves out notices nobody can bid on", () => {
  for (const change of [{ ResponseDeadLine: "2026-12-12T10:00:00" }, { Type: "Award Notice" }, { Title: "CANCELLED cleaning" }, { Description: "Too short" }, { Description: `${long} Proposed procurement for NSN 530500` }]) expect(parseUsTender({ ...usRow, ...change }, TODAY)).toBeNull();
});

test("awards name firms only, never private persons", () => {
  const raw = { "Recipient Name": "LANDMAXX CORP", Description: "WEST HAVEN GROUNDS AND SNOW", "Awarding Sub Agency": "General Services Administration", "Base Obligation Date": "2026-12-04", PSC: { code: "S208" }, "Recipient Location": { city_name: "NEW HAVEN" }, generated_internal_id: "CONT_AWD_1" };
  expect(parseUsAward(raw)).toMatchObject({ id: "us-CONT_AWD_1", winners: [{ name: "LANDMAXX CORP", size: "unknown", city: "New Haven" }], cpv: ["77300000"] });
  expect(parseUsAward({ ...raw, "Recipient Name": "SMITH, JOHN" })).toBeNull();
  expect(isFirm("MISCELLANEOUS FOREIGN AWARDEES")).toBe(false);
});

test("grants need an official applicant type for companies", () => {
  const grant = (id: string, eligibility = "") => ({ id: 7, opportunityTitle: "Clean energy pilots", synopsis: { synopsisDesc: long, applicantEligibilityDesc: eligibility, responseDateStr: "2027-02-01-00-00-00", applicantTypes: [{ id, description: "Small businesses" }], fundingInstruments: [{ id: "G" }], agencyName: "Department of Energy" } });
  expect(parseUsGrant(grant("23"), TODAY)).toMatchObject({ id: "us-gg-7", level: "national", deadline: "2027-02-01", fundingTypes: ["grant"] });
  expect(parseUsGrant(grant("06"), TODAY)).toBeNull();
  expect(parseUsGrant(grant("99", "Eligibility is limited to institutions of higher education."), TODAY)).toBeNull();
});

test("Canadian notices: bilingual columns, category names and the notice page", () => {
  const row = {
    "title-titre-eng": "Media monitoring", "referenceNumber-numeroReference": "cb-1-2", "tenderClosingDate-appelOffresDateCloture": "2027-01-08T14:00:00", "tenderStatus-appelOffresStatut-eng": "Open", "procurementCategory-categorieApprovisionnement": "*SRV",
    "unspscDescription-eng": "*Media monitoring service", "noticeType-avisType-eng": "Request for Proposal", "contactInfoName-informationsContactNom": "Jane Doe", "tenderDescription-descriptionAppelOffres-eng": `${long} Contracting Authority: Jane Doe`, "contractingEntityName-nomEntitContractante-eng": "Health Canada",
  };
  expect(parseCanadaTender(row, TODAY)).toMatchObject({ id: "ca-cb-1-2", titleEn: "Canada – Media monitoring service – Media monitoring", buyer: "Health Canada", url: "https://canadabuys.canada.ca/en/tender-opportunities/tender-notice/cb-1-2", cpv: [] });
  expect(JSON.stringify(parseCanadaTender(row, TODAY))).not.toContain("Doe");
  expect(parseCanadaTender({ ...row, "noticeType-avisType-eng": "Request for Information" }, TODAY)).toBeNull();
  expect(parseCanadaAward({ ...row, "supplierLegalName-nomLegalFournisseur-eng": "Esri Canada Limited", "awardStatus-attributionStatut-eng": "Active" })?.winners[0]?.name).toBe("Esri Canada Limited");
});

test("spread takes from every sector in turn", () => {
  expect(spread(["a1", "a2", "a3", "b1"], (x) => x[0]!, 3)).toEqual(["a1", "b1", "a2"]);
});
