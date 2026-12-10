# 11 – More grant and tender sources (beyond what we use today)

Researched and tested 10 Dec 2026. **TESTED** means the request below was run today and returned data. Already in use and not repeated here: Förderdatenbank (via CorrelAID), the EU Funding & Tenders search API for grant calls, TED, oeffentlichevergabe.de, CORDIS (see [01-data-sources.md](01-data-sources.md)).

## TL;DR

| # | Source | What | Access | Open records today | Verdict for today |
|---|---|---|---|---|---|
| 1 | **EU F&T portal – cascade funding (FSTP)** | Small grants (often €50k–€200k) that EU projects pass on to SMEs and startups through open calls | Same SEDIA search API we already call, `type=8` | **173** open or forthcoming | ✅ **Easiest win.** One extra query in `scripts/fetch-grants.ts`; very SME-relevant |
| 2 | **EU F&T portal – EU institution tenders** | Procurement by the Commission and EU agencies (not on TED below the thresholds) | Same API, `type=0` | **1,430** open or forthcoming | ✅ Easy add to the tenders list |
| 3 | **Spain – BDNS / infosubvenciones.es** | National database of every Spanish public grant call (state, regions, municipalities) | Public REST/JSON, no key | 670,139 calls in total (all years; needs a filter for open ones) | ⚠️ Works, but huge and mostly not for companies. Only if we "think European" in the demo |
| 4 | **France – BOAMP** | French public procurement notices | Opendatasoft REST/JSON, no key | **6,022** with a deadline from today (1.7M in total) | ⚠️ Works; add only if the demo shows a French company |
| 5 | **Netherlands – TenderNed** | Dutch public procurement notices | Public REST/JSON, no key | 148,094 in total | ⚠️ Works; same as BOAMP |
| 6 | **France – Aides-territoires** | About 3,000 French public aid schemes, including for companies | REST API, **needs a free account token** | not tested (401 without token) | ⏳ Later: sign-up needed |
| 7 | **France – les-aides.fr (CCI)** | French business aid database | API, **membership account and application** | not tested | ❌ Not today |
| 8 | **Italy – incentivi.gov.it** | About 1,000 Italian business incentives (MIMIT) | "Open data" section; no API docs found | not tested: **the site's TLS certificate had expired today** | ❌ Not today |
| 9 | **EuroAccess / keep.eu** | Interreg and macro-region calls (EuroAccess); Interreg *projects* (keep.eu API) | EuroAccess: no API found. keep.eu: API, but projects, not calls | – | ❌ Not a source of open calls |

**Done (10 Dec):** #1 and #2 are in, through `scripts/fetch-eu-portal.ts` → `data/grants-cascade.json` (54 calls) and `data/tenders-eu.json` (101 tenders). Of the 173 cascade calls and 1,430 tenders the portal lists as open or forthcoming, only these still had a deadline from today on; the portal keeps many expired entries "open" and lists many calls more than once. Calls for students and artists are left out.

**Recommendation:** add #1 (cascade calls) to grants and #2 (EU institution tenders) to tenders. Both use the API and parsing code we already have, so they fit in an hour. Leave the national sources (#3–#8) for "what's next", unless the demo company is outside Germany.

---

## 1. Cascade funding / FSTP calls (EU F&T portal, `type=8`)

