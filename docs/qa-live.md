# Live QA on eight real companies

Run on 10 Dec 2026 against the local server on port 3200 (branch `build/matrix-flow`, commit `db4f3d2`). Each company went through the same two calls as the screens: `POST /api/profile` with `{companyName, url}`, then `POST /api/matrix` with `{profile, goal: {purpose, durationMonths: null}}`. One run per company, no retries. Raw responses and timings are in `docs/qa-live/<company>.json`. The script is `scripts/qa-live.ts`.

## Why these eight

| Company | Type | Why picked |
| --- | --- | --- |
| kiutra | control | Already tested before. Shows whether today's build still gives the known good result. |
| Irlbacher Blickpunkt Glas | hidden champion | Bavaria, 470+ staff: tests the size limits (BayTP+ under 400, ZIM under 500). |
| DEPRAG Schulz | hidden champion | Bavaria (Amberg), size not stated on the site: tests a profile with missing facts. |
| HeyCharge | startup | Munich, R&D, Y Combinator. Should get ZIM, Forschungszulage and Digitalbonus Bayern. |
| Invitris | startup | Biotech in Planegg, not IT. Tests a topic far from the tender data. |
| Bäckerei Stadler | local Munich | Craft bakery, no R&D. Should get advice and digitalisation programmes, not research grants. |
| Zahnkonzept München | local Munich | Dental practice (Freie Berufe): Digitalbonus Bayern should not show. |
| J. Schmalz | hard site | Heavy site, the company page is mostly menus. Outside Bavaria (Baden-Württemberg). |

## Results

Purpose sent: R&D on the company's own topic for the six tech firms; "investment in new ovens and digitalisation" for the bakery; "investment in digital dental equipment" for the dental practice.

| Company | Name | City | Country | Size | Profile s | Matrix s | Rows (grants + tenders) | Notes shown | Quotes found in original |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| kiutra | ok | Munich | Germany | unknown | 12.0 | 12.0 | 6 (5 + 1) | none | 30/30 |
| Irlbacher | ok | Schönsee | Germany | large | 11.2 | 11.7 | 5 (5 + 0) | none | 21/21 |
| DEPRAG | ok | **empty** | **empty** | unknown | 21.4 | 11.6 | 5 (5 + 0) | none | 24/24 |
| HeyCharge | ok | **empty** | **empty** | unknown | 6.9 | 11.5 | 6 (5 + 1) | none | 29/29 |
| Invitris | ok | Planegg-Martinsried | Germany | unknown | 7.6 | 12.9 | 5 (5 + 0) | none | 25/25 |
| Bäckerei Stadler | ok | Munich | Germany | unknown | 22.8 | 11.7 | 6 (5 + 1) | none | 19/19 |
| Zahnkonzept | ok | Munich | Germany | unknown | 26.7 | 11.1 | 4 (4 + 0) | none | 11/11 |
| J. Schmalz | ok | Glatten | Germany | unknown | 15.9 | 13.4 | 5 (5 + 0) | none | 19/19 |

All 16 calls returned 200. No timeouts. Profile 7 to 27 s, matrix 11 to 13 s. Every profile had 0 references and 0 certifications.

### By company

- **kiutra (control).** Profile right. Top rows plausible: KMU-innovativ Photonik und Quantentechnologien, Horizon Quantum Chips, Forschungszulage, BayTP+, Eurostars. The only tender (an SNSPD detector system for Uni Jena) is rightly "unlikely", but it sorts third, above three "possible" grants (defect 2).
- **Irlbacher.** Profile right, size "large" is correct at 470+ staff. Rows: Horizon Europe framework (a whole programme, not a call), BayTP+, Transformationsfonds Bayern, Forschungszulage, KfW Konsortialkredit. BayTP+ needs under 400 staff and stays "ask" although the profile says large (defect 6). ZIM is missing (defect 4).
- **DEPRAG.** City and country empty. The summary itself says "the text provided is mostly navigation menus". So no Bavarian programme shows. Every one of 24 marks is "ask", so every score is empty. ZIM missing.
- **HeyCharge.** Profile right on topic, but city and country empty, though the impressum says München. Rows: EU Innovation Fund, Innovationsprogramm Straße, Forschungszulage, KMU-innovativ IKT, Eurostars. Digitalbonus Bayern, BayTP+ and ZIM are missing. The tender (BSI guideline writing) is a weak fit shown as "possible".
- **Invitris.** Best result of the eight. Horizon "cell-free protein synthesis platforms" is an exact hit, then HTGF, Eurostars, Horizon antimicrobials, Forschungszulage. HTGF wants firms "nicht älter als 3 Jahre". Invitris was founded in 2022 (Y Combinator page), so this may be "missing", but the profile does not carry a founding year.
- **Bäckerei Stadler.** Profile right. Rows: BMAS advice for SMEs, Innovationskredit 4.0, Digitalbonus Bayern, ERP-Förderkredit Digitalisierung, EFRE framework regulation. The model says itself that EFRE is "a framework regulation, not a programme" (defect 7). The tender is bread delivery to 34 Berlin hospital sites: "possible" is generous for a Munich shop bakery (defect 8).
- **Zahnkonzept.** Profile right (Schwabing practice). The Dental21 group link and the MVZ GmbH legal name were not picked up. Digitalbonus Bayern shows although its catalogue keywords leave out Freie Berufe (defect 8). ERP-Förderkredit Digitalisierung has 0 marks and fit "unknown".
- **J. Schmalz (hard site).** The reader coped: Glatten, Germany, vacuum handling. It found Baden-Württemberg programmes (Invest BW, L-Bank Innovationsfinanzierung) and Forschungszulage. Size unknown. L-Bank has 0 marks.

