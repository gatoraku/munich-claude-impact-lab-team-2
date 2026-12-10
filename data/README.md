# Data sources and licences

The repo's MIT licence covers our code, **not** the files in this folder. Fetched on 10 December 2026.

| File | Source | Terms |
|---|---|---|
| `grants.json`, German programmes | Förderdatenbank des Bundes, © Bundesministerium für Wirtschaft und Energie (BMWE), through the [CorrelAid copy](https://fdb.cdl.correlaid.org/id/dataset/foerderdatenbank-programme) | [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/) according to CorrelAid; we have not confirmed this with the ministry |
| `grants.json`, EU calls | EU Funding & Tenders Portal, © European Union | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) by default under the Commission's reuse policy |
| `grants-cascade.json` (cascade-funding calls run by EU-funded projects) and `tenders-eu.json` (tenders of EU institutions), from `scripts/fetch-eu-portal.ts` | EU Funding & Tenders Portal, © European Union | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) by default under the Commission's reuse policy |
| `tenders.json`, `awards.json` | [TED](https://ted.europa.eu), © European Union | [Reuse allowed with credit](https://ted.europa.eu/en/legal-notice) |
| `tenders-national.json` | [oeffentlichevergabe.de](https://oeffentlichevergabe.de/ui/de/publicationPolicy) | CC0 |
| `tenders-uk.json`, `awards-uk.json`, from `scripts/fetch-uk.ts` | [Find a Tender](https://www.find-tender.service.gov.uk) and [Contracts Finder](https://www.contractsfinder.service.gov.uk). Contains public sector information licensed under the Open Government Licence v3.0. | [OGL v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |
| `grants-uk.json`, from `scripts/fetch-grants-uk.ts` | [GOV.UK](https://www.gov.uk/business-finance-support), Find a Grant and Innovate UK. Contains public sector information licensed under the Open Government Licence v3.0. | [OGL v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |
| Town and postcode table in `lib/places.ts` | [GeoNames](https://www.geonames.org) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

**The UK files are a beta.** They are a snapshot, not a live search. Open tenders come from about the last 60 days of notices. Past awards mostly cover October to December 2026, with the most complete picture for IT, so they cannot show who won a contract years ago. We removed contact details and people's names. Names of sole traders are left out too.

`example-companies.json` holds companies we invented, and `example-calls.json` calls from offices we invented. `examples.json` and `buyer-examples.json` are results we saved with our own app for the demo. They quote the sources above.

## Curated files (written by the team, read through `lib/facts.ts`)

They fill gaps in `grants.json` and never change it. They are keyed by `Grant.id`, so they keep working after a new download as long as the ids stay the same; `lib/facts.test.ts` fails when an id goes missing.

| File | What it adds | Where it comes from |
|---|---|---|
| `programme-facts.json` | For 48 entries (38 programmes): status (`open` / `paused` / `upcoming` / `unknown`), legal right vs. funder's decision, de-minimis (only when the programme text says so, with the quote), funding rate, maximum amount, next deadline, the official link, and whether it was verified | `docs/research/03-seed-programmes.csv` (researched 10 Dec 2026) and `docs/funding-logic.md`. Researched programmes we could not find in `grants.json` are listed under `_notInGrantsJson` |

Amounts and rates are copied as the official source words them; many are "not stated", because the research did not fill gaps from memory. `verified: false` means part of the row comes from secondary sources such as IHK pages.

**What we changed:** HTML became plain text, broken characters were repaired, contact details (names, emails, phone numbers) were removed, and some programmes without a summary show an excerpt of their description. Show programme texts word for word, with a link to the source, and keep Claude's explanations visibly separate.

Always check the linked official page before applying. Programmes can be paused or changed at any time.
