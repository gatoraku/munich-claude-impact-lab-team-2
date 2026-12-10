# 04 – Forschungszulage (German R&D tax credit), as of 10 Dec 2026

## TL;DR

1. **Who can claim:** any company that pays German income or corporate tax and is not tax-exempt, regardless of sector, size or profit. Loss-making startups get the credit **paid out in cash**.
2. **What it funds:** basic research, industrial research and experimental development. The BSFZ requires all three of these: **novelty, technical risk/uncertainty, and a systematic plan**. Routine development, adapting existing products, market work and plain IT rollouts do not qualify.
3. **How much:** **25 %** of eligible costs (**35 %** for EU-defined SMEs). Eligible costs are R&D staff wages, owner work at €100/h, 70 % of contract research and depreciation of R&D equipment, plus a **20 % overhead flat rate** for projects started after 31 Dec 2025. The cap is **€12 M of costs per year**, so the maximum credit is €3 M (€4.2 M for SMEs).
4. **Process:** (1) apply for a BSFZ certificate for each project. It is free, can be filed before, during or after the project, and the BSFZ decides within about **3 months**. (2) After the financial year ends, file with the Finanzamt via ELSTER. The credit is offset against the next tax assessment and any excess is refunded.
5. **Law version and what's pending:** the current law is the FZulG as last amended on **22 Dec 2025** (Steueränderungsgesetz 2025), and the BMF guidance letter is dated **27 Oct 2026**. The **JStG 2026** would raise the state-aid ceiling per project from €15 M to €25 M and protect claims from expiring while the BSFZ is still deciding. The Bundestag passed it on 12 Nov 2026, but the **Bundesrat only votes on 18 Dec 2026**, so it is not yet law. Claims for the 2022 financial year must reach the Finanzamt by **31 Dec 2026**.

---

## 1. Legal basis and current version

| Item | Status (Dec 2026) | Source |
|---|---|---|
| Law | Forschungszulagengesetz (FZulG) of 14 Dec 2019 (BGBl. I S. 2763), in force since 1 Jan 2020 | https://www.gesetze-im-internet.de/fzulg/BJNR276310019.html |
| Last amendment in force | Art. 3 Steueränderungsgesetz 2025 of 22 Dec 2025 (BGBl. 2025 I Nr. 363). It rewrites § 9 Abs. 5: the part of the credit that comes from owner work (§ 3 Abs. 3) must stay within the **EU de-minimis regulation 2023/2831** | https://www.buzer.de/Forschungszulagengesetz.htm |
| Previous amendment | Art. 3 Gesetz für ein steuerliches Investitionssofortprogramm of 14 Jul 2025 (BGBl. 2025 I Nr. 161), effective 1 Jan 2026: cap raised to €12 M, owner rate to €100/h, new 20 % overhead flat rate | https://www.bescheinigung-forschungszulage.de/steuerliches-investitionssofortprogramm |
| Before that | Wachstumschancengesetz of 27 Mar 2024: 35 % rate for SMEs, cap of €10 M, depreciable assets made eligible, contract research share raised from 60 % to 70 % | buzer.de (above) |
| Administrative guidance | BMF-Schreiben of **27 Oct 2026** "Gewährung von Forschungszulage …". It replaces the letter of 7 Feb 2023 | https://www.bundesfinanzministerium.de/Content/DE/Downloads/BMF_Schreiben/Weitere_Steuerthemen/Forschungszulagen/2026-10-27-gewaehrung-von-forschungszulage.pdf?__blob=publicationFile&v=7 |
| **Pending** | **Jahressteuergesetz 2026**. The Bundestag passed it on 12 Nov 2026 and the Bundesrat votes on 18 Dec 2026 (BR-Drs. 693/26). For the FZulG it would: raise the § 4 Abs. 3 ceiling on total state aid per company and project **from €15 M to €25 M**, reportedly retroactive to 1 Jan 2026; and add a new **§ 12 Abs. 2/3**, under which a BSFZ application filed within the regular limitation period keeps the claim alive even if the certificate arrives late, applying to periods still open on 31 Dec 2026. **Not law yet. ⚠️ Unverified against the final text.** | https://www.roedl.com/insights/jstg-2026-chancen-forschungszulage/ , https://dserver.bundestag.de/brd/2026/0693-26.pdf |

