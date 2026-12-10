# 03 – Seed programmes for the grant database

Research date: **10 Dec 2026**. Data file: [`03-seed-programmes.csv`](03-seed-programmes.csv) (UTF-8, comma-separated, 45 rows, 13 columns).

## TL;DR

- **45 programmes**: 8 EU, 23 federal, 14 Bavarian. They cover tech/software, health/medtech, climate/cleantech, manufacturing and early-stage founders.
- **23 rows are `verified = yes`**: the key facts (amounts, rates, deadlines) were checked on the official programme page. **22 rows are `uncertain`**, and the `verified` cell says why. Most of these lack only the funding rate or the next date, or the official page blocked automated fetching.
- **Deadlines that matter right now:** Start?Zuschuss! round 23 closes **10 Jan 2027**. EIC Accelerator **20 Jan 2027**. EIC Pathfinder Open **25 Feb 2027**. Eurostars **4 Mar 2027**. ESA BIC Bavaria **14 Mar 2027**. Innovation Fund SME call **23 Mar 2027**. KMU-innovativ Medizintechnik **15 Apr 2027**. Innovation Fund Net-Zero Technologies call **22 Apr 2027**.
- **Important for matching: ZIM is paused.** It has not accepted applications since 7 Jul 2026, and reopening is targeted for early 2027. The demo should not recommend ZIM as "open". The Forschungszulage (R&D tax credit) is a legal entitlement with no budget cap. It is the safest suggestion for any R&D-active German company. From 2026 the assessment base is up to EUR 12M per year.
- Rolling programmes (KfW/LfA loans, Forschungszulage, BayTOU, BayTP+, Innovationsgutschein, Digitalbonus, EXIST, INVEST, HTGF, Bayern Kapital) are the easiest wins for the demo.

## Column notes

| Column | Meaning |
|---|---|
| `id` | Stable slug: `eu-` / `de-` / `by-` prefix = level |
| `level` | `EU`, `federal` or `state` (state = Bavaria) |
| `focus_tags` | Semicolon-separated tags for matching (e.g. `health;medtech`, `climate;cleantech`, `early-stage`) |
| `funding_rate` / `max_amount` | As stated on the source. If the source gives nothing, the cell says "not stated" and nothing was filled in |
| `deadline` | Specific date, "Rolling", or the status of a recurring call (closed / next round TBA) |
| `verified` | `yes`, or `uncertain - <reason>` |

## Gaps and uncertainties

1. **Pages that blocked bot access.** zim.de, foerderdatenbank.de, bundeswirtschaftsministerium.de and stmwi.bayern.de showed bot-protection pages or returned 404s. For these programmes we used the official programme administrator instead (Bayern Innovativ / Projektträger Bayern, PtJ, BAFA, KfW). Where only IHK pages or search snippets were available, the row is `uncertain`.
2. **Funding rates are often missing.** This applies to EIC (lump sums), the Innovation Fund, LIFE, all KMU-innovativ lines, BayVFP, the Bayerische Forschungsstiftung and the Umweltinnovationsprogramm. The official landing pages don't state a percentage, and we did not fill in rates from memory. The rates are in the call texts and guidelines (PDFs), which can be a follow-up task.
3. **Closed or paused but recurring.** These programmes are listed because they recur, but they are not open today: ZIM (paused), BIK (latest call closed 6 Dec 2026), BayVFP Digitalisierung (closed 16 Apr 2026), LIFE (2026 calls closed Sep 2026; 2027 calls expected next spring). The matcher should show them as "watch / upcoming" and not as "apply now".
4. **Forschungszulage rates.** The BSFZ page confirms the EUR 12M base, the 20% overhead flat rate and EUR 100/h for owner work. The 25% standard rate and 35% SME rate (max EUR 3M / EUR 4.2M) come from IHK/DIHK summaries and the BMF letter title. The fetched official page did not state them.
5. **BAFA consulting grant.** The rule is 50% of max EUR 3,500 (EUR 1,750) in Bavaria. This comes from the BAFA guideline and flyer via search. The rules change on 1 Jan 2027: applications only via ELSTER/BundID, the mandatory info talk is dropped, and the programme runs until 31 Dec 2028.
6. **Eurostars.** The cut-off (4 Mar 2027) is from the German Eureka/DLR page. The German funding rate and cap were not found on an official page.
7. **Innovationsgutschein Spezial cap.** Older StMWi material says EUR 80,000 eligible costs. The current Projektträger Bayern page says EUR 99,500, and we used the current page.
8. **Not included (checked and excluded):**
   - DATIpilot: submissions closed per PtJ.
   - BayVFP Lifescience Medizintechnik: line marked closed.
   - Medical Valley Award 2026: deadline 19 Jun 2026, already past.
   - IGF: only research associations can apply, and the guideline ends 31 Dec 2026.
   - KfW ERP-Digitalisierungs- und Innovationskredit 380: discontinued, replaced by 511/512 and 513/514.
   - SPRIND challenges: no open call with a confirmed deadline.
   - EIT Health: page not reachable.
