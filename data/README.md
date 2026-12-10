# Data sources and licences

The repo's MIT licence covers our code, **not** the files in this folder. Fetched on 10 December 2026.

| File | Source | Terms |
|---|---|---|
| `grants.json`, German programmes | Förderdatenbank des Bundes, © Bundesministerium für Wirtschaft und Energie (BMWE), through the [CorrelAid copy](https://fdb.cdl.correlaid.org/id/dataset/foerderdatenbank-programme) | [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/) according to CorrelAid; we have not confirmed this with the ministry |
| `grants.json`, EU calls | EU Funding & Tenders Portal, © European Union | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) by default under the Commission's reuse policy |
| `grants-cascade.json` (cascade-funding calls run by EU-funded projects) and `tenders-eu.json` (tenders of EU institutions), from `scripts/fetch-eu-portal.ts` | EU Funding & Tenders Portal, © European Union | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) by default under the Commission's reuse policy |
| `tenders.json`, `awards.json`, from `scripts/fetch-ted.ts` | [TED](https://ted.europa.eu), © European Union | [Reuse allowed with credit](https://ted.europa.eu/en/legal-notice) |
| `tenders-national.json` | [oeffentlichevergabe.de](https://oeffentlichevergabe.de/ui/de/publicationPolicy) | CC0 |
| `tenders-uk.json`, `awards-uk.json`, from `scripts/fetch-uk.ts` | [Find a Tender](https://www.find-tender.service.gov.uk) and [Contracts Finder](https://www.contractsfinder.service.gov.uk). Contains public sector information licensed under the Open Government Licence v3.0. | [OGL v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |
| `grants-uk.json`, from `scripts/fetch-grants-uk.ts` | [GOV.UK](https://www.gov.uk/business-finance-support), Find a Grant and Innovate UK. Contains public sector information licensed under the Open Government Licence v3.0. | [OGL v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |
| `tenders-us.json` (open federal tenders), from `scripts/fetch-us.ts` | [SAM.gov](https://sam.gov), public daily file "Contract Opportunities" | Work of the U.S. Government, public domain |
| `awards-us.json` (past winners), from `scripts/fetch-us.ts` | [USAspending.gov](https://www.usaspending.gov) | Work of the U.S. Government, public domain |
| `grants-us.json` (open grants that companies may apply for), from `scripts/fetch-us.ts` | [Grants.gov](https://www.grants.gov) | Work of the U.S. Government, public domain |
| `tenders-ca.json`, `awards-ca.json`, from `scripts/fetch-canada.ts` | CanadaBuys open data: [tender notices](https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2) and [award notices](https://open.canada.ca/data/en/dataset/a1acb126-9ce8-40a9-b889-5da2b1dd20cb) | [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). Credit line: "Contains information licensed under the Open Government Licence – Canada." |
| Town and postcode table in `lib/places.ts` | [GeoNames](https://www.geonames.org) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

**The UK files are a beta.** They are a snapshot, not a live search. Open tenders come from about the last 60 days of notices. Past awards mostly cover October to December 2026, with the most complete picture for IT, so they cannot show who won a contract years ago. We removed contact details and people's names. Names of sole traders are left out too.

**USA and Canada.** Names, emails and phone numbers of contact persons are removed. Amounts in dollars are left out, so no one reads them as euros. The codes in these countries are not CPV codes, so `cpv` is mostly empty; search uses the English category name in `titleEn`. A selection across all sectors, not everything that is open. Many US tenders are only for small US firms; this is written under `selectionCriteria`. There is no file for Canadian grants: the official list we found (Business Benefits Finder) is from July 2025 and does not say which programmes are open.

`example-companies.json` holds companies we invented, and `example-calls.json` calls from offices we invented. `examples.json` and `buyer-examples.json` are results we saved with our own app for the demo. They quote the sources above.

## Curated files (written by the team, read through `lib/facts.ts`)

They fill gaps in `grants.json` and never change it. They are keyed by `Grant.id`, so they keep working after a new download as long as the ids stay the same; `lib/facts.test.ts` fails when an id goes missing.

| File | What it adds | Where it comes from |
|---|---|---|
| `programme-facts.json` | For 48 entries (38 programmes): status (`open` / `paused` / `upcoming` / `unknown`), legal right vs. funder's decision, de-minimis (only when the programme text says so, with the quote), funding rate, maximum amount, next deadline, the official link, and whether it was verified | `docs/research/03-seed-programmes.csv` (researched 10 Dec 2026) and `docs/funding-logic.md`. Researched programmes we could not find in `grants.json` are listed under `_notInGrantsJson` |

Amounts and rates are copied as the official source words them; many are "not stated", because the research did not fill gaps from memory. `verified: false` means part of the row comes from secondary sources such as IHK pages.

**What we changed:** HTML became plain text, broken characters were repaired, contact details (names, emails, phone numbers) were removed, and some programmes without a summary show an excerpt of their description. Show programme texts word for word, with a link to the source, and keep Claude's explanations visibly separate.

## Which German contracts are in `tenders.json` and `awards.json`

`scripts/fetch-ted.ts` asks TED for every main group of the EU product codes (CPV).

| | Open tenders | Past awards since 2025 |
|---|---|---|
| IT (any code 72) | All we found: 304 | The newest 5,000 |
| All other groups | 1,334 | 8,925, each with a named winner |
| Largest other groups | Building works (45) 194, planning and engineering (71) 116, vehicles (34) 82, cleaning and waste (90) 79 | Building works 1,732, planning and engineering 1,177, cleaning and waste 377, vehicles 365 |

- Small groups are complete or nearly so. Large groups are a sample. Their awards come from every quarter since January 2025.
- Water (41) had no open tender on 10 December 2026, only 14 past awards. Fewer than five open tenders: leather, textiles and plastics (19), mining products and metals (14), oil and gas services (76), and instruments, sports goods and toys (37).
- A contract with an IT code counts as IT, also when it is mainly something else.
- Left out: notices that stay open for more than 400 days, very long notices, and notices that name a contact person. The live search can still find them.
- For contracts with many lots we save the first descriptions in full, and no further ones. Requirements are always complete.
- Winners who are private persons are left out, as far as we can tell from the name.

Always check the linked official page before applying. Programmes can be paused or changed at any time.