> For the tool, hard-code the parameters in force now (€12 M cap, 25 %/35 %, 20 % overhead, €100/h). Flag the €25 M aid ceiling as "pending JStG 2026". It only matters for very large projects.

## 2. Who is eligible (§ 1 FZulG)

- Any taxpayer subject to **income or corporate tax** with business, agricultural/forestry or self-employed income (§ 2 Abs. 1 Nr. 1–3 EStG) who is **not tax-exempt**. That covers GmbH, UG, AG, sole traders and freelancers. For partnerships (GbR, OHG, KG, GmbH & Co. KG) the partnership itself claims.
- **No restriction by sector, size or profit.** A company that pays little or no tax still gets the credit, because any excess is refunded in cash (§ 10). This makes it attractive for pre-revenue startups.
- **Excluded:** "undertakings in difficulty" as defined by the EU block-exemption regulation (AGVO, Art. 2 Nr. 18), for example companies in insolvency or that have lost more than half their share capital. Also excluded are companies with an unpaid recovery order for earlier state aid. Tax-exempt bodies are excluded as well, e.g. non-profits for their tax-exempt activities. Sources: IHK München KMU leaflet https://ihk-muenchen.de/ihk/documents/Recht-Steuern/Steuerrecht/Neuer-Ordner/2024-07-05-FZulG-Merkblatt-KMU-Definition.pdf , Sachsen-Anhalt MF leaflet (05/2026) https://mf.sachsen-anhalt.de/fileadmin/Bibliothek/Politik_und_Verwaltung/MF/Dokumente/Steuer/Forschung_Entwicklung/Forschungszulage_Merkblatt_Def_Unternehmen_KMU_2026-05-11.pdf
- **SME bonus:** the SME definition is the one in **AGVO Annex I**: fewer than 250 staff, and either turnover of at most €50 M or a balance sheet total of at most €43 M. Partner and linked companies count towards these figures, so a startup that is majority-owned by a corporate is usually **not** an SME. Companies claim SME status with a self-declaration.
- Applies to **projects started or commissioned after 1 Jan 2020** (BSFZ FAQ).

## 3. What counts as R&D (§ 2 FZulG, Frascati, BSFZ practice)

**Legal categories:** basic research, industrial research and experimental development, as defined in AGVO Art. 2 Nr. 84–86. A project is excluded if the product or process is essentially finished and the main aim is market development or making production run smoothly (§ 2 Abs. 1).

**Forms:** in-house R&D, contract research (the contractor must be managed from the EU or EEA), cooperation with other companies, or cooperation with research institutions.

