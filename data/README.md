# Data sources and licences

The repo's MIT licence covers our code, **not** the files in this folder. Fetched on 10 December 2026.

| File | Source | Terms |
|---|---|---|
| `grants.json`, German programmes | Förderdatenbank des Bundes, © Bundesministerium für Wirtschaft und Energie (BMWE), through the [CorrelAid copy](https://fdb.cdl.correlaid.org/id/dataset/foerderdatenbank-programme) | [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/) according to CorrelAid; we have not confirmed this with the ministry |
| `grants.json`, EU calls | EU Funding & Tenders Portal, © European Union | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) by default under the Commission's reuse policy |
| `tenders.json`, `awards.json` | [TED](https://ted.europa.eu), © European Union | [Reuse allowed with credit](https://ted.europa.eu/en/legal-notice) |
| `tenders-national.json` | [oeffentlichevergabe.de](https://oeffentlichevergabe.de/ui/de/publicationPolicy) | CC0 |
| Town and postcode table in `lib/places.ts` | [GeoNames](https://www.geonames.org) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

**What we changed:** HTML became plain text, broken characters were repaired, contact details (names, emails, phone numbers) were removed, and some programmes without a summary show an excerpt of their description. Show programme texts word for word, with a link to the source, and keep Claude's explanations visibly separate.

Always check the linked official page before applying. Programmes can be paused or changed at any time.