- **What:** EU-funded consortia must pass part of their budget to third parties (startups, SMEs) through their own open calls. The portal lists them as "Calls for funding in cascade (issued by funded projects)". These are typically small, fast, and made for exactly our users. ([portal guide](https://webgate.ec.europa.eu/funding-tenders-opportunities/spaces/IT/pages/25559615/Cascade+Funding+Calls+Financial+Support+for+Third+Parties+FSTP), [BayFOR explainer](https://www.bayfor.org/en/news/latest-news/news-detail/5390-cascade-calls-in-horizon-europe-how-to-find-funding-opportunities-through-eu-projects.html))
- **Access:** the same SEDIA search endpoint as our EU grant calls. Only the `type` filter changes. The value `8` is not officially documented; it comes from our own research in 01-data-sources.md and returned cascade calls today.
- **Caveat:** cascade calls are run by the consortium, not the Commission. Fields such as budget and eligibility may be thinner, and the link often points to the project's own website.

**TESTED** (173 results):
```bash
echo '{"bool":{"must":[{"terms":{"type":["8"]}},{"terms":{"status":["31094501","31094502"]}}]}}' > query.json
echo '["en"]' > languages.json
curl -s -X POST "https://api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA&text=***&pageSize=100&pageNumber=1" \
  -F 'query=@query.json;type=application/json' -F 'languages=@languages.json;type=application/json'
```

## 2. EU institution tenders (EU F&T portal, `type=0`)

- **What:** contracts tendered by the Commission, JRC, EU agencies and EU houses, e.g. "Document destruction JRC Geel" (first result today). Many are below the TED thresholds.
- **Access:** same request as above with `"type":["0"]`. **TESTED:** 1,430 open or forthcoming.
- **Fit:** good for the IT-services companies that the tender side targets.

## 3. Spain – BDNS (Base de Datos Nacional de Subvenciones)

- **What:** the legally required register of every Spanish public grant call and award. ([datos.gob.es entry](https://datos.gob.es/es/catalogo/e05250001-base-de-datos-nacional-de-subvenciones) says it offers REST/JSON access)
- **TESTED:** `GET https://www.infosubvenciones.es/bdnstrans/api/convocatorias/busqueda?page=0&pageSize=10&order=fechaRecepcion&direccion=desc&vpd=GE` returns JSON with `numeroConvocatoria`, `descripcion`, `fechaRecepcion`, `nivel1–3` (who funds it). No key.
- **Caveat:** 670k calls across all years and all beneficiary types; the newest today was for civil-service exam candidates. We would need the detail endpoint and a filter for open calls aimed at companies. Text is Spanish (sometimes Catalan, Basque, Galician). The `tipoBeneficiario` filter in our test seemed not to narrow anything; not checked further.

## 4. France – BOAMP (Bulletin officiel des annonces des marchés publics)

- **TESTED:** `GET https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records?limit=10&where=datelimitereponse>="2026-12-10"` → 6,022 open notices, fields include `idweb`, `objet`, `dateparution`, `datelimitereponse`. No key. Standard Opendatasoft query language.
- No official API documentation turned up in search; the Opendatasoft endpoint itself is public.

## 5. Netherlands – TenderNed

- **TESTED:** `GET https://www.tenderned.nl/papi/tenderned-rs-tns/v2/publicaties?page=0&size=10` → JSON with `aanbestedingNaam`, `opdrachtgeverNaam`, `sluitingsDatum` (deadline), `typeOpdracht`, `europees`. 148,094 publications in total. No key.
- TenderNed also publishes OCDS datasets, listed in the [OCDS data registry](https://data.open-contracting.org/en/publication/133) (quarterly updates).

## 6–8. France and Italy grant databases

- **Aides-territoires:** API documented at [aides-territoires.beta.gouv.fr/data](https://aides-territoires.beta.gouv.fr/data/); data under Licence Ouverte v2.0. **TESTED:** `GET /api/aids/` returns `401 JWT Token not found`, so it needs a (free) account token first.
- **les-aides.fr:** API at [les-aides.fr/api](https://les-aides.fr/api); needs a membership account, and no commercial use.
- **incentivi.gov.it:** over 1,000 incentives ([MIMIT](https://www.mimit.gov.it/it/notizie-stampa/portale-incentivi-gov-it-oltre-1000-gli-incentivi-pubblicati-e-374-le-amministrazioni-coinvolte)); has an "Open data" section, but no API documentation found, and today the site served an **expired TLS certificate**.

## 9. Interreg: EuroAccess and keep.eu

- [EuroAccess](https://www.euro-access.eu/en) covers 350+ EU programmes and their calls, but only as a search website; no API or export found.
- keep.eu launched an API in Nov 2024 ([news](https://keep.eu/?p=2371)), but it holds Interreg *projects and partners*, not open calls. Possible later use: "companies like you got Interreg funding for …".

## Not checked

UK Find a Tender (OCDS API, [docs](https://www.find-tender.service.gov.uk/apidocumentation/1.0/GET-ocdsReleasePackages)) is outside the EU. Austrian (aws, FFG) and Polish national grant portals: no time today.
