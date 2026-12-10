// Demo data for ?demo=1, so the three screens work without a backend or a model key.
// Shapes follow lib/matrix.ts (MatrixRow) and lib/types.ts (Profile). Texts are written for the demo, not copied from sources.
import type { Cell, MatrixRow } from "@/lib/matrix";
import type { Profile } from "@/lib/types";

export const sampleProfile: Profile = {
  companyName: "Lindner Präzisionstechnik GmbH",
  website: "https://example.com",
  summary: "Family-run metalworking company in Munich. CNC milling and turning for small series, prototypes for medical device makers, and a first in-house sensor housing product.",
  services: ["CNC milling", "CNC turning", "Prototype manufacturing", "Small-series production"],
  technologies: ["5-axis CNC", "CAD/CAM", "Coordinate measuring"],
  city: "München",
  country: "Germany",
  size: "small",
  references: [],
  certifications: ["ISO 9001"],
  languages: ["German", "English"],
  openQuestions: ["How many people work at the company?", "Does the company belong to a group?"],
};

const c = (status: Cell["status"], note: string): Cell => ({ status, note });
const credit = "Förderdatenbank des Bundes (foerderdatenbank.de), CC BY-ND 3.0 DE";

export const sampleRows: MatrixRow[] = [
  {
    kind: "grant", id: "fdb-digitalbonus", title: "Digitalbonus Bayern", org: "Bayerisches Staatsministerium für Digitales",
    level: "state", fundingTypes: ["grant"], deadline: "2027-12-31", url: "https://www.foerderdatenbank.de/", source: credit,
    original: "Gefördert werden kleine und mittlere Unternehmen der gewerblichen Wirtschaft mit Sitz oder Niederlassung in Bayern.\n\nGefördert werden Hard- und Software sowie Dienstleistungen zur Digitalisierung von Prozessen und Produkten. Mit dem Vorhaben darf vor der Bewilligung nicht begonnen worden sein.",
    score: 82, fit: "likely", headline: "Good possible fit",
    summary: "A small Munich manufacturer digitising its production fits the purpose and the region. The project must not start before approval.",
    warning: null,
    marks: [
      { requirement: "Seat in Bavaria", status: "met", quote: "mit Sitz oder Niederlassung in Bayern", evidence: "The site names Munich as the seat.", mandatory: true },
      { requirement: "Is an SME", status: "met", quote: "kleine und mittlere Unternehmen", evidence: "Small family business.", mandatory: true },
      { requirement: "Project not started before approval", status: "ask", quote: "Mit dem Vorhaben darf vor der Bewilligung nicht begonnen worden sein.", evidence: "", mandatory: true },
    ],
    expert: {
      applicant: c("met", "Commercial company"), purpose: c("met", "Digitalisation of processes"), size: c("met", "Is an SME"),
      region: c("met", "Seat in Bavaria"), timing: c("ask", "Project not started before approval — to confirm"), status: c("met", "Open until 2027-12-31"),
    },
    keyword: { topic: c("met", "Match score 82"), region: c("met", "Bayern"), size: c("met", "Kleines Unternehmen"), timing: c("met", "Until 2027-12-31"), type: c("info", "grant") },
  },
  {
    kind: "tender", id: "858213-2026", title: "Manufacture of precision parts for laboratory equipment", org: "Technische Universität München",
    level: null, fundingTypes: [], deadline: "2027-01-20", url: "https://ted.europa.eu/", source: "TED, Tenders Electronic Daily",
    original: "Fertigung von Präzisionsdrehteilen und Frästeilen nach Zeichnung für Laborgeräte in Kleinserien.\n\nNachweis eines Qualitätsmanagementsystems (z. B. ISO 9001).",
    score: 74, fit: "possible", headline: "Possible fit, some points open",
    summary: "The notice asks for exactly the small-series milling and turning the company offers. Turnover proof is not on the website.",
    warning: null,
    marks: [
      { requirement: "Quality management system", status: "met", quote: "Nachweis eines Qualitätsmanagementsystems (z. B. ISO 9001).", evidence: "ISO 9001 is listed on the site.", mandatory: true },
      { requirement: "Small-series production of precision parts", status: "met", quote: "Fertigung von Präzisionsdrehteilen und Frästeilen nach Zeichnung", evidence: "Services include CNC milling and turning.", mandatory: false },
    ],
    expert: {
      applicant: c("met", "Quality management system"), purpose: c("met", "Small-series production of precision parts"), size: c("ask", "Not checked yet"),
      region: c("ask", "Not checked yet"), timing: c("ask", "Not checked yet"), status: c("met", "Open until 2027-01-20"),
    },
    keyword: { topic: c("met", "Match score 74"), region: c("met", "Buyer in München"), size: c("ask", "Check the selection criteria"), timing: c("met", "Until 2027-01-20"), type: c("info", "tender") },
  },
  {
    kind: "grant", id: "fdb-bafa-beratung", title: "Förderung von Unternehmensberatungen für KMU", org: "Bundesamt für Wirtschaft und Ausfuhrkontrolle (BAFA)",
    level: "federal", fundingTypes: ["grant"], deadline: null, url: "https://www.foerderdatenbank.de/", source: credit,
    original: "Antragsberechtigt sind kleine und mittlere Unternehmen sowie Freiberufler mit Sitz und Geschäftsbetrieb in Deutschland.\n\nGefördert werden Beratungen zu wirtschaftlichen, finanziellen, personellen und organisatorischen Fragen der Unternehmensführung.",
    score: 61, fit: "possible", headline: "Possible fit, some points open",
    summary: "Consulting on organisation or succession would qualify. Whether the company counts as an SME with partner companies is still open.",
    warning: null,
    marks: [
      { requirement: "Seat in Germany", status: "met", quote: "mit Sitz und Geschäftsbetrieb in Deutschland", evidence: "Munich.", mandatory: true },
      { requirement: "SME status including linked companies", status: "ask", quote: "kleine und mittlere Unternehmen", evidence: "Group structure unknown.", mandatory: true },
    ],
    expert: {
      applicant: c("met", "Company or freelancer"), purpose: c("ask", "Consulting purpose — to confirm"), size: c("ask", "SME status including linked companies — to confirm"),
      region: c("met", "Seat in Germany"), timing: c("ask", "Not checked yet"), status: c("met", "Open, no fixed date"),
    },
    keyword: { topic: c("met", "Match score 61"), region: c("met", "Applies in all of federal"), size: c("ask", "No size stated"), timing: c("ask", "No fixed date, check the source"), type: c("info", "grant") },
  },
  {
    kind: "tender", id: "771045-2026", title: "IT security operations centre for a state ministry", org: "Landesamt für Digitalisierung",
    level: null, fundingTypes: [], deadline: "2027-02-03", url: "https://ted.europa.eu/", source: "TED, Tenders Electronic Daily",
    original: "Betrieb eines Security Operations Centers rund um die Uhr. Nachweis einer Zertifizierung nach ISO/IEC 27001.",
    score: 18, fit: "unlikely", headline: "Probably not a fit yet",
    summary: "The buyer wants a 24/7 security operations team and ISO 27001. Neither fits a metalworking company.",
    warning: null,
    marks: [
      { requirement: "ISO/IEC 27001 certificate", status: "missing", quote: "Nachweis einer Zertifizierung nach ISO/IEC 27001.", evidence: "Only ISO 9001 is listed.", mandatory: true },
    ],
    expert: {
      applicant: c("missing", "ISO/IEC 27001 certificate — Only ISO 9001 is listed."), purpose: c("missing", "Security operations is not what the company does"), size: c("ask", "Not checked yet"),
      region: c("ask", "Not checked yet"), timing: c("ask", "Not checked yet"), status: c("met", "Open until 2027-02-03"),
    },
    keyword: { topic: c("missing", "Match score 18"), region: c("info", "Buyer city not stated"), size: c("ask", "Check the selection criteria"), timing: c("met", "Until 2027-02-03"), type: c("info", "tender") },
  },
  {
    // The row with no marks: the expert view must show "not checked", never a pass.
    kind: "grant", id: "eu-eic-accelerator", title: "EIC Accelerator", org: "European Innovation Council",
    level: "eu", fundingTypes: ["grant", "equity"], deadline: "2027-03-04", url: "https://eic.ec.europa.eu/", source: "European Commission, Funding & Tenders Portal",
    original: "Support for startups and SMEs to develop and scale up game-changing innovations.",
    score: null, fit: "unknown", headline: "We can't tell yet",
    summary: "", warning: null, marks: [],
    expert: {
      applicant: c("ask", "Not checked yet"), purpose: c("ask", "Not checked yet"), size: c("ask", "Not checked yet"),
      region: c("ask", "Not checked yet"), timing: c("ask", "Not checked yet"), status: c("met", "Open until 2027-03-04"),
    },
    keyword: { topic: c("ask", "The text lists no conditions we can check"), region: c("met", "Applies in all of eu"), size: c("ask", "No size stated"), timing: c("met", "Until 2027-03-04"), type: c("info", "grant, equity") },
  },
  {
    kind: "grant", id: "fdb-zim", title: "Zentrales Innovationsprogramm Mittelstand (ZIM)", org: "Bundesministerium für Wirtschaft und Energie",
    level: "federal", fundingTypes: ["grant"], deadline: null, url: "https://www.foerderdatenbank.de/", source: credit,
    original: "Gefördert werden Forschungs- und Entwicklungsprojekte mittelständischer Unternehmen, die zu neuen Produkten, technischen Verfahren oder technischen Dienstleistungen führen.",
    score: 70, fit: "possible", headline: "Possible fit, some points open",
    summary: "The sensor housing could be an R&D project. Applications are paused, so this is one to prepare now.",
    warning: "Applications paused since 7 Jul 2026, expected to reopen early 2027. Prepare now.",
    marks: [
      { requirement: "R&D project with technical risk", status: "ask", quote: "Forschungs- und Entwicklungsprojekte mittelständischer Unternehmen", evidence: "A product is mentioned, R&D is not described.", mandatory: true },
    ],
    expert: {
      applicant: c("met", "Mittelständisches Unternehmen"), purpose: c("ask", "R&D project with technical risk — to confirm"), size: c("ask", "Not checked yet"),
      region: c("met", "Germany"), timing: c("ask", "Not checked yet"), status: c("ask", "Applications paused since 7 Jul 2026, expected to reopen early 2027. Prepare now."),
    },
    keyword: { topic: c("met", "Match score 70"), region: c("met", "Applies in all of federal"), size: c("ask", "No size stated"), timing: c("ask", "Applications paused since 7 Jul 2026, expected to reopen early 2027. Prepare now."), type: c("info", "grant") },
  },
];
