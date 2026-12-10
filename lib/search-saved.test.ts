/// <reference types="bun" />
// What a company types, and the saved tender that must then be among the first five. No network, no Claude.
// A case is skipped once its tender has left the saved data, so a new download cannot break this file.
import { expect, test } from "bun:test";
import euData from "../data/tenders-eu.json";
import nationalData from "../data/tenders-national.json";
import tenderData from "../data/tenders.json";
import { searchSaved } from "./ted";
import type { Tender } from "./types";

const today = "2026-12-10"; // the day the cases were written
const saved = [...(tenderData as Tender[]), ...(nationalData as Tender[]), ...(euData as Tender[])];
const known = new Set(saved.filter((t) => t.deadline > today).map((t) => t.id));
const firstFive = (purpose: string) => searchSaved(purpose, saved, { limit: 5, today }).map((h) => h.tender.id);

const CASES: [purpose: string, tenderId: string][] = [
  ["penetration testing", "826634-2026"],
  ["Penetrationstests und IT-Sicherheitsberatung", "826634-2026"],
  ["cyber security", "837719-2026"],
  ["Wir entwickeln Software für Kommunen", "oev-26097652"],
  ["We build software for municipalities", "oev-26097652"],
  ["custom software development for public authorities", "784542-2026"],
  ["Softwareentwicklung", "803639-2026"],
  ["Softwareentwicklung und IT-Beratung für Behörden", "803639-2026"],
  ["IT consulting", "829027-2026"],
  ["IT-Beratung", "841802-2026"],
  ["SAP Beratung", "805298-2026"],
  ["IT-Support und Helpdesk für Schulen", "854914-2026"],
  ["managed Kubernetes hosting", "796142-2026"],
  ["Cloud migration", "858285-2026"],
  ["Microsoft 365 Lizenzen", "813673-2026"],
  ["Citrix Lizenzen", "784655-2026"],
  ["Confluence Lizenzen", "oev-26115146"],
  ["website relaunch with TYPO3", "oev-26104648"],
  ["web development agency", "857740-2026"],
  ["Datenschutzbeauftragter", "810370-2026"],
  ["AI chatbot for citizens", "836104-2026"],
  ["KI-gestützte Dokumentenverarbeitung", "857653-2026"],
  ["network equipment and WLAN", "844619-2026"],
  ["Server und Storage Hardware", "854518-2026"],
  ["Telefonanlage", "840778-2026"],
  ["E-Akte Einführung", "819511-2026"],
  ["data analytics dashboards", "849914-2026"],
  ["noise mapping software", "821297-2026"],
  ["Schulungen für Mitarbeiter", "809141-2026"],
  ["Gebäudereinigung", "857866-2026"],
  ["Elektroinstallation in Schulen", "857383-2026"],
  ["translation services", "eu-tender-4877a794-e713-4398-bf16-0a959b50e888-cn"],
];

test.each(CASES)("'%s' shows tender %s among the first five", (purpose, id) => {
  if (!known.has(id)) return; // no longer in the saved data
  expect(firstFive(purpose)).toContain(id);
});

test("training for staff does not show the cars rented for an EU training mission", () => {
  const cars = saved.find((t) => /armou?red cars/i.test(t.title));
  if (cars) expect(firstFive("Schulungen für Mitarbeiter")).not.toContain(cars.id);
});

test("subjects we have no tenders for still show nothing", () => {
  expect(firstFive("drone inspection of bridges")).toEqual([]);
});
