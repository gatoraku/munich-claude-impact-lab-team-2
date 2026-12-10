# 02 – Data model: funding programmes + eligibility matching (SQLite)

_Research note, 10 Dec 2026. Every figure below comes from a source linked in this file, checked today. Anything not confirmed against a primary source is marked **[unverified]**. The sample company is made up._

## TL;DR

1. **One `programme` table holds the hard limits as plain columns** (max employees, turnover/balance, company age, end date, status, max amount). Small side tables hold lists: rates by company size, regions, NACE include/exclude, legal forms, project types, cut-off dates and combinability. That makes 10 tables, and 3 of them belong to the company profile.
2. **Matching is done in SQL in two layers.** Hard exclusions (location, size, age, legal form, sector, de-minimis ceiling used up, no upcoming deadline) produce a readable "why excluded" string. A soft score from 0 to 100 adds up project-type fit, open/paused status, funding rate and deadline timing.
3. **Fuzzy rules stay as text** in `programme_rule_text` (for example "must be subject to trade tax", "TRL ≥ 6"). Claude checks them against the profile and explains them. They never exclude a programme on their own.
4. **5 real programmes are encoded and tested in SQLite:** Forschungszulage (tax credit), ZIM Einzelprojekt (grant, **applications paused since 7 Jul 2026**), Digitalbonus Bayern (de-minimis grant), KfW ERP-Gründerkredit StartGeld 067 (loan), and EIC Accelerator (grant + equity, next cut-off **20 Jan 2027**).
5. **Size uses the EU SME rule:** headcount AND (turnover OR balance sheet). Partner and linked companies are reduced to an `is_independent` flag, so Claude asks about them and the SQL does not.

---

## 1. Which eligibility criteria real programmes use (and how we model them)