9. **Not yet covered (possible next round):** Horizon Europe cluster calls (thematic, too many to seed by hand), Digital Europe Programme, BMG/G-BA Innovationsfonds (health care delivery), Bavarian health ministry programmes (e.g. digitalisation in care), EEW modules 2–6, KfW Umweltprogramm, Mittelstand-Digital (free consulting, not funding), and Munich city programmes.

## Sources (official pages used)

**EU**
- EIC Accelerator – https://eic.ec.europa.eu/eic-funding-opportunities/eic-accelerator_en
- EIC Pathfinder – https://eic.ec.europa.eu/eic-funding-opportunities/eic-pathfinder_en
- EIC Transition – https://eic.ec.europa.eu/eic-funding-opportunities/eic-transition_en
- EIC STEP Scale Up – https://eic.ec.europa.eu/eic-funding-opportunities/step-scale_en
- Eurostars (DLR/Eureka DE) – https://www.eureka.dlr.de/?p=574
- Innovation Fund NZT 2026 – https://cinea.ec.europa.eu/funding-opportunities/calls-proposals/innovation-fund-2026-net-zero-technologies-call_en
- Innovation Fund SME call 2026 – https://climate.ec.europa.eu/areas-action/eu-funding-climate-action/innovation-fund/calls-proposals/if26-sme-call_en
- LIFE – https://cinea.ec.europa.eu/programmes/life_en ; SAP 2026 call: https://cinea.ec.europa.eu/funding-opportunities/calls-proposals/standard-action-projects-saps-circular-economy-and-zero-pollution-environment-0_en