**BSFZ test.** The certificate requires all three criteria (FAQ: https://www.bescheinigung-forschungszulage.de/faq):
1. **Neuartigkeit (novelty).** The project aims at new knowledge. The comparison is with the state of the art, including the company's own existing products.
2. **Risiko / Unwägbarkeit (technical uncertainty).** At the start it is unclear whether or how the goal can be reached. Only scientific or technical risk counts; market and cost risk do not.
3. **Planmäßigkeit (systematic approach).** There is a planned procedure with work packages, methods, test parameters and a defined end result.

The BSFZ guide states that it largely follows the **OECD Frascati Manual**, which uses **five** criteria: novel, creative, uncertain, systematic, and transferable/reproducible. BSFZ practice folds these into the three above. (⚠️ The five-criteria list is from the Frascati Manual 2015 and was not re-checked against the PDF today.) A failed or abandoned project still qualifies (BSFZ FAQ).

**The BSFZ says these are NOT R&D**, at least not on their own (https://www.bescheinigung-forschungszulage.de/hilfen-zur-antragstellung):
- feasibility studies, market research and customer surveys
- production optimisation, preparing series production, marketing, documentation and customer support
- project management, patent searches, and work for patents or regulatory approvals
- logistics, maintenance, training, and quality checks
- recurring or routine changes to existing products and processes
- **IT:** introducing or configuring established software or hardware; porting, e.g. moving to the cloud; combining off-the-shelf solutions without technical risk; routine requirements analysis, testing, debugging and documentation

## 4. Eligible costs (§ 3 FZulG)

| Cost type | Rule | Notes |
|---|---|---|
| **Own employees** | Wages subject to payroll tax plus the employer's share of social security, for the time staff spend on R&D | Needs time records. Under the BMF letter of 2026, estimates are not accepted. Staff who work 100 % on R&D need fewer records. Bonuses for work outside R&D do not count. Shareholder-managing directors' salaries are eligible. |
| **Owner work** (sole traders, partners) | **€100 per documented hour, max. 40 h/week**, for work performed after 31 Dec 2025 (previously €70, and €40 before 28 Mar 2024) | The credit share from this falls under **EU de-minimis** limits (§ 9 Abs. 5) |
| **Contract research** | **70 %** of the fee for contracts placed after 27 Mar 2024 (60 % before). The contractor must be managed from the EU or EEA | Parts subcontracted further down the chain are excluded. **Hired-in staff from staffing agencies do not count as contract research** (BMF 27 Oct 2026). The contractor must develop its own scientific or technical solution. |
| **Depreciable assets** | Depreciation of **movable fixed assets** bought or made after 27 Mar 2024, used exclusively in-house for the project and certified by the BSFZ as **necessary** for it | Not eligible: software, licences, rented assets, land, buildings, low-value items (≤ €800 net) and pooled items. Mixed use counts pro rata. |
| **Overhead flat rate** (new) | **20 %** of all the above (staff, owner work, eligible share of contract research, depreciation), **only for projects begun after 31 Dec 2025** | Overheads cannot be itemised instead, and costs already covered by another programme cannot be claimed again |
| **Annual cap** (§ 3 Abs. 5) | €2 M (H1 2020), €4 M (to 27 Mar 2024), €10 M (28 Mar 2024 – 31 Dec 2025), **€12 M for costs after 31 Dec 2025** | Linked companies share **one** cap |

Not eligible: material and consumables (other than through the 20 % flat rate), freelancers who are not engaged as contract research, and software licences.

## 5. Rates and maximum credit (§ 4 FZulG)

| | Rate | Max. credit per year (costs from 2026) |
|---|---|---|
| Standard | **25 %** | €3.0 M |
| SME (AGVO Annex I), on request | **35 %** (+10 percentage points) | €4.2 M |

- Combining with other funding is allowed, but total state aid per company and project may not exceed **€15 M** (JStG 2026 would raise this to €25 M, see § 1). Other aid for the same project must be declared, and **costs already funded elsewhere cannot be claimed twice**.
- The claim arises at the end of the financial year in which the costs were incurred.

## 6. Two-step process

**Step 1 – BSFZ certificate** (Bescheinigungsstelle Forschungszulage, run by a consortium of DLR-PT, VDI/VDE-IT and AiF; ⚠️ from memory, not re-checked today)
- Apply online at https://portal.bescheinigung-forschungszulage.de/ with one application per project. It can be filed **before, during or after** the project.
- **Free of charge.**
- The application covers the project description, novelty compared with the state of the art, technical risks, work packages, planned staff effort, contractors and assets.
- The BSFZ only certifies that the project counts as R&D under § 2 (plus whether assets are necessary). **It does not check the cost amounts.**
- Since 18 Apr 2024, a certificate for an ongoing or future project covers **at most three future financial years**.
- If rejected, an objection (Widerspruch) can be filed within one month via the portal, with up to 4,000 characters per project.

**Step 2 – Finanzamt**
- After the financial year ends, file the "Antrag auf Forschungszulage" electronically via **ELSTER** at the tax office responsible for the company's income or corporate tax. List each project with its BSFZ certificate and the eligible costs.
- The tax office issues a separate assessment notice (§ 10). The credit is **offset against the next income or corporate tax assessment, and any excess is paid out**. On request, tax prepayments can be reduced in advance (§ 10 Abs. 2a, not below €0).
- **Deadline:** the 4-year limitation period. **2022 claims must reach the Finanzamt by 31 Dec 2026.** A BSFZ application alone only protects 2020 and 2021 claims under the transitional rule (BMF 27 Oct 2026). The pending JStG 2026 § 12 would extend this protection. Sources: https://leyton.com/de/insights/artikel/bmf-schreiben-forschungszulage-aktualisiert/ , https://www.ebnerstolz.de/de/unser-angebot/leistungen/steuerberatung/allgemeine-steuerberatung/forschungszulage-handlungsbedarf-bei-antraegen-fuer-2022-114839.html

**Processing times**
- BSFZ: "a decision can be expected **within 3 months at the latest**" after the confirmation of receipt (BSFZ FAQ). The federal service portal also lists 0–3 months.
- Finanzamt: **no official figure. ⚠️ Unverified:** it varies by tax office, and practitioners report a few weeks to several months. Payout usually happens together with the next tax assessment.
- Realistic end-to-end timeline: project costs incurred in year N, then the BSFZ certificate (3 months), then a Finanzamt claim after the year-end closing, so **cash arrives in year N+1** at the earliest.

**Usage (BSFZ statistics, 16 Sep 2020 – 30 Sep 2026):** 69,582 projects applied for, from 28,168 companies. The approval rate is not published. https://www.bescheinigung-forschungszulage.de/infothek/infomaterialien-und-downloads/statistiken-zur-nutzung-der-forschungszulage

## 7. Common reasons for rejection

From the BSFZ application help (https://www.bescheinigung-forschungszulage.de/hilfen-zur-antragstellung) and the BMF letter of 2026:

1. **No real novelty.** The work is routine or an incremental optimisation or adaptation of existing products. "Nothing like it exists in our company" is not enough.
2. **No technical risk described.** Risks are listed only as keywords, or only market or cost risks are given.
3. **Only product requirements are listed**, with no knowledge gap or technical problem stated.
4. **Vague or generic work packages**, or staff effort that doesn't fit the stated goal.
5. **Mainly market-oriented** work: series preparation, launch, configuration or integration of existing software.
6. **Marketing language** instead of technical substance.
7. **Contract research** where the contractor only applies existing knowledge, or is a staffing agency.
8. **Asset errors**, such as several items mixed in one entry, an unclear purpose, or a purchase date that doesn't match the work plan.
9. At the Finanzamt: **missing or estimated time records** (staff costs are then denied), costs counted twice with other grants, a missed limitation period, SME status claimed wrongly because of linked companies, or the company being an undertaking in difficulty.

## 8. Screening questions for the tool

Each question below can be answered yes or no. The column after it says what a website can usually tell us: 🌐 = can often be inferred from the website, 👤 = ask the user.

| # | Question | Source | If "no" |
|---|---|---|---|
| Q1 | Is the company taxed in Germany (German GmbH/UG/AG, partnership or sole trader with a German tax number) and not non-profit or tax-exempt? | 🌐 Impressum (legal form, Handelsregister, address) | **Knock-out** |
| Q2 | Does the company develop **its own** technology, products or processes (rather than only reselling, consulting or implementing third-party tools)? | 🌐 product pages, "technology" pages, patents, job ads for engineers or researchers | Very unlikely |
| Q3 | Does that work involve **technical uncertainty**, i.e. it wasn't clear at the start whether or how it could be solved (new algorithms, materials, hardware, methods)? | 🌐 partially (R&D page, publications, research partners); 👤 confirm | Very unlikely (routine) |
| Q4 | Does the company employ people (or have founders) who spend substantial time on this development work? | 🌐 team page, job ads (developers, engineers, scientists), LinkedIn headcount | No benefit to compute |
| Q5 | Has the company had R&D costs since 2020 (so retroactive claims for 2022 onwards are possible) or does it plan R&D in 2026/2027? | 👤 (🌐 founding year as a proxy) | No claim period |
| Q6 | Is it an SME: fewer than 250 staff and turnover ≤ €50 M (or balance sheet total ≤ €43 M), **and not majority-owned by a larger group**? | 🌐 headcount and ownership (often visible); 👤 confirm | Rate is 25 % instead of 35 % |
| Q7 | Does it commission research or development from universities, institutes or other firms in the EU/EEA? | 🌐 partner logos, "funded by" or research project pages | No contract-research costs, but not a knock-out |
| Q8 | Is the company in good financial health (no insolvency, has not lost more than half its share capital)? | 👤 | **Knock-out** (undertaking in difficulty) |

**Scoring suggestion:** Q1 and Q8 are knock-outs. Q2 to Q4 must all be "yes" for a **likely eligible** result. If 2 of 3 are yes, show **possibly eligible – check with BSFZ**. Q6 sets the rate, and Q5 and Q7 adjust the estimate. Tip for the profile step: phrases like "proprietary", "patented", "R&D team", "research partnership with TU/Fraunhofer", "prototype", "pilot", "novel algorithm" and engineering job ads raise Q2/Q3. "Agency", "reseller", "implementation partner" and "we configure X" lower them.

## 9. Rough benefit estimate

```
rate        = 0.35 if SME else 0.25
staff       = Σ (gross salary + employer social security) × R&D time share     # ≈ salary × 1.2
owner       = owner R&D hours × €100              (max 40 h/week; owner's share subject to de-minimis)
contract    = 0.70 × contract research fees (EU/EEA contractors)
assets      = yearly depreciation of R&D equipment (bought after 27 Mar 2024)
base        = staff + owner + contract + assets
base       *= 1.20 if project started after 31 Dec 2025       # overhead flat rate
base        = min(base, 12_000_000)                           # per group, per year (2026+)
credit      = rate × base                                     # paid out in cash if tax < credit
```

**Ultra-rough version for the website** (when we only know headcount):

```
credit_per_year ≈ R&D_FTE × €75,000 × 1.2 × rate
              ≈ R&D_FTE × €31,500   (SME, new project 2026+)
              ≈ R&D_FTE × €26,250   (SME, project started before 2026: no overhead flat rate)
```

⚠️ Assumption, not from an official source: €75k is a placeholder for gross salary plus employer social security per R&D full-time employee in Germany. Show it as an adjustable input and label the result **"indicative estimate, not tax advice"**. Example: an SME startup with 4 engineers working full-time on a new project started in 2026 gets about 4 × €31.5k = **≈ €126k per year**, paid out in cash even while making losses.

## 10. Open points / unverified

- The final text of the JStG 2026 FZulG changes and the Bundesrat vote on 18 Dec 2026: not yet law.
- Finanzamt processing times: no official figure.
- BSFZ approval or rejection rate: not published on the statistics page (charts are images only).
- The BSFZ Prüfleitfaden PDF (https://www.bescheinigung-forschungszulage.de/dateien/PDF/Pruefleitfaden_BSFZ.pdf) and the BSFZ leaflet on the second application step were not text-readable today. The criteria above come from the BSFZ FAQ and application-help pages.
- The BMF overview page (https://www.bundesfinanzministerium.de/Content/DE/Standardartikel/Themen/Steuern/Steuerliche_Themengebiete/Forschungszulage/forschungszulage-uebersicht.html) returned HTTP 503 today. Details of the BMF letter of 27 Oct 2026 are taken from search excerpts and from adviser summaries (Leyton, Ebner Stolz), not from reading the full PDF.

## Sources

- FZulG full text: https://www.gesetze-im-internet.de/fzulg/BJNR276310019.html , § 3: https://www.gesetze-im-internet.de/fzulg/__3.html
- Amendment history: https://www.buzer.de/Forschungszulagengesetz.htm
- BSFZ: https://www.bescheinigung-forschungszulage.de/ , FAQ https://www.bescheinigung-forschungszulage.de/faq , application help https://www.bescheinigung-forschungszulage.de/hilfen-zur-antragstellung , Investitionssofortprogramm https://www.bescheinigung-forschungszulage.de/steuerliches-investitionssofortprogramm , statistics (see § 6)
- BMF letter of 27 Oct 2026: https://www.bundesfinanzministerium.de/Content/DE/Downloads/BMF_Schreiben/Weitere_Steuerthemen/Forschungszulagen/2026-10-27-gewaehrung-von-forschungszulage.pdf?__blob=publicationFile&v=7
- JStG 2026: https://dserver.bundestag.de/brd/2026/0693-26.pdf , https://www.roedl.com/insights/jstg-2026-chancen-forschungszulage/
- Secondary sources (advisers, IHK): Leyton, Ebner Stolz, IHK München, MF Sachsen-Anhalt (links inline)