### Ten quotes checked by eye

All 178 quotes appear word for word in the row's original text (checked by script, whitespace normalised). Ten were read in context: kiutra SNSPD tender, kiutra KMU-innovativ size rule, Irlbacher BayTP+ 400 staff, DEPRAG Horizon "at least three", HeyCharge Innovation Fund applicant, HeyCharge BSI references, Invitris HTGF seat, Stadler 34 delivery sites, Zahnkonzept BMAS seat, Schmalz Invest BW seat. All ten are real and support the requirement next to them. The statuses fit the evidence.

## Defects

| # | Sev | What | Reproduce | Likely file |
| --- | --- | --- | --- | --- |
| 1 | P1 | The Timing column in the expert view is "Not checked yet" on 36 of 42 rows, across all 8 companies. In the demo it looks like a dead column. Region (22 of 42) and Size (19 of 42) are often empty too. In total 99 of 210 non-status cells are empty. | Any company. Look at `rows[].expert.timing.note` in any `docs/qa-live/*.json`. | `lib/matrix.ts` (`BUCKETS` timing regex fits almost no requirement text). It may also be the match prompt in `lib/match.ts`, which rarely writes a timing requirement. |
| 2 | P2 | Rows with an empty score sort below every scored row, even an "unlikely" one. kiutra: the SNSPD tender (score 30, unlikely) is third, above Forschungszulage, BayTP+ and Eurostars (empty score, possible). `lib/pipeline.ts` ranks an empty score as 50, `sortRows` as -1, so the two lists disagree. | kiutra, purpose "research and development of cryogenic cooling systems". | `lib/matrix.ts` `sortRows` (`r.score ?? -1`) |
| 3 | P2 | City and country come back empty for HeyCharge (impressum: München) and DEPRAG (impressum: Amberg). So `homeState` is unknown, Bavarian programmes (Digitalbonus Bayern, BayTP+) are not offered, and region cells say "Company state unknown". The DEPRAG summary says the text was mostly menus. | HeyCharge `https://www.heycharge.com/`, DEPRAG `https://www.deprag.com/de/` | `lib/website.ts` (imprint page not found or cut; menu-heavy pages), then `lib/profile.ts` |
| 4 | P2 | ZIM never shows, though `data/grants.json` holds it, and it is the first programme a funding expert names for Irlbacher, DEPRAG and HeyCharge (R&D, German Mittelstand). If ZIM is paused, the expert rule is "prepare now", shown last with a warning, not hidden. | Irlbacher, DEPRAG or HeyCharge with an R&D purpose. | `lib/pipeline.ts` `matchGrants` shortlist or watch-list handling; `lib/funding.ts` |
| 5 | P2 | Many rows have no score at all: 23 of 42 rows. This happens when every mark is "ask" (DEPRAG: 5 of 5 rows). Thin profiles (size always unknown in 7 of 8) push almost every mark to "ask", so the table shows little ranking. | DEPRAG, Zahnkonzept | `lib/pipeline.ts` `judge`; root cause is the thin profile (`lib/profile.ts` never sets size from the site) |
| 6 | P3 | Size "large" is in the profile, but size limits are not checked against it. Irlbacher BayTP+ "under 400 staff" stays "ask"; Transformationsfonds "Mittelstand" stays "ask". | Irlbacher | `lib/match.ts` (prompt does not use `profile.size`) |
| 7 | P3 | Framework texts show as programmes: "Horizont Europa – Rahmenprogramm" (Irlbacher, top row) and "EFRE und Kohäsionsfonds" (Stadler). Neither can be applied for directly. | Irlbacher, Stadler | `data/grants.json` entries; or a filter in `lib/grants.ts` |
| 8 | P3 | Weak fits labelled "possible": Digitalbonus Bayern for a dental practice (Freie Berufe not in its keywords), Berlin hospital bread delivery for a Munich shop bakery, a BSI guideline tender for HeyCharge. | Zahnkonzept, Stadler, HeyCharge | `lib/eligibility.ts` (all-"ask" marks give "possible"); `lib/pipeline.ts` tender shortlist |
| 9 | P3 | Some rows have 0 marks and fit "unknown" (Schmalz L-Bank, Zahnkonzept ERP-Förderkredit). The summary says so honestly, but the row still uses one of five places. | Schmalz, Zahnkonzept | `data/grants.json` (empty requirements); `app/api/matrix/route.ts` could drop them |
| 10 | P3 | Profile reading takes up to 27 s (Zahnkonzept 26.7, Stadler 22.8, DEPRAG 21.4). Then the matrix adds 11 to 13 s. Close to 40 s in total in a 2-minute demo. | Zahnkonzept | `lib/website.ts` (page fetches), `app/api/profile/route.ts` (public check runs after Claude when there is no name; here a name was sent) |

## Saved demo companies

1. **Invitris.** The cleanest result: an exact Horizon topic match on top, then HTGF, Eurostars and the Forschungszulage. The profile is right and the quotes are clear.
2. **kiutra.** Strong grants, and one honest "unlikely" tender that shows the tool says no. Save it after defect 2 is fixed, or the unlikely row sits third.
3. **J. Schmalz.** Shows a hard site still works and that the region logic switches to Baden-Württemberg programmes.
4. **Bäckerei Stadler.** A local business with no R&D. Advice and digitalisation programmes, no research grants. It tells the "not only for tech" story. Drop the EFRE row first if possible.

Avoid HeyCharge and DEPRAG until defect 3 is fixed: the empty city is visible, and the Bavarian programmes are missing.