| Criterion | Real-world rule (source) | Modelled as |
|---|---|---|
| **Company size (EU SME definition)** | Micro <10 staff and ≤ €2m turnover or ≤ €2m balance sheet. Small <50 and ≤ €10m / ≤ €10m. Medium <250 and ≤ €50m turnover / ≤ €43m balance sheet. "Headcount is a required criterion. A firm meets the test with either turnover or balance sheet total." Group figures may need to be included ([EC SME definition](https://single-market-economy.ec.europa.eu/smes/sme-fundamentals/sme-definition_en)). | `programme.max_employees` (strictly fewer than), `max_turnover_eur` and `max_balance_eur` (pass if *either* is within the limit). The company's size class is computed as `size_rank` 1–4. `company.is_independent` marks when group figures are needed. |
| **Age of company** | StartGeld: at most 5 years on the market ([KfW 067](https://www.kfw.de/inlandsfoerderung/Unternehmen/Gr%C3%BCnden-Nachfolgen/F%C3%B6rderprodukte/ERP-Gr%C3%BCnderkredit-StartGeld-(067)/)). ZIM gives a higher rate to "young small companies" ([IHK Halle](https://www.ihk.de/halle/ihr-unternehmen-unsere-serviceangebote/finanzierung-und-foerderung/foerderprogramm-des-monats/foerderprogramm-des-monats-juni-2025-6560134)); the exact definition is **[unverified]**. | `max_company_age_years`, checked against `company.founded_on`. Rate uplifts that depend on age go into `programme_rate.condition` (text). |
| **Legal form / type of entity** | Digitalbonus excludes freelancers (freie Berufe), non-profits, state-owned companies, companies exempt from trade tax and companies in insolvency ([digitalbonus.bayern](https://www.digitalbonus.bayern/foerderprogramm/)). Forschungszulage applies regardless of legal form ([BSFZ](https://www.bescheinigung-forschungszulage.de/)). | `programme_legal_form` (include/exclude, fixed vocabulary). Tax-status rules go into `programme_rule_text`. |
| **Location** | Digitalbonus: business location in Bavaria. ZIM: project carried out in Germany. StartGeld: company and investment site in Germany. EIC: established in an EU Member State or Associated Country. | `programme_region` with codes `EU` / `DE` / `DE-BY` (ISO 3166-2), matched against `company.country`, `company.state` and `in_eu_or_associated`. |
| **Sector (NACE Rev. 2)** | Digitalbonus excludes agriculture/aquaculture/fishing, hospitals/clinics, medical practices and care homes. The programme describes these sectors in words. The NACE codes in our seed data are **our own mapping**. | `programme_nace(nace_prefix, mode)`, matched with `company_nace.nace_code LIKE prefix || '%'`. |
| **Project type** | R&D (Forschungszulage, ZIM, EIC), digitalisation / IT security (Digitalbonus 2.1 / 2.2), founding / investment / working capital (StartGeld). | `programme_project_type` and `company_project_type` with a fixed vocabulary: `rnd, digitalisation, it_security, hiring, export, sustainability, founding, investment, working_capital, scaleup`. This is the main **soft** signal. |
| **Funding type** | Grant, loan, tax credit, equity, or blended (EIC = grant + equity). | `programme.funding_type` enum. |
| **Funding rate** | Depends on size: Forschungszulage 35% for SMEs and 25% for large companies ([DIHK](https://www.dihk.de/de/serviceportal/fuer-gewerbetreibende-unternehmer/recht-regeln-und-sicherheit/mehr-foerderung-fuer-innovationen--141676)). ZIM 45 / 40 / 35 / 25% (IHK Halle). | `programme_rate(max_size_rank, condition, rate_pct, max_amount_eur)`. The best row the company qualifies for wins. Rows with a `condition` are only *mentioned* to the user and are not applied automatically. |
| **Max amount / min project size** | Digitalbonus Standard €7,500 / Plus €30,000, and measures under €4,000 are not funded. StartGeld up to €200,000. EIC grant up to €2.5m. | `programme.max_amount_eur`, `min_project_cost_eur`, plus a per-variant amount in `programme_rate`. |
| **De-minimis** | Ceiling of €300,000 per single undertaking over any rolling 3-year period, per Member State. Reg. (EU) 2023/2831 applies until 31 Dec 2030 ([EUR-Lex](https://eur-lex.europa.eu/eli/reg/2023/2831/oj/deu)). Digitalbonus is granted as de-minimis aid. | `programme.aid_basis = 'de_minimis'` and `company.de_minimis_3y_eur`. Hard exclusion when the ceiling is used up. Remaining headroom is shown to the user. |
| **Combinability** | StartGeld: "not combinable with other KfW or ERP programmes" for the same project, generally combinable with other loans or grants. Digitalbonus: Standard and Plus not combinable for the same measure. | `programme_combination(programme_id, other_programme_id NULL = whole class, rule, note)`. Displayed only, not scored. |
| **Deadlines** | Rolling: Digitalbonus (programme runs until 31 Dec 2027), StartGeld, Forschungszulage. Cut-offs: EIC 2027 batches on 20 Jan, 17 Mar, 1 Sep and 4 Nov 2027 at 17:00 Brussels time ([EIC](https://eic.ec.europa.eu/eic-funding-opportunities/eic-accelerator_en)). Paused: ZIM since 7 Jul 2026, with reopening "aimed for early 2027" ([IHK Regensburg](https://www.ihk.de/regensburg/fachthemen/innovation/aktuelles-innovation/antragsstopp-fuer-zentrales-innovationsprogramm-mittelstand-7110608)). | `deadline_type` (rolling / cutoff / fixed), `status` (open / paused / closed), `programme_end`, `programme_deadline`. |
| **"Don't start before applying"** | Digitalbonus excludes measures that have already started. StartGeld must be applied for before the project starts. Forschungszulage can be claimed for ongoing and completed projects. | `must_apply_before_start` flag, shown as a warning in the UI. |

## 2. Tables (overview)

```
programme ─┬─< programme_rate          (rate / amount by size + variant)
           ├─< programme_region        (EU / DE / DE-BY)
           ├─< programme_nace          (include / exclude NACE prefixes)
           ├─< programme_legal_form    (include / exclude)
           ├─< programme_project_type  (soft fit)
           ├─< programme_deadline      (cut-off dates)
           ├─< programme_combination   (allowed / forbidden / conditional)
           └─< programme_rule_text     (fuzzy rules -> Claude explains)

company ───┬─< company_nace
           └─< company_project_type
```

Design choices for a one-hour build:
- **Columns, not a generic rule engine.** The common hard limits live directly on `programme`, so one readable query handles them. The policy-engine version (`criterion, operator, value` rows) is what to build next, not today.
- **`source_url` + `verified_on` are mandatory.** We show them in the UI next to each match. This is our protection against out-of-date data.
- **`status = 'paused'` lowers the score but does not exclude.** A paused programme like ZIM is still worth showing: "prepare now, applications are expected to reopen in early 2027".

## 3. Schema (ready to run)

Tested with `sqlite3` 3.x: `sqlite3 grants.db < schema.sql && sqlite3 grants.db < seed.sql`.

```sql
PRAGMA foreign_keys = ON;

-- 1. Programmes: one row per fundable programme (or programme line)
CREATE TABLE programme (
  id                    INTEGER PRIMARY KEY,
  slug                  TEXT UNIQUE NOT NULL,
  name                  TEXT NOT NULL,
  provider              TEXT NOT NULL,            -- funding body / Projektträger
  level                 TEXT NOT NULL CHECK (level IN ('EU','DE','STATE')),
  funding_type          TEXT NOT NULL CHECK (funding_type IN ('grant','loan','tax_credit','equity','blended')),
  aid_basis             TEXT CHECK (aid_basis IN ('de_minimis','gber','tax_law','eu_direct','other','unknown')),
  status                TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','paused','closed')),
  deadline_type         TEXT NOT NULL CHECK (deadline_type IN ('rolling','cutoff','fixed')),
  programme_end         TEXT,                     -- ISO date, NULL = open-ended
  -- hard eligibility, NULL = no limit
  max_employees         INTEGER,                  -- strictly fewer than (EU SME logic)
  max_turnover_eur      INTEGER,                  -- turnover <= X  OR
  max_balance_eur       INTEGER,                  -- balance sheet <= X  (either one suffices)
  max_company_age_years REAL,
  -- money
  max_amount_eur        INTEGER,                  -- max aid per application (default variant)
  min_project_cost_eur  INTEGER,
  must_apply_before_start INTEGER NOT NULL DEFAULT 1,  -- 1 = no funding for projects already begun
  summary               TEXT,
  apply_url             TEXT,
  source_url            TEXT NOT NULL,
  verified_on           TEXT NOT NULL,            -- date the row was checked against source_url
  notes                 TEXT                      -- caveats, unverified points
);

-- 2. Funding rate / amount by company size (and optional variant or extra condition)
--    size rank: 1 micro, 2 small, 3 medium, 4 large. A row applies to companies with rank <= max_size_rank.
CREATE TABLE programme_rate (
  id             INTEGER PRIMARY KEY,
  programme_id   INTEGER NOT NULL REFERENCES programme(id),
  variant        TEXT NOT NULL DEFAULT 'default',
  max_size_rank  INTEGER NOT NULL DEFAULT 4,
  condition      TEXT,                            -- free text, e.g. 'structurally weak region'; NULL = unconditional
  rate_pct       REAL,                            -- NULL for loans/equity
  max_amount_eur INTEGER
);

-- 3. Where the company (or project) must be located. Codes: 'EU' (EU + associated countries), 'DE', 'DE-BY', ...
CREATE TABLE programme_region (
  programme_id INTEGER NOT NULL REFERENCES programme(id),
  region_code  TEXT NOT NULL,
  PRIMARY KEY (programme_id, region_code)
);

-- 4. Sector rules on NACE Rev.2 code prefixes ('62' = division, '86.2' = group)
CREATE TABLE programme_nace (
  programme_id INTEGER NOT NULL REFERENCES programme(id),
  nace_prefix  TEXT NOT NULL,
  mode         TEXT NOT NULL CHECK (mode IN ('include','exclude')),
  note         TEXT,
  PRIMARY KEY (programme_id, nace_prefix, mode)
);

-- 5. Legal-form rules (vocabulary: gmbh, ug, ag, gbr, ohg, kg, einzelunternehmen, freiberufler, natural_person, verein, ggmbh, public)
CREATE TABLE programme_legal_form (
  programme_id INTEGER NOT NULL REFERENCES programme(id),
  legal_form   TEXT NOT NULL,
  mode         TEXT NOT NULL CHECK (mode IN ('include','exclude')),
  PRIMARY KEY (programme_id, legal_form, mode)
);

-- 6. What kind of project is funded (soft fit). Vocabulary:
--    rnd, digitalisation, it_security, hiring, export, sustainability, founding, investment, working_capital, scaleup
CREATE TABLE programme_project_type (
  programme_id INTEGER NOT NULL REFERENCES programme(id),
  project_type TEXT NOT NULL,
  PRIMARY KEY (programme_id, project_type)
);

-- 7. Concrete call / cut-off dates (only for deadline_type cutoff/fixed)
CREATE TABLE programme_deadline (
  programme_id  INTEGER NOT NULL REFERENCES programme(id),
  deadline_date TEXT NOT NULL,                    -- ISO date
  label         TEXT,
  PRIMARY KEY (programme_id, deadline_date)
);

-- 8. Combinability. other_programme_id NULL = rule applies to a whole class (described in note)
CREATE TABLE programme_combination (
  id                 INTEGER PRIMARY KEY,
  programme_id       INTEGER NOT NULL REFERENCES programme(id),
  other_programme_id INTEGER REFERENCES programme(id),
  rule               TEXT NOT NULL CHECK (rule IN ('allowed','forbidden','conditional')),
  note               TEXT NOT NULL
);

-- 9. Rules too fuzzy for SQL: Claude checks these against the profile and explains (never auto-excludes)
CREATE TABLE programme_rule_text (
  id           INTEGER PRIMARY KEY,
  programme_id INTEGER NOT NULL REFERENCES programme(id),
  kind         TEXT NOT NULL CHECK (kind IN ('hard','soft')),
  rule         TEXT NOT NULL
);

-- 10. Company profile ("grant CV") produced by Claude from the website, confirmed by the user
CREATE TABLE company (
  id                    INTEGER PRIMARY KEY,
  name                  TEXT NOT NULL,
  website               TEXT,
  country               TEXT NOT NULL,            -- ISO 3166-1, e.g. 'DE'
  state                 TEXT,                     -- ISO 3166-2, e.g. 'DE-BY'
  in_eu_or_associated   INTEGER NOT NULL DEFAULT 1,
  legal_form            TEXT,
  founded_on            TEXT,                     -- ISO date
  employees             INTEGER,                  -- headcount / AWU
  turnover_eur          INTEGER,
  balance_eur           INTEGER,
  is_independent        INTEGER DEFAULT 1,        -- 0 = has partner/linked enterprises -> SME class needs group figures
  de_minimis_3y_eur     INTEGER DEFAULT 0,        -- de-minimis aid received in the last 3 years
  trl                   INTEGER,                  -- technology readiness level of main innovation, if any
  description           TEXT
);

CREATE TABLE company_nace (
  company_id INTEGER NOT NULL REFERENCES company(id),
  nace_code  TEXT NOT NULL,                       -- e.g. '62.01'
  PRIMARY KEY (company_id, nace_code)
);

CREATE TABLE company_project_type (
  company_id   INTEGER NOT NULL REFERENCES company(id),
  project_type TEXT NOT NULL,
  PRIMARY KEY (company_id, project_type)
);
```

## 4. Seed: 5 real programmes + 1 sample company

All rows have `verified_on = '2026-12-10'`. Caveats are stored in `notes`, so the UI can show them.

```sql
-- ===== 1. Forschungszulage (federal R&D tax credit) =====
INSERT INTO programme (id, slug, name, provider, level, funding_type, aid_basis, status, deadline_type, programme_end,
  max_employees, max_turnover_eur, max_balance_eur, max_company_age_years, max_amount_eur, min_project_cost_eur,
  must_apply_before_start, summary, apply_url, source_url, verified_on, notes) VALUES
(1, 'forschungszulage', 'Forschungszulage (steuerliche FuE-Förderung)', 'BSFZ (Bescheinigung) + Finanzamt (Zulage)', 'DE',
 'tax_credit', 'tax_law', 'open', 'rolling', NULL,
 NULL, NULL, NULL, NULL, 4200000, NULL,
 0,
 'Tax credit on eligible R&D costs for any company taxable in Germany, regardless of size, legal form or sector. Two steps: BSFZ certifies the project, then the tax office grants the credit per fiscal year.',
 'https://www.bescheinigung-forschungszulage.de/',
 'https://www.dihk.de/de/serviceportal/fuer-gewerbetreibende-unternehmer/recht-regeln-und-sicherheit/mehr-foerderung-fuer-innovationen--141676',
 '2026-12-10',
 'Max 4.2m = 35% x 12m assessment base (expenses from 1 Jan 2026), per year. Can be claimed for ongoing and completed projects, up to 4 years retroactively (per IHK, not checked against the law). Rules for combining with other aid (§ 7 FZulG) not verified.');

INSERT INTO programme_rate (programme_id, variant, max_size_rank, condition, rate_pct, max_amount_eur) VALUES
(1, 'default', 3, NULL, 35, 4200000),   -- SMEs (higher rate on request per one source)
(1, 'default', 4, NULL, 25, 3000000);   -- large companies
INSERT INTO programme_region VALUES (1, 'DE');
INSERT INTO programme_project_type VALUES (1, 'rnd');
INSERT INTO programme_rule_text (programme_id, kind, rule) VALUES
(1, 'hard', 'Must be subject to tax in Germany and run an R&D project (basic research, industrial research or experimental development) certified by the BSFZ.');

-- ===== 2. ZIM FuE-Einzelprojekt (federal R&D grant for SMEs) =====
INSERT INTO programme VALUES
(2, 'zim-einzelprojekt', 'ZIM – FuE-Einzelprojekte', 'BMWE / VDI/VDE Innovation + Technik GmbH', 'DE',
 'grant', 'gber', 'paused', 'rolling', NULL,
 500, NULL, NULL, NULL, 310500, NULL,
 1,
 'Non-repayable grant for an R&D project of an SME (or mid-sized company with fewer than 500 staff) carried out in Germany.',
 'https://www.zim.de/',
 'https://www.ihk.de/regensburg/fachthemen/innovation/aktuelles-innovation/antragsstopp-fuer-zentrales-innovationsprogramm-mittelstand-7110608',
 '2026-12-10',
 'Applications PAUSED since 7 Jul 2026, 12:00 (all project types and sketches); reopening "aimed for early 2027", depending on the 2027 federal budget. Max eligible costs 690,000 EUR per several sources (IHK Halle still shows 550,000); max_amount 310,500 = 45% x 690,000 (calculated here, not an official figure). aid_basis gber (AGVO) unverified.');

INSERT INTO programme_rate (programme_id, variant, max_size_rank, condition, rate_pct, max_amount_eur) VALUES
(2, 'default', 2, 'small company in a structurally weak region, or young small company', 45, 310500),
(2, 'default', 2, NULL, 40, 276000),
(2, 'default', 3, NULL, 35, 241500),
(2, 'default', 4, 'fewer than 500 employees', 25, 172500);
INSERT INTO programme_region VALUES (2, 'DE');
INSERT INTO programme_project_type VALUES (2, 'rnd');
INSERT INTO programme_rule_text (programme_id, kind, rule) VALUES
(2, 'hard', 'Project must be carried out in Germany. SME = fewer than 250 employees and turnover <= 50m EUR or balance sheet <= 43m EUR; companies with fewer than 500 employees also eligible (25%).'),
(2, 'soft', 'Companies with fewer than 1,000 employees only in cooperation projects with an SME (not this programme line).');

-- ===== 3. Digitalbonus Bayern (state grant, de minimis) =====
INSERT INTO programme VALUES
(3, 'digitalbonus-bayern', 'Digitalbonus Bayern (Standard / Plus)', 'Bayerisches Staatsministerium für Digitales / Bezirksregierungen', 'STATE',
 'grant', 'de_minimis', 'open', 'rolling', '2027-12-31',
 50, 10000000, 10000000, NULL, 30000, 4000,
 1,
 'Grant for small commercial companies in Bavaria for digitalisation (2.1) or IT security (2.2) measures; one application per area.',
 'https://www.digitalbonus.bayern/',
 'https://www.digitalbonus.bayern/foerderprogramm/',
 '2026-12-10',
 'Only the applicant counts for size (not affiliated companies), but affiliated companies count for the de-minimis declaration. Max 2 applications in total (one per area). Standard and Plus not combinable for the same measure/area. Measures under 4,000 EUR eligible costs are not funded.');

INSERT INTO programme_rate (programme_id, variant, max_size_rank, condition, rate_pct, max_amount_eur) VALUES
(3, 'Standard', 2, NULL, 50, 7500),
(3, 'Plus',     2, 'special innovative content; consult the Bezirksregierung first', 50, 30000);
INSERT INTO programme_region VALUES (3, 'DE-BY');
INSERT INTO programme_project_type VALUES (3, 'digitalisation'), (3, 'it_security');
INSERT INTO programme_legal_form VALUES
(3, 'freiberufler', 'exclude'), (3, 'verein', 'exclude'), (3, 'public', 'exclude');
-- NACE mapping below is ours (the programme text names the sectors, not NACE codes)
INSERT INTO programme_nace VALUES
(3, '01',   'exclude', 'agriculture (processing/marketing may be allowed)'),
(3, '02',   'exclude', 'forestry (our mapping of agriculture exclusion)'),
(3, '03',   'exclude', 'fishing and aquaculture'),
(3, '86.1', 'exclude', 'hospitals and clinics'),
(3, '86.2', 'exclude', 'medical practices'),
(3, '87',   'exclude', 'care homes');
INSERT INTO programme_combination (programme_id, other_programme_id, rule, note) VALUES
(3, NULL, 'conditional', 'De-minimis aid: total de-minimis aid to the single undertaking (incl. affiliated companies) must stay within 300,000 EUR over 3 years (Reg. (EU) 2023/2831).');
INSERT INTO programme_rule_text (programme_id, kind, rule) VALUES
(3, 'hard', 'Excluded: companies exempt from trade tax under § 3 GewStG (except inclusion companies and gGmbHs), non-profits, state-owned or publicly owned companies, companies in insolvency.'),
(3, 'hard', 'Business location in Bavaria where the measure is used; measure must not have started before application.');

-- ===== 4. KfW ERP-Gründerkredit – StartGeld (067) (federal loan) =====
INSERT INTO programme VALUES
(4, 'kfw-startgeld-067', 'ERP-Gründerkredit – StartGeld (KfW 067)', 'KfW (via house bank)', 'DE',
 'loan', 'unknown', 'open', 'rolling', NULL,
 50, 10000000, 10000000, 5, 200000, NULL,
 1,
 'Loan up to 200,000 EUR to found, take over or grow a small company that has been on the market for at most 5 years. Applied for through the house bank before the project starts.',
 'https://www.kfw.de/inlandsfoerderung/Unternehmen/Gr%C3%BCnden-Nachfolgen/F%C3%B6rderprodukte/ERP-Gr%C3%BCnderkredit-StartGeld-(067)/',
 'https://www.kfw.de/PDF/Download-Center/F%C3%B6rderprogramme-%28Inlandsf%C3%B6rderung%29/PDF-Dokumente/6000002258_M_067_StartGeld.pdf',
 '2026-12-10',
 'Merkblatt dated 01.02.2026. Working capital max 80,000 EUR. Terms 5 or 10 years with 1 or 2 grace years. Current interest rate not retrieved. State-aid basis (de minimis vs. other) not verified.');

INSERT INTO programme_rate (programme_id, variant, max_size_rank, condition, rate_pct, max_amount_eur) VALUES
(4, 'default', 2, NULL, NULL, 200000);
INSERT INTO programme_region VALUES (4, 'DE');
INSERT INTO programme_project_type VALUES (4, 'founding'), (4, 'investment'), (4, 'working_capital'), (4, 'hiring');
INSERT INTO programme_combination (programme_id, other_programme_id, rule, note) VALUES
(4, NULL, 'forbidden', 'Not combinable with other KfW or ERP programmes for the same project.'),
(4, NULL, 'allowed',   'Generally combinable with other loans or grants (e.g. state grants).');
INSERT INTO programme_rule_text (programme_id, kind, rule) VALUES
(4, 'hard', 'Applicant has the technical and commercial qualifications and is part of management; company and investment site in Germany.');

-- ===== 5. EIC Accelerator (EU, blended grant + equity) =====
INSERT INTO programme VALUES
(5, 'eic-accelerator', 'EIC Accelerator', 'European Innovation Council (EISMEA)', 'EU',
 'blended', 'eu_direct', 'open', 'cutoff', NULL,
 250, 50000000, 43000000, NULL, 2500000, NULL,
 1,
 'For SMEs and startups in an EU Member State or Associated Country with a breakthrough innovation: grant up to 2.5m EUR (TRL 6-8) plus equity investment of 1-10m EUR (TRL 6-9).',
 'https://eic.ec.europa.eu/eic-funding-opportunities/eic-accelerator_en',
 'https://eic.ec.europa.eu/eic-funding-opportunities/eic-accelerator_en',
 '2026-12-10',
 'Short proposal (step 1) can be submitted at any time; full proposals are batched at the cut-offs (17:00 Brussels). Small mid-caps (up to 499 staff) only for the investment component. Grant funding rate (commonly cited as 70%) NOT verified on the official page. Max SME thresholds = EU SME definition.');

INSERT INTO programme_rate (programme_id, variant, max_size_rank, condition, rate_pct, max_amount_eur) VALUES
(5, 'grant component',  3, 'TRL 6-8', NULL, 2500000),
(5, 'equity component', 3, 'TRL 6-9; EUR 1m minimum', NULL, 10000000);
INSERT INTO programme_region VALUES (5, 'EU');
INSERT INTO programme_project_type VALUES (5, 'rnd'), (5, 'scaleup');
INSERT INTO programme_deadline VALUES
(5, '2027-01-20', 'Full proposal cut-off'),
(5, '2027-03-17', 'Full proposal cut-off'),
(5, '2027-09-01', 'Full proposal cut-off'),
(5, '2027-11-04', 'Full proposal cut-off');
INSERT INTO programme_rule_text (programme_id, kind, rule) VALUES
(5, 'soft', 'Innovation should be at TRL 6 or higher and have potential to create or disrupt markets.');

-- ===== Sample company (fictional) =====
INSERT INTO company VALUES
(1, 'Beispiel Software GmbH', 'https://example.com', 'DE', 'DE-BY', 1, 'gmbh', '2023-04-01',
 12, 1500000, 900000, 1, 20000, 6, 'Munich B2B SaaS for production planning using ML.');
INSERT INTO company_nace VALUES (1, '62.01');
INSERT INTO company_project_type VALUES (1, 'rnd'), (1, 'digitalisation'), (1, 'hiring');
```

## 5. Scoring approach

**Layer 1: hard exclusions (SQL).** Each failed check appends a reason, and an empty string means eligible.
`closed` · programme end date passed · location mismatch · employees ≥ limit · turnover **and** balance sheet both above the limit · company too old · legal form excluded · NACE excluded · de-minimis ceiling used up · cut-off programme with no future date.

**Layer 2: soft score from 0 to 100 (SQL), only for programmes that pass layer 1.**

| Component | Points |
|---|---|
| Project-type overlap (25 per matching type, max 2) | 0–50 |
| Status `open` (paused = 0) | 0 / 20 |
| Best unconditional funding rate ÷ 5 (loans / equity without a rate count as 50%) | 0–20 |
| Deadline: rolling, or next cut-off in 21–120 days = 10. Otherwise 5 (too close to prepare, or far away) | 5 / 10 |

**Layer 3: Claude (not SQL).** For the top ~5 results, Claude gets the programme row, its `programme_rule_text` and `programme_combination` rows, and the company profile. It then writes three things:
(a) why the programme fits,
(b) which text rules it could not confirm, phrased as questions to the user ("Are you subject to trade tax?"),
(c) what would make the company eligible or raise the rate (for example the ZIM 45% "structurally weak region" condition).
This keeps the SQL deterministic and lets Claude handle the explanation.

## 6. Example matching query

```sql
-- Match one company (:cid, here 1) against all programmes.
WITH
c AS (
  SELECT co.*,
    CASE
      WHEN employees < 10  AND (turnover_eur <= 2000000  OR balance_eur <= 2000000)  THEN 1
      WHEN employees < 50  AND (turnover_eur <= 10000000 OR balance_eur <= 10000000) THEN 2
      WHEN employees < 250 AND (turnover_eur <= 50000000 OR balance_eur <= 43000000) THEN 3
      ELSE 4 END AS size_rank,
    (julianday('now') - julianday(founded_on)) / 365.25 AS age_years
  FROM company co WHERE co.id = 1
),
checks AS (
  SELECT p.*, c.size_rank, c.age_years,
    -- ---------- HARD EXCLUSIONS (any non-NULL text = excluded) ----------
    CASE WHEN p.status = 'closed' THEN 'programme closed; ' ELSE '' END
    || CASE WHEN p.programme_end IS NOT NULL AND p.programme_end < date('now') THEN 'programme ended; ' ELSE '' END
    || CASE WHEN NOT EXISTS (SELECT 1 FROM programme_region r WHERE r.programme_id = p.id
             AND (r.region_code IN (c.country, c.state) OR (r.region_code = 'EU' AND c.in_eu_or_associated = 1)))
            THEN 'wrong location; ' ELSE '' END
    || CASE WHEN p.max_employees IS NOT NULL AND c.employees >= p.max_employees THEN 'too many employees; ' ELSE '' END
    || CASE WHEN p.max_turnover_eur IS NOT NULL
             AND c.turnover_eur > p.max_turnover_eur AND c.balance_eur > p.max_balance_eur
            THEN 'turnover and balance sheet both above limit; ' ELSE '' END
    || CASE WHEN p.max_company_age_years IS NOT NULL AND c.age_years > p.max_company_age_years
            THEN 'company too old; ' ELSE '' END
    || CASE WHEN EXISTS (SELECT 1 FROM programme_legal_form l WHERE l.programme_id = p.id
             AND l.mode = 'exclude' AND l.legal_form = c.legal_form) THEN 'legal form excluded; ' ELSE '' END
    || CASE WHEN EXISTS (SELECT 1 FROM programme_nace n JOIN company_nace cn ON cn.company_id = c.id
             WHERE n.programme_id = p.id AND n.mode = 'exclude' AND cn.nace_code LIKE n.nace_prefix || '%')
            THEN 'sector excluded; ' ELSE '' END
    || CASE WHEN p.aid_basis = 'de_minimis' AND c.de_minimis_3y_eur >= 300000 THEN 'de-minimis ceiling used up; ' ELSE '' END
    || CASE WHEN p.deadline_type IN ('cutoff','fixed') AND NOT EXISTS (SELECT 1 FROM programme_deadline d
             WHERE d.programme_id = p.id AND d.deadline_date >= date('now')) THEN 'no upcoming deadline; ' ELSE '' END
    AS exclusions,
    -- ---------- SOFT FIT INPUTS ----------
    (SELECT COUNT(*) FROM programme_project_type pt JOIN company_project_type ct
       ON ct.project_type = pt.project_type AND ct.company_id = c.id WHERE pt.programme_id = p.id) AS type_hits,
    (SELECT MIN(deadline_date) FROM programme_deadline d WHERE d.programme_id = p.id AND d.deadline_date >= date('now')) AS next_deadline,
    (SELECT MAX(rate_pct) FROM programme_rate r WHERE r.programme_id = p.id
       AND r.max_size_rank >= c.size_rank AND r.condition IS NULL) AS best_rate_pct,
    (SELECT MAX(max_amount_eur) FROM programme_rate r WHERE r.programme_id = p.id
       AND r.max_size_rank >= c.size_rank) AS best_amount_eur,
    CASE WHEN p.aid_basis = 'de_minimis' THEN 300000 - c.de_minimis_3y_eur END AS de_minimis_headroom_eur
  FROM programme p CROSS JOIN c
)
SELECT name, funding_type, status,
  CASE WHEN exclusions = '' THEN 'eligible' ELSE 'excluded' END AS verdict,
  NULLIF(exclusions, '') AS why_excluded,
  -- score 0-100: project fit 50, status 20, rate 20, deadline 10
  CASE WHEN exclusions <> '' THEN 0 ELSE
      MIN(type_hits, 2) * 25
    + CASE status WHEN 'open' THEN 20 ELSE 0 END
    + CAST(COALESCE(best_rate_pct, 50) / 5 AS INTEGER)
    + CASE WHEN deadline_type = 'rolling' THEN 10
           WHEN julianday(next_deadline) - julianday('now') BETWEEN 21 AND 120 THEN 10
           ELSE 5 END
  END AS score,
  best_rate_pct, best_amount_eur, COALESCE(next_deadline, deadline_type) AS deadline, de_minimis_headroom_eur
FROM checks
ORDER BY score DESC, best_amount_eur DESC;
```

Output for the sample company (Munich GmbH, 12 staff, €1.5m turnover, founded 2023, NACE 62.01, interested in R&D + digitalisation + hiring), run on 10 Dec 2026:

```
                    name                      funding_type  status  verdict   why_excluded  score  best_rate_pct  best_amount_eur   deadline   de_minimis_headroom_eur
--------------------------------------------  ------------  ------  --------  ------------  -----  -------------  ---------------  ----------  -----------------------
EIC Accelerator                               blended       open    eligible                   65                        10000000  2027-01-20
ERP-Gründerkredit – StartGeld (KfW 067)       loan          open    eligible                   65                          200000  rolling
Digitalbonus Bayern (Standard / Plus)         grant         open    eligible                   65           50.0            30000  rolling                      280000
Forschungszulage (steuerliche FuE-Förderung)  tax_credit    open    eligible                   62           35.0          4200000  rolling
ZIM – FuE-Einzelprojekte                      grant         paused  eligible                   43           40.0           310500  rolling
```

Sanity check: we moved the same company to Berlin, set it to 80 staff and €12m turnover/€11m balance sheet, and set the founding year to 2015. Digitalbonus was then excluded ("wrong location; too many employees; turnover and balance sheet both above limit"), and StartGeld was excluded ("too many employees; …; company too old"). The other three programmes stayed eligible, and ZIM dropped to the medium-size rate of 35%.

## 7. Known gaps / unverified

- **ZIM maximum eligible costs:** several IHK sources and the 2025 guideline reporting say €690,000. IHK Halle still shows €550,000. Our €310,500 max grant (45% × 690k) and the per-size amounts are **our calculation**. ZIM `aid_basis = 'gber'` is **[unverified]**.
- **ZIM reopening:** "aimed for early 2027, depending on the 2027 federal budget". Check zim.de before the demo if anyone asks.
- **Forschungszulage:** the €12m base and 35% SME rate (max €4.2m/year) come from IHK/DIHK and an advisory firm, not from the law text. The rule for combining it with other aid (§ 7 FZulG) is **[unverified]**. Sources conflict on the rate for contract research (Auftragsforschung).
- **EIC Accelerator:** the grant funding rate (often quoted as 70%) is **[unverified]** on the official page, so `rate_pct` is NULL.
- **KfW StartGeld:** the current interest rate was not retrieved, and the state-aid basis is **[unverified]** (`aid_basis = 'unknown'`).
- **Digitalbonus NACE mapping:** the programme describes excluded sectors in words. The NACE prefixes are our translation.
- **SME status for companies in a group** (partner/linked enterprises) is not computed. If `is_independent = 0`, Claude should ask for group figures.

## Sources

- EU SME definition – https://single-market-economy.ec.europa.eu/smes/sme-fundamentals/sme-definition_en
- De-minimis Reg. (EU) 2023/2831 – https://eur-lex.europa.eu/eli/reg/2023/2831/oj/deu
- Forschungszulage: DIHK – https://www.dihk.de/de/serviceportal/fuer-gewerbetreibende-unternehmer/recht-regeln-und-sicherheit/mehr-foerderung-fuer-innovationen--141676 · BSFZ – https://www.bescheinigung-forschungszulage.de/ · Forvis Mazars update 2026 – https://www.forvismazars.com/de/en/services/consulting/management-consulting/foerdermittelberatung/update-2026-ausweitung-der-forschungszulage · Bayernportal (deadlines) – https://www.bayernportal.de/dokumente/leistung/5136974118295
- ZIM: IHK Halle (rates) – https://www.ihk.de/halle/ihr-unternehmen-unsere-serviceangebote/finanzierung-und-foerderung/foerderprogramm-des-monats/foerderprogramm-des-monats-juni-2025-6560134 · IHK Regensburg (application stop) – https://www.ihk.de/regensburg/fachthemen/innovation/aktuelles-innovation/antragsstopp-fuer-zentrales-innovationsprogramm-mittelstand-7110608 · IHK Lippe (2025 guideline, €690k) – https://www.ihk.de/lippe-detmold/hauptnavigation/beraten-und-informieren/innovation-und-digitalisierung/aktuelles2/neue-zim-richtlinie-6393596
- Digitalbonus Bayern – https://www.digitalbonus.bayern/foerderprogramm/
- KfW ERP-Gründerkredit StartGeld 067 – https://www.kfw.de/inlandsfoerderung/Unternehmen/Gr%C3%BCnden-Nachfolgen/F%C3%B6rderprodukte/ERP-Gr%C3%BCnderkredit-StartGeld-(067)/ · Merkblatt – https://www.kfw.de/PDF/Download-Center/F%C3%B6rderprogramme-%28Inlandsf%C3%B6rderung%29/PDF-Dokumente/6000002258_M_067_StartGeld.pdf
- EIC Accelerator – https://eic.ec.europa.eu/eic-funding-opportunities/eic-accelerator_en
