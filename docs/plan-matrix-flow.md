# Plan: URL to profile to grant and tender matrix

Branch: build/matrix-flow. Status: draft for the owner. Nothing here is pushed or merged.

## Problem and demo story

A company enters its website address. We read the site, propose a profile in the fields of Vahid's database schema, the user approves or edits it, we match it against the grants and tenders in the database, and we show a matrix where the company scores high or low per programme, with dropdown filters. The 2-minute demo is this flow on a live URL. AWARE7 GmbH (issue #17) stays as the saved backup example.

## Decisions by the owner (10 Dec 2026)

1. Story: the URL flow and Vahid's issue #17 story are the same demo.
2. Rows: grants and tenders together, one table with a type filter. Vahid's matching is used as is and extended later.
3. Columns: two views of the same table, switchable by a dropdown.
   - Expert view (Christoph, docs/funding-logic.md): applicant type, purpose fits the programme rule, company size, region, timing and "not started yet", programme status (open, paused, upcoming), entitlement or discretion. Each cell is a check, a question mark or a cross. Cells we cannot fill yet show a question mark.
   - Keyword view: topic rank, region, size, timing, funding type. Works without a model key.
4. Models: Claude, Haiku or Sonnet only, never Opus. OpenRouter (free or credit models) is a switchable alternative. Jina Reader is the website reader. No real browser, no Playwright, no Crawl4AI.
5. Hosting: the demo runs from a laptop. A public link comes from the normal Next.js deployment, which also works because the reader is a plain API call.
6. Delivery: our own branch, a pull request into main later, labelled "depends on #15". No rebase onto Vahid's branch, no push to tender-match.

## Wording and legal rules

- Say "possible fit", never "eligible". We recommend and refer to a professional, we do not give legal or tax conclusions (Christoph's guardrails, research/08).
- Grant texts are CC BY-ND: show them word for word with a source link, keep our own summaries visibly separate.
- Only public website text is sent to a model.
- Keys stay in .env, never printed, never committed.

## Behaviour

1. Step 1: URL, purpose and duration in months. POST /api/profile.
2. Step 2: editable profile (company name, summary, services, technologies, city, country, size, certifications). The four mandatory questions from the funding logic are asked here: purpose (9-item picker), already started, size and group, de-minimis aid received. Open questions from the profile are shown read-only.
3. Step 3: matrix. Dropdowns: view (expert or keyword), type (grant or tender), level (EU, federal, state), fit, funding type. Sort by score. A row expands to the original text, the source link and the credit line.
4. Below the matrix: the watch list (for example ZIM, shown as "prepare now") and Christoph's recommendations block, with the Forschungszulage claim for financial year 2022 (due 31 Dec 2026) as an urgent card.

## Failure modes

- The reader returns too little text: fall back to Vahid's built-in reader, then ask the user to paste a description.
- The model call fails or times out: show the keyword view and say the checks are missing.
- Site gives no city or size: leave the field empty and ask. Never guess.

## Measured so far (10 Dec 2026, profile step only)

Valid profiles came back for all five test sites. Haiku 5.5 took 7 to 14 seconds, Sonnet 5.5 took 5 to 7 seconds. Sonnet gave more services on the three small Munich sites (8 to 12 against 4 to 5). On yasp.ai, a JavaScript-heavy site, Haiku found 4 services and Sonnet only 1, so the reader's output can differ between runs. We checked that the profiles look sensible, not their accuracy against the real sites. The claim "the reader plus Haiku or Sonnet gives a usable profile" would be false if a person who knows the company finds the main product missing on more than one of the five.

## Tickets

| # | Ticket | Door | Blast | Acceptance command | Author, reviewer | Cost |
|---|---|---|---|---|---|---|
| T1 | Jina reader in lib/reader.ts with fallback (done, uncommitted) | two-way | small | bun test lib/reader.test.ts (to write) | me, Codex | 0 |
| T2 | OpenRouter switch and model env (done, uncommitted) | two-way | small | LLM_PROVIDER=openrouter profile call returns valid JSON | me, Kiro | 0 |
| T3 | Matrix scoring, both views, in lib/matrix.ts | two-way | small | bun test lib/matrix.test.ts | me, Codex | 0 |
| T4 | POST /api/matrix | two-way | small | curl returns rows sorted by score | me, Codex | 0 |
| T5 | Four-step UI in app/page.tsx | two-way | medium | bun run typecheck and a click-through on 3 Munich companies | me, Codex | 0 |
| T6 | Test on five Munich companies, results table in the repo | none | small | docs/test-results.md exists with one row per company | Grok, me | small model cost |
| T7 | Legal check of the data flow (reader, OpenRouter, CC BY-ND) | one-way before a public demo | medium | written verdict in docs/ | Kiro | 0 |
| T8 | Adjust the profile prompt for grants (it currently asks IT-tender questions such as ISO 27001) | two-way | small | profile for the metalworker asks no ISO 27001 question | me, Codex | 0 |
| T9 | Hosting and public link (issue #6) | one-way | medium | public link answers /api/examples | owner | free tier |

Files I may touch: lib/reader.ts, lib/openrouter.ts, lib/matrix.ts, app/page.tsx, app/api/matrix/route.ts, and small edits in lib/claude.ts and lib/profile.ts. Files I must not touch: Vahid's data files, his other API routes, anyone else's branch.

## Still open (owner decisions, defaults in brackets)

- Q7: which five companies are the official test set, and who checks the profiles against the real sites [the five already run, Hugo and Christoph check].
- Q8: who reviews, since the author never reviews their own work [Codex for code, Kiro for legal].
- Opening the issue that tags Vahid about the reader and the model results [after the matrix works].
- A Jina key is optional. Without it the free reader limits apply [no key for now].
