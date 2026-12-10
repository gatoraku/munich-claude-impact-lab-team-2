# 01 – Data sources for funding programmes (DE / Bavaria / EU)

Researched 10 Dec 2026. Every request marked **TESTED** was actually run today and returned data. **UNVERIFIED** means I could not confirm it on an official page.

## TL;DR

1. **Seed the DB from the Förderdatenbank's official XML export**: `GET https://www.foerderdatenbank.de/FDB/WS/export`. It is a ZIP with no auth (27 MB, about 2,500 programmes across federal, state and EU, 147 Bavarian). It is already tagged by company size, sector, region, funding type and eligible applicants, which makes it ideal for relational matching. The CorrelAID CSV mirror (`https://fdb.cdl.correlaid.org/data/programme.csv`) has the same data already flattened, so it is the fastest path.
2. **Add live EU calls from the Funding & Tenders search API** (`api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA`). It needs no signup and is TESTED. It returns real deadlines, budgets and min/max grant sizes, which is exactly what the Förderdatenbank lacks.
3. **Skip TED for the demo.** It works (TESTED, no auth), but it covers public *procurement*, not grants. Only add it as a "tenders you could bid on" bonus.
4. **Bavaria, KfW and LfA:** use the programmes already in the FDB export (StMWi, LfA, Bayern Kapital, Projektträger Bayern and others), plus a hand-curated set of about 10–20 rows (funding rate, max amount, deadline) copied from LfA and Umweltpakt-Förderfibel pages. StMWi and the FDB HTML pages sit behind bot protection, so don't build scrapers for them today.
5. **Big gap:** German programmes have almost no structured *deadline*, *funding rate* or *max amount* fields. Only about 16% have free-text deadlines. Let Claude extract these from the text fields at match time, and show "deadline: see call" where none is found.

---

## Overview

| # | Source | Access | Auth | Format | Hackathon-usable (4 h)? |
|---|---|---|---|---|---|
| 1 | Förderdatenbank des Bundes – official XML export | Bulk download | none | ZIP of XML | **Yes – primary seed** |
| 1b | CorrelAID mirror of the FDB export | Bulk download | none | CSV (52 cols) | **Yes – fastest path** |
| 2 | EU Funding & Tenders Portal – search API | REST (POST, multipart) | public key `SEDIA` | JSON | **Yes – live EU calls** |
| 2b | EU F&T Portal – `grantsTenders.json` bulk | Bulk download | none | JSON (17 MB) | Yes (no descriptions) |
| 3 | TED (Tenders Electronic Daily) API v3 | REST (POST JSON) | none for search | JSON | Yes, but procurement ≠ grants |
| 3b | TED daily/monthly XML packages | Bulk download | none | XML (eForms) | No (overkill) |
| 4 | foerderinfo.bund.de – RSS of federal R&I calls | RSS 2.0 | none | XML | Yes ("new calls" ticker) |
| 5 | StMWi Bayern (stmwi.bayern.de/foerderungen) | Scrape | — | HTML behind JS challenge | **No** |
| 6 | Bayern Innovativ / Projektträger Bayern | Scrape | — | HTML | No (advice and contact, no programme DB) |
| 7 | LfA Förderbank Bayern (lfa.de) | Scrape | none | static HTML | Manual copy only |
| 8 | Umweltpakt Bayern "Förderfibel" | Scrape | none | static HTML | Manual copy, good structure |
| 9 | KfW (kfw.de) | Scrape (no public API) | — | HTML | Manual copy only |
| 10 | Förderkatalog des Bundes (foerderportal.bund.de/foekat) | Web UI | none | HTML | No (funded *projects*, not programmes) |

---

## 1. Förderdatenbank des Bundes (BMWE)