**Federal**
- Forschungszulage (BSFZ) – https://www.bescheinigung-forschungszulage.de/steuerliches-investitionssofortprogramm ; rates via DIHK: https://www.dihk.de/de/serviceportal/fuer-gewerbetreibende-unternehmer/recht-regeln-und-sicherheit/mehr-foerderung-fuer-innovationen--141676
- ZIM – https://www.zim.de/ ; stop reported e.g. by IHK Regensburg: https://www.ihk.de/regensburg/fachthemen/innovation/aktuelles-innovation/antragsstopp-fuer-zentrales-innovationsprogramm-mittelstand-7110608
- EXIST – https://exist.de/programm/gruendungsstipendium/ , https://exist.de/programm/forschungstransfer/ , https://exist.de/programm/women/
- INVEST – https://www.bafa.de/DE/Wirtschaft/Beratung_Finanzierung/Invest/invest_node.html
- BAFA Unternehmensberatung – https://www.bafa.de/DE/Wirtschaft/Beratung_Finanzierung/Unternehmensberatung/unternehmensberatung_node.html ; guideline: https://www.bafa.de/SharedDocs/Downloads/DE/Wirtschaft/unb_foerderrichtlinie_kmu_241212.pdf
- EEW Modul 1 – https://www.bafa.de/DE/Energie/Energieeffizienz/Energieeffizienz_und_Prozesswaerme/Modul1_Querschnittstechnologien/modul1_querschnittstechnologien_node.html
- KfW 067 – https://www.kfw.de/inlandsfoerderung/Unternehmen/Gr%C3%BCnden-Nachfolgen/F%C3%B6rderprodukte/ERP-Gr%C3%BCnderkredit-Startgeld-(067)/
- KfW 077 – https://www.kfw.de/inlandsfoerderung/Unternehmen/Gr%C3%BCndung-und-Nachfolge/F%C3%B6rderprodukte/ERP-F%C3%B6rderkredit-Gr%C3%BCndung-und-Nachfolge-(077)/
- KfW 511/512 – https://www.kfw.de/inlandsfoerderung/Unternehmen/Innovation-und-Digitalisierung/F%C3%B6rderprodukte/ERP-F%C3%B6rderkredit-Digitalisierung-(511-512)/
- KfW 513/514 – https://www.kfw.de/inlandsfoerderung/Unternehmen/Innovation-und-Digitalisierung/F%C3%B6rderprodukte/ERP-F%C3%B6rderkredit-Innovation-(513-514)/ (Merkblatt: https://www.kfw.de/PDF/Download-Center/F%C3%B6rderprogramme-(Inlandsf%C3%B6rderung)/PDF-Dokumente/6000005249_M_513.pdf)
- KfW 293 – https://www.kfw.de/inlandsfoerderung/Unternehmen/Energie-Umwelt/F%C3%B6rderprodukte/Klimaschutzoffensive-f%C3%BCr-den-Mittelstand-(293)/
- Umweltinnovationsprogramm – https://www.umweltinnovationsprogramm.de/
- WIPANO – https://www.ptj.de/projektfoerderung/wipano
- KMU-innovativ overview – https://www.foerderinfo.bund.de/foerderinfo/de/foerderung/bund/kmu/kmu-innovativ/kmu-innovativ_node.html ; Medizintechnik: https://www.bmftr.bund.de/SharedDocs/Bekanntmachungen/DE/2026/02/2026-02-06-bekanntmachung-medizintechnik.html
- BIK – https://www.ihk.de/schwaben/produktmarken/energie/energiewirtschaft-und-entlastungen/klimafreundliche-produktion-gefoerdert-7211260 (secondary) ; programme site https://www.klimaschutz-industrie.de/
- HTGF – https://www.htgf.de/en/
- DATIpilot (excluded, closed) – https://www.ptj.de/foerdermoeglichkeiten/datipilot

**Bavaria**
- BayTOU – https://www.bayern-innovativ.de/en/geschaeftsfelder/projekttraeger/project-sponsor-bavaria/baytou/baytou-requirements/
- BayTP+ – https://www.bayern-innovativ.de/en/geschaeftsfelder/projekttraeger/project-sponsor-bavaria/bavarian-technology-promotion-program-plus-baytp/funding-conditions/
- Innovationsgutschein – https://www.bayern-innovativ.de/en/en/page/innovation-voucher-bavaria-requirements/
- Digitalbonus – https://www.digitalbonus.bayern/ and https://www.digitalbonus.bayern/foerderprogramm/
- Start?Zuschuss! – https://www.gruenderland.bayern/en/support-for-your-idea/translate-to-english-startzuschuss/
- FLÜGGE – https://www.bayern-innovativ.de/en/geschaeftsfelder/projekttraeger/project-sponsor-bavaria/fluegge/fluegge-requirements/
- Bayerische Forschungsstiftung – https://www.forschungsstiftung.de/
- BayVFP Digitalisierung – https://www.bayern-innovativ.de/emagazin/detail/bekanntmachungen-der-bayvfp-foerderlinie-digitalisierung
- Bayerischer Transformationsfonds – https://www.bayern-innovativ.de/en/geschaeftsfelder/projekttraeger/project-sponsor-bavaria/bavarian-transformation-fund/
- Bayern Kapital – https://bayernkapital.de/
- LfA founder loans – https://www.lfa.de/website/de/foerderangebote/gruendung/index.php
- ESA BIC Bavaria – https://www.esa-bic.de/
