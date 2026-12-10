import { expect, test } from "bun:test";
import { factLines, siteFacts } from "./site-facts";

const site = `## https://muster.example/
Muster IT GmbH schützt seit 2012 Behörden. Über 40 Mitarbeiter. Wir sind nach ISO 27001 zertifiziert.

## https://muster.example/impressum
Impressum
Muster IT GmbH
Hauptstraße 1
45886 Gelsenkirchen
Telefon: 0209 1234567
Registergericht: Amtsgericht Gelsenkirchen
Registernummer: HRB 15389
Gefördert durch das BMBF im Projekt SecureX.`;

test("reads seat, state, register entry, legal form, age, headcount, certificates and funding", () => {
  const f = siteFacts(site, new Date("2026-12-10"));
  expect(f).toMatchObject({
    postcode: "45886", town: "Gelsenkirchen", state: "Nordrhein-Westfalen",
    registerCourt: "Gelsenkirchen", registerNumber: "HRB 15389", legalForm: "GmbH", foundedYear: 2012, employees: 40,
  });
  expect(f.certifications.map((c) => c.name)).toEqual(["ISO/IEC 27001"]);
  expect(f.funding).toEqual(["Gefördert durch das BMBF im Projekt SecureX."]);
  expect(factLines(f)[0]).toBe("Seat: 45886 Gelsenkirchen (Nordrhein-Westfalen)");
});

test("a register number is not a postcode, and the most specific legal form wins", () => {
  const f = siteFacts("Wilhelm Bauschlosserei GmbH & Co. KG, HRA 12345 Amtsgericht München, D-82205 Gilching, Meisterbetrieb seit 1946");
  expect(f.postcode).toBe("82205");
  expect(f.town).toBe("Gilching");
  expect(f.state).toBe("Bayern");
  expect(f.legalForm).toBe("GmbH & Co. KG");
  expect(f.foundedYear).toBe(1946);
});

test("finds nothing in a text without facts, and a future year is no founding year", () => {
  const f = siteFacts("We build great software. Since 2099 we dream.");
  expect(factLines(f)).toEqual([]);
});

test("an ISO number is not a postcode", () => {
  const only = siteFacts("We are certified to ISO 27001 Managementsystem and work to ISO 14001 Umweltstandards.");
  expect(only.postcode).toBeNull();
  const withSeat = siteFacts("Zertifiziert nach ISO 27001 Managementsystem. Sitz: 45886 Gelsenkirchen, HRB 15389");
  expect(withSeat.postcode).toBe("45886");
  expect(withSeat.town).toBe("Gelsenkirchen");
});

test("certificate context prefers the sentence that says someone is certified", () => {
  const f = siteFacts("Our hosting partner runs an ISO 27001 data centre. We advise clients on ISO 9001 audits. We are certified to ISO 9001 ourselves.");
  expect(f.certifications).toEqual([
    { name: "ISO 9001", context: "We are certified to ISO 9001 ourselves." },
    { name: "ISO/IEC 27001", context: "Our hosting partner runs an ISO 27001 data centre." },
  ]);
});

test("a founding sentence beats a later \"seit\"", () => {
  const f = siteFacts("Wir haben im Jahr 2007 das Unternehmen gegründet. Seit 2010 entwickeln wir BlueSpice.");
  expect(f.foundedYear).toBe(2007);
});

test("a headcount counts only when the site names one number of employees", () => {
  expect(siteFacts("Trusted by 50,000 people. We are a small team.").employees).toBeNull();
  expect(siteFacts("40 Mitarbeiter in Bonn. Unser Kunde hat 12.000 Mitarbeiter.").employees).toBeNull();
  expect(siteFacts("Wir sind 40 Mitarbeiter.").employees).toBe(40);
});

test("liability insurance is quoted from the Impressum only, up to the next topic", () => {
  const f = siteFacts(`${site}\nBerufshaftpflichtversicherung\nMuster Versicherung AG, Köln\nGeltungsbereich: weltweit.\nStreitschlichtung\nWir nehmen nicht teil.`);
  expect(f.insurance).toBe("Berufshaftpflichtversicherung Muster Versicherung AG, Köln Geltungsbereich: weltweit.");
  expect(siteFacts("## https://makler.example/\nWir verkaufen Berufshaftpflichtversicherungen an Ärzte.").insurance).toBeNull();
});