- **URL:** https://www.foerderdatenbank.de (operated for the Federal Ministry for Economic Affairs and Energy, BMWE)
- **Access:** official **XML programme export** at `https://www.foerderdatenbank.de/FDB/WS/export`. **TESTED:** HTTP 200, `application/zip`, 26.9 MB, `access-control-allow-origin: *`, no auth. I found no official documentation page for this endpoint. CorrelAID's repo confirms that this is the upstream source ([fdb_scraper](https://github.com/CorrelAID/fdb_scraper), and its DCAT metadata says `prov:wasDerivedFrom https://www.foerderdatenbank.de/FDB/WS/export`).
- **HTML pages are NOT scrapeable reliably:** today, normal pages (Impressum, RSS page, programme pages) returned a Radware bot-manager CAPTCHA to curl and to WebFetch. CorrelAID notes that the site "now detects bots, leaving the xml endpoint as the only method for programmatic access". robots.txt sets `Crawl-delay: 30`.
- **Contents (counted from today's export):** 10,597 XML files, of which 1,773 are `Foerderprogramm/Land`, 685 `Foerderprogramm/Bund`, about 4,000 `ExternerLink` (link records) and about 700 `Kontakt`. 147 programmes are under `Land/Bayern`.
- **Fields per programme (`gsb:*` properties):** `title`, `teaserText`, `summary`, `regulatoryFWork` (= eligibility / *Voraussetzungen*), `procDescription` (legal basis), `bodyText` (full directive text), `keywords`, `dateOfExpiration`. There are also link lists to contacts and to `ExternerLink` records, which carry `gsb:url` (e.g. the application form URL). The classification tags are excellent for SQL matching:
  - `Foerderart`: zuschuss / darlehen / buergschaft / beteiligung / garantie / sonstige
  - `Foerdergebiet`: bundesweit + each Land (e.g. `bayern`)
  - `Foerdergeber`: bund / land / eu
  - `Foerderberechtigte`: unternehmen, existenzgruenderin, hochschule, forschungseinrichtung, kommune, …
  - `Unternehmensgroesse`: kleinstunternehmen / kleines / mittleres / grosses
  - `Unternehmensalter` (years), `Branchen` (8 sectors), `Foerderbereich` (23 areas) and many sub-areas
- **Missing:** there is **no structured deadline, funding rate or max amount**. These sit only in free text, if at all.
- **Update frequency:** the export reflects the current state of the site. The ZIP entries carried timestamps from the previous evening, which suggests a daily rebuild (UNVERIFIED).
- **Licence:** CorrelAID's `LICENSE_DATA` states that the FDB imprint licenses site texts under **CC BY-ND 4.0**, with BMWE as rights holder. I could **not** open the imprint myself (CAPTCHA), so this is second-hand. *ND (no derivatives)* matters here: showing texts verbatim with attribution and a link is fine. Claude-generated summaries and rewrites of the programme text are arguably derivatives, so a legal check is needed (the team has the expertise).
- **Hackathon verdict:** ✅ **Primary seed.** Download once, parse with Python `zipfile` + `xml.etree`, and filter `subType == ServiceOffer-FundingProgram`. File names contain non-ASCII characters, so use Python, not `unzip`.

**TESTED request**
```bash
curl -s -o fdb_export.zip https://www.foerderdatenbank.de/FDB/WS/export
python3 -c "import zipfile;z=zipfile.ZipFile('fdb_export.zip');print(len(z.namelist()))"   # -> 10597
```

### 1b. CorrelAID mirror (CSV) – fastest path

- **URL:** https://fdb.cdl.correlaid.org/data/programme.csv. Schema: https://fdb.cdl.correlaid.org/table-schema.json. Metadata (DCAT-AP.de): https://fdb.cdl.correlaid.org/id/dataset/foerderdatenbank-programme
- **Access:** plain download, no auth. **TESTED:** HTTP 200, 51 MB, 2,583 rows (2,503 not `absent`).
- **Columns (52):** `programme_slug, url, title, description, short_description, legal_basis, legal_requirements (eligibility), deadlines, procedure, required_documents, keywords, keywords_extracted, funding_type, eligible_applicants, funding_area, funding_subarea, funding_body, funding_location, funding_organisation, unternehmensgroesse, applicant_sector, further_links (JSON incl. application links), contact_info_*, on_website_from/to, last_updated, absent, …`. List columns are JSON arrays.
- **Coverage check (today):** 145 active Bavarian programmes; organisations include StMWi, LfA, Bayern Kapital, BayernLabo, Bürgschaftsbank Bayern, StMD and others. 56 have `funding_body = eu`. **Only 398 of 2,503 have a non-empty `deadlines` text**, and those are free text (e.g. "bis spätestens 30.6.2024").
- **Update frequency:** weekly (Mondays 03:00 UTC, per the repo README). The current file is dated 2026-12-07.
- **Licence:** data CC BY-ND 4.0, inherited from the FDB (see above). Code is MIT. Third-party project: if it goes away, fall back to #1.
- **Hackathon verdict:** ✅ **Use this to seed SQLite/Postgres in about 15 minutes.**

## 2. EU Funding & Tenders Portal (SEDIA)

- **Portal:** https://ec.europa.eu/info/funding-tenders/opportunities/portal
- **Access:** the **search API** that powers the portal: `POST https://api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA&text=<q>&pageSize=<n>&pageNumber=<n>`. The body is `multipart/form-data`, and **each part must have `Content-Type: application/json`**. Sending plain form fields gave HTTP 500. The key `SEDIA` is public and is used by the portal's own frontend. **I found no official documentation page** (UNVERIFIED as a supported API, so it may change without notice).
- **Auth:** none beyond the public key.
- **Filters:** `type` 1 = call topic, 2 = call for proposals, 8 = cascade funding, 0 = tender. `status` 31094501 = forthcoming, 31094502 = open, 31094503 = closed.
- **Fields returned (in `results[].metadata`, all arrays):** `identifier`, `title`, `callIdentifier`, `callTitle`, `deadlineDate`, `startDate`, `deadlineModel` (single/two-stage), `status`, `frameworkProgramme` (numeric id), `typesOfAction`, `keywords`, `tags`, `crossCuttingPriorities`, **`budgetOverview`** (JSON string with `minContribution`, `maxContribution`, `expectedGrants`, budget per year), **`descriptionByte`** (full HTML topic text incl. "Expected Outcome" and "Scope"), **`topicConditions`** (admissibility and eligibility HTML), `links`, plus `url` (link to the topic page = where to apply).
- **Caveat:** some stale records still have status "open" with old deadlines (e.g. a 2023 Euratom topic). **Always filter by `deadlineDate >= today`** client-side.
- **Volume (today):** 484 open topics (type 1/2). 87 of them match `text=artificial intelligence`.
- **Update frequency:** near-real-time index with `esDA_IngestDate` per record (exact cadence UNVERIFIED).
- **Licence:** EU-owned content under the Commission reuse policy, Decision 2011/833/EU, by default **CC BY 4.0** ([commission legal notice](https://commission.europa.eu/legal-notice_en), [Decision 2011/833/EU](https://eur-lex.europa.eu/eli/dec/2011/833/oj)). I did not find the portal's own legal notice text (UNVERIFIED for this specific site).
- **Hackathon verdict:** ✅ **Yes.** One call returns everything needed for "why it fits + deadline + link".

**TESTED request** (open topics matching a keyword):
```bash
echo '{"bool":{"must":[{"terms":{"type":["1","2"]}},{"terms":{"status":["31094502"]}}]}}' > query.json
echo '["en"]' > languages.json
curl -s -X POST \
  "https://api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA&text=artificial%20intelligence&pageSize=100&pageNumber=1" \
  -F 'query=@query.json;type=application/json' \
  -F 'languages=@languages.json;type=application/json'
# -> {"totalResults":87, "results":[{"url":".../topic-details/HORIZON-JU-EUROHPC-2026-AIFSW-15",
#     "metadata":{"title":["Development of the Artificial Intelligence Factories software stack"],
#     "deadlineDate":["2027-04-06T00:00:00.000+0000"], "budgetOverview":["{...\"minContribution\":5000000,\"maxContribution\":20000000...}"], ...}}]}
```
Use `text=***` for "everything". pageSize=100 worked (TESTED); the maximum is UNVERIFIED.

### 2b. Bulk reference file `grantsTenders.json`

- **URL:** https://ec.europa.eu/info/funding-tenders/opportunities/data/referenceData/grantsTenders.json
- **TESTED:** HTTP 200, about 17 MB (slow; took 36 s, and the first attempt with a 60 s timeout was truncated). Structure: `fundingData.GrantTenderObj[]` with 11,332 entries (235 open, 243 forthcoming, 10,854 closed).
- **Fields:** `identifier, title, callIdentifier, callTitle, deadlineDatesLong (epoch ms), plannedOpeningDateLong, frameworkProgramme {abbreviation, description}, programmeDivision, status, topicActions, keywords, tags, sme, url, …`. It has **no topic description text**, so get that from the search API.
- **Use:** an offline fallback list of all open EU calls with programme names. Undocumented, same licence caveat as above.
- Note: the per-topic JSON `…/opportunities/data/topicDetails/<ID>.json` returned **404** for a current topic. Don't rely on it.

## 3. TED – Tenders Electronic Daily (public procurement)

- **Docs:** https://docs.ted.europa.eu/api/latest/index.html, Swagger: https://api.ted.europa.eu/swagger-ui/index.html
- **Access:** **`POST https://api.ted.europa.eu/v3/notices/search`** with a JSON body `{query, fields, limit, page}` (expert query syntax). "The Search API does not require a key." **Max `limit` = 250** (TESTED: 251 returns `SEARCH_EXCEEDS_MAX_LIMIT`). Use `iterationNextToken` for deep paging.
- **Rate limits (Developers' corner):** 700 HTTP requests/minute per IP. 600 views/downloads in under 6 minutes. 3 concurrent package downloads. ([developers corner](https://ted.europa.eu/en/simap/developers-corner))
- **Fields:** hundreds of eForms fields, e.g. `publication-number, notice-title (multilingual), buyer-name, buyer-country, classification-cpv, notice-type, deadline-receipt-tender-date-lot, links (html/pdf/xml)`. Estimated value fields exist, but I did not test them.
- **Bulk:** daily/monthly XML packages `https://ted.europa.eu/packages/daily/{yyyynnnnn}` and `…/monthly/{yyyy-n}` (not tested).
- **Update frequency:** daily publication (Mon–Fri OJ S).
- **Licence:** Commission reuse policy (Decision 2011/833/EU). Reuse is allowed with attribution and indication of changes. The TED logo may not be used ([TED legal notice](https://ted.europa.eu/en/legal-notice)).
- **Hackathon verdict:** ⚠️ Works, but it is **procurement (selling to government), not grants**. Only add it as a bonus tab ("public tenders matching your CPV codes").

**TESTED request** (German IT-services tenders published since 1 Dec 2026):
```bash
curl -s -X POST https://api.ted.europa.eu/v3/notices/search -H "Content-Type: application/json" -d '{
  "query": "buyer-country=DEU AND classification-cpv=72000000 AND publication-date>=20261201",
  "fields": ["publication-number","notice-title","buyer-name","deadline-receipt-tender-date-lot","classification-cpv","notice-type","links"],
  "limit": 2, "page": 1}'
# -> {"totalNoticeCount":271, "notices":[{"publication-number":"832031-2026",
#     "buyer-name":{"deu":["Leibniz-Institut für Plasmaforschung & Technologie"]},
#     "deadline-receipt-tender-date-lot":["2027-01-06+01:00"], ...}]}
```

## 4. foerderinfo.bund.de – RSS of federal R&I funding calls

- **URL:** https://www.foerderinfo.bund.de/foerderinfo/de/services/rss/bekanntmachungen-alle/rssnewsfeed.xml (Förderberatung "Forschung und Innovation" des Bundes)
- **TESTED:** HTTP 200, RSS 2.0, 20 items. Each item has a title with validity period (e.g. "Änderung – Industrielle Gemeinschaftsforschung (IGF) | 01.01.2027 - 31.12.2027"), a link to the Bundesanzeiger PDF and a short description.
- **Fields:** title, link, description, pubDate only. It has no eligibility or amount fields.
- **Update:** several times a week (third-party observation, UNVERIFIED). Licence: not stated in the feed (UNVERIFIED).
- **Hackathon verdict:** ✅ Optional "new federal calls" ticker. It is not a matching source.

## 5. Bavarian state programmes – StMWi

- **URL:** https://www.stmwi.bayern.de/foerderungen/ (the old `…/service/foerderprogramme/foerderwegweiser/` redirects here).
- **Access:** **TESTED:** curl and WebFetch both received a "Zugriff wird vorbereitet … Sicherheitsprüfung" JS-challenge page instead of content. robots.txt also disallows Solr search parameters. **No API, RSS or download found.**
- **Useful static PDFs (allowed by robots, `/fileadmin/user_upload/`):** e.g. [Förderprogramme Transformation (2026-03-23)](https://www.stmwi.bayern.de/fileadmin/user_upload/stmwi/publikationen/pdf/2026-03-23_Foerderprogramme_Transformation_gesichert.pdf) and [Leitfaden Technologieförderung in Bayern (2024-02-08)](https://www.StMWi.bayern.de/fileadmin/user_upload/stmwi/publikationen/pdf/2024-02-08_Leitfaden_Technologief%C3%B6rderung_in_Bayern.pdf) (not downloaded, content UNVERIFIED).
- **Better route:** the FDB export already contains StMWi programmes (`funding_organisation` contains `stmwi-…`), e.g. "Go International", BayTP+ and the Bavarian technology funding programmes.
- **Licence:** UNVERIFIED.
- **Hackathon verdict:** ❌ Don't scrape. Use the FDB rows.

## 6. Bayern Innovativ / Projektträger Bayern

- **URL:** https://www.bayern-innovativ.de. robots.txt allows everything except some bots, and the sitemap is a TYPO3 index of news/events.
- **Role:** Projektträger Bayern manages Bavarian technology programmes (e.g. BayTP+, BayVFP, Innovationsgutschein, BayTOU, Digitalbonus). The Förder- und Gründerlotse is the advice hotline ([profile](https://www.bayern-innovativ.de/en/profiles/foerder-und-gruenderlotse-bayern-innovativ-gmbh/)). Applications go through the ELAN portal.
- **Access:** I found **no programme database, API or RSS for funding programmes**. My guessed URL `/de/seite/foerderung` returned 404. The programmes themselves are in the FDB export (contact record `projekttraeger-bayern`).
- **Hackathon verdict:** ❌ Not a data source. Use it as the "next step / who to call" link in the output.

## 7. LfA Förderbank Bayern

- **URL:** https://www.lfa.de/website/de/foerderangebote/index.php
- **Access:** **TESTED:** static HTML, no bot wall, robots.txt returns 404 (no rules). There is a clear 3-level hierarchy (`foerderangebote/<area>/<sub>/<Product>/index.php`). Product pages have consistent sections: *Wen fördern wir? / Was fördern wir? / Wie fördern wir? / Wie wird beantragt?* For example, the Universalkredit page says: turnover up to €500m, max loan €25m, terms of 2–20 years, application via the Hausbank. Interest rates are at `/website/de/spezial/konditionen/uebersichtKonditionen/index.jsp` (HTTP 200).
- **No API, RSS or download found.** LfA products are loans, guarantees and equity. Deadlines don't usually apply (rolling).
- **Licence:** UNVERIFIED (check the imprint).
- **Hackathon verdict:** ⚠️ Hand-copy 5–10 products (title, eligibility, max amount, type) into the seed DB. A scraper is feasible but not worth it today. Note that FDB tags only 3 programmes to `lfa-foerderbank_bayern`, though more LfA products appear under other organisation tags (e.g. Innovationskredit 4.0 and Universalkredit have FDB pages).

## 8. Umweltpakt Bayern – "Förderfibel Umweltschutz und Energie" (Bavarian state)

- **URL:** https://www.umweltpakt.bayern.de/werkzeuge/foerderfibel/programme/ (about 131 programme links on the list page; federal, Bavarian and EU, environment and energy focus).
- **Access:** **TESTED:** static HTML, no bot wall. Pages have very clean sections: *Antragsberechtigte* (eligibility), *Verwendungszweck* (purpose), *Antragstellung* (how to apply), **Art und Höhe der Förderung** (type and amount, e.g. BayTP+: "up to 25% … +10% medium, +20% small enterprises"), *Hinweise* and "Letzte Aktualisierung" (last updated).
- **Licence:** UNVERIFIED.
- **Hackathon verdict:** ⚠️ The best human-readable source for **funding rates**. Copy them by hand for the demo programmes.

## 9. KfW

- **URL:** https://www.kfw.de/inlandsfoerderung/Produktfinder/index.html
- **Access:** **no public API found.** The search found only partner-portal pages for banks and advisors. The product finder loads an internal JSON (`/inlandsfoerderung/Technische-Seiten/Tools/Schnipsel/meta_pf_data.json`), but that path is **Disallowed in robots.txt** and undocumented. I did not fetch it, and we should not use it.
- **Product pages:** HTTP 200 via curl (TESTED). The sitemap at https://www.kfw.de/inlandsfoerderung/Technische-Seiten/Sitemap-XML.xml lists 249 URLs incl. `…/Förderprodukte/<Name>-(<Nr>)/`, but it is incomplete and contains discontinued products (e.g. Baukindergeld 424).
- **In the FDB export:** about 17 programmes with KfW as organisation (e.g. "KfW-Förderkredit großer Mittelstand", "KfW-Konsortialkredit Digitale Infrastruktur").
- **Licence:** UNVERIFIED (kfw.de "Rechtliche Hinweise").
- **Hackathon verdict:** ⚠️ Use the FDB rows and hand-copy 3–5 headline products relevant to startups and SMEs (ERP-Gründerkredit, ERP-Förderkredit KMU, ERP-Digitalisierungs- und Innovationskredit). Check the exact names and numbers on kfw.de before demoing.

## 10. Other sources (noted, not recommended today)

- **Förderkatalog des Bundes:** https://foerderportal.bund.de/foekat/jsp/StartAction.do (HTTP 200). It covers **funded projects** (who got what), not open programmes. It could later support "similar companies got funded by X". Export option UNVERIFIED.
- **Bundesanzeiger:** the legally binding versions of federal funding directives (PDF). The foerderinfo RSS links there.
- **Forschungszulage (R&D tax credit):** a single statutory programme. Hard-code it as one row (it is also in FDB as a Bund programme). Check the conditions on bsfz.de / BMF before stating rates.
- **Commercial scrapers (Apify "foerderdatenbank-de-scraper", XCrawl):** paid and third-party, not needed given #1.

---

## Recommended build plan (fits ~4 h)

1. **(20 min)** Download `programme.csv` (or the official ZIP) → load into SQLite. Filter `absent = false`, then normalise these columns into join tables: `funding_location`, `unternehmensgroesse`, `applicant_sector`, `funding_area`, `funding_type` and `eligible_applicants`.
2. **(30 min)** EU: call the SEDIA search API for open and forthcoming topics (`text=***`, page through 484+) → table `eu_calls` (id, title, deadline, min/max contribution from `budgetOverview`, url, tags, description).
3. **(20 min)** Hand-curate about 15 "hero" rows for the demo (BayTP+, Go International, Digitalbonus Bayern, LfA Universalkredit/Innovationskredit 4.0, KfW ERP-Gründerkredit, Forschungszulage, EIC Accelerator) with funding rate, max amount and deadline filled in, citing the source URL per row.
4. **Matching:** SQL pre-filter (region ∈ {bundesweit, bayern}, size, sector, applicant type, deadline ≥ today) → top ~30 → Claude ranks them and writes the "why it fits / what's missing / deadline" text. Claude reads `legal_requirements` + `description` (FDB) or `descriptionByte` + `topicConditions` (EU).
5. **Attribution in UI footer:** "Programme data: Förderdatenbank des Bundes (BMWE), CC BY-ND 4.0; EU calls: © European Union, CC BY 4.0." Quote FDB text verbatim and keep Claude's reasoning visibly separate. See the ND caveat in section 1.

## Sources

- Förderdatenbank export (tested): https://www.foerderdatenbank.de/FDB/WS/export
- CorrelAID dataset and licence: https://fdb.cdl.correlaid.org/id/dataset/foerderdatenbank-programme, https://github.com/CorrelAID/fdb_scraper, https://raw.githubusercontent.com/CorrelAID/fdb_scraper/main/LICENSE_DATA
- EU F&T search API (tested): https://api.tech.ec.europa.eu/search-api/prod/rest/search
- EU bulk (tested): https://ec.europa.eu/info/funding-tenders/opportunities/data/referenceData/grantsTenders.json
- EC reuse policy: https://commission.europa.eu/legal-notice_en, https://eur-lex.europa.eu/eli/dec/2011/833/oj
- TED API docs: https://docs.ted.europa.eu/api/latest/index.html, https://docs.ted.europa.eu/api/latest/search.html; Developers' corner: https://ted.europa.eu/en/simap/developers-corner; Legal notice: https://ted.europa.eu/en/legal-notice
- foerderinfo RSS (tested): https://www.foerderinfo.bund.de/foerderinfo/de/services/rss/bekanntmachungen-alle/rssnewsfeed.xml
- StMWi: https://www.stmwi.bayern.de/foerderungen/
- Bayern Innovativ: https://www.bayern-innovativ.de/en/profiles/foerder-und-gruenderlotse-bayern-innovativ-gmbh/
- LfA: https://www.lfa.de/website/de/foerderangebote/index.php, https://www.lfa.de/website/de/foerderangebote/gruendung-wachstum/gruendung/Universalkredit/index.php
- Förderfibel: https://www.umweltpakt.bayern.de/werkzeuge/foerderfibel/programme/
- KfW: https://www.kfw.de/inlandsfoerderung/Produktfinder/index.html, https://www.kfw.de/robots.txt, https://www.kfw.de/inlandsfoerderung/Technische-Seiten/Sitemap-XML.xml
- Förderkatalog: https://foerderportal.bund.de/foekat/jsp/StartAction.do
