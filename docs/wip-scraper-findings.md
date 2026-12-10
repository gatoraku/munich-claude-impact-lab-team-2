# WIP: what we read from a company site, and what we save

Status: first findings from 10 Dec 2026, not final. Written so others can contribute to the scraper while the website gets built. Nothing here is verified against the real companies yet.

## Two field lists that do not match yet

- Vahid's Profile (lib/types.ts) has 12 fields, written for IT tenders: company name, website, summary, services, technologies, city, country, size, references, certifications, languages, open questions.
- Christoph's research (docs/research/06-profile-extraction.md) lists 18 fields for grants. The ones that decide eligibility are legal form, federal state, company age, size class and sector. After those come research and development intensity, innovation topics, stage, group affiliation, target markets, sustainability, hiring signals, prior funding and certifications.
- Overlap is small: summary, services, city, country, size, certifications. The grant fields are missing from the Profile type.

Proposal, to be decided by Vahid and Christoph: keep Profile as it is, and add a second object (we call it the grant CV) next to it with the 18 fields. Each field has a value, a confidence (high, medium, low) and a short evidence quote, so the user sees why we think it and can correct it. The schema is in scripts/wip-grant-profile.ts.

## How we read a site

lib/reader.ts calls the Jina Reader API (no browser on our side). It reads the home page, then up to four more pages picked from the home page links: Impressum, About, products, careers. If the home page has no Impressum link it tries /impressum, /imprint, /legal-notice and /de/impressum. Each page is cut to 6,000 characters and the total to 20,000. If the reader fails, Vahid's built-in reader in lib/website.ts is used.

## First results (five sites, Sonnet 5.5, fields filled out of 18)

| Site | Pages read | Before the Impressum fix | After |
|---|---|---|---|
| kiutra.com (Munich, deep tech) | 4 | 14 | 14 |
| wilhelm-bauschlosserei.de (metalwork, since 1946) | 4 | 12 | 15 |
| comena.ai | 4 | 9 | 12 |
| sitefire.ai | 2 | 6 | 8 |
| yasp.ai | 2 | 3 | 3 |

Haiku 5.5 gave similar counts on the first run (kiutra 14, metalwork 12, comena 7, yasp 2). One Haiku run on sitefire.ai crashed with a Bun error, we have not looked into it.

What we learned:
- Before the fix the reader never fetched the Impressum on any of the five sites, so legal form, postal code and federal state stayed empty. The fix fills them on three of five. The register number (court and HRB) is still empty everywhere. We do not know yet whether it is missing from the sites or cut off by the 6,000 character cap.
- The small Munich sites give rich results. The two young AI sites give little: yasp.ai returns about 6,000 characters of text and sitefire.ai has no Impressum page we could find.
- Employee band, prior funding and certifications were empty on all five.
- Some values are untidy. For the metalwork firm the legal form came back as a sentence, not a clean value, so the prompt needs a fixed list of legal forms.
- Accuracy against the real companies is not checked. Only the number of filled fields and the confidence labels were counted.

## Open questions for the team

1. Do we add the grant CV next to Profile (our proposal), or extend Profile?
2. Which fields must the user confirm before matching? Christoph's four questions (purpose, already started, size and group, de-minimis) are asked on screen anyway.
3. What is saved after a session? Vahid's plan keeps the profile in the browser only, with no database.
4. Fixed vocabularies: legal forms, innovation topics (should match the grants database tags), NACE divisions.

## How to contribute

- Reader (website text in): lib/reader.ts. Interface is one function, a URL in and plain text out. Try other pages, a higher page cap, or a second reader as fallback.
- Extractor (text to fields): scripts/wip-grant-profile.ts. Run `bun scripts/wip-grant-profile.ts kiutra.com`, switch model with CLAUDE_MODEL (Haiku or Sonnet only). Improve the prompt and the field vocabularies.
- Test set: add companies and what a person who knows them says is true, in docs/test-results.md (not written yet).
- Keys stay in .env and are never committed. New variables go into .env.example with an empty value.
