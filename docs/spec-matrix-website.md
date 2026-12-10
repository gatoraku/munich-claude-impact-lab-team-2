# Spec: the matrix website (URL to profile to grant and tender table)

Status: draft for the plan gate. Owner: Hugo. Branch: build/matrix-flow, draft PR #24. This spec follows the how-hugo-works loop: shape, plan, gate, build, review, ship. Plan and owner decisions: docs/plan-matrix-flow.md. Scraper findings: issue #23.

## Problem

A founder or advisor wants to know which grants and public tenders a company may be able to get, and why, without reading 1,500 programmes. Vahid's backend can already match a profile against the database. There is no screen that takes a website address and shows the answer as one comparable table.

## Non-goals (cut on purpose)

- No accounts, no saved profiles on a server, no database. The profile lives in the browser (Vahid, issue #5).
- No legal or tax conclusion. The table says "possible fit" and points to a professional.
- No application writing. Vahid's /api/pack stays as it is and is not part of this screen.
- No Jev integration. The expert columns have the same shape either way, so it can be added later.
- No scraping of grant sites, no real browser.
- No new scoring model. Scores and eligibility come from Vahid's code.

## Behaviour

Screen 1, start. Fields: website address (required), company name (optional), purpose (picker of Christoph's 9 purposes plus free text), duration in months. Button reads the site and calls POST /api/profile.

Screen 2, review. Shows the profile fields the user can edit: company name, summary, services, technologies, city, country, size, certifications. It also asks Christoph's four mandatory questions: purpose (kept from screen 1), project already started, size and group (partner or linked companies), de-minimis aid received in the last three years. The answers go to Vahid's API as details and goal. Open questions from the profile are shown read-only. Button "Approve and match".

Screen 3, matrix. POST /api/matrix returns rows. One table, grants and tenders together. Controls: view (expert or keyword), type (all, grants, tenders), level (all, EU, federal, state), fit (all, likely, possible, unlikely, unknown), funding type. Rows sort by score, paused programmes last. Each cell shows a check, a question mark, a cross or an info value, with the reason on hover. A row expands to show the original programme or notice text word for word, the source link and the credit line, then our own summary under a clearly separate heading, then the requirement marks with their quotes. The headline uses "possible fit" wording from Vahid's eligibility.

Below the table: the watch list (rows with a warning, for example ZIM, labelled "prepare now") and a short card for the Forschungszulage claim for financial year 2022, due 31 December 2026, with the line that a tax adviser makes the claim. Christoph's 11 recommendations are listed as a collapsed block.

## Data contract

POST /api/matrix takes the same body as /api/grants: {profile, goal?}. It returns {rows: MatrixRow[], notes: string[]}. MatrixRow is defined in lib/matrix.ts. Both views are always filled so the dropdown needs no second call. notes carries plain sentences about anything that fell back.

## Failure modes and what the user sees

- Site cannot be read: the reader falls back to Vahid's reader, then the screen asks for a pasted description. No empty profile is ever shown as if it were real.
- Model call fails or times out for grants: rows come from the keyword matcher, the expert view shows "not checked", and a note says so. Tenders failing add a note, the grants still show.
- No key on the server: same as a model failure, with the keyword view working.
- The profile has no city: region cells show a question mark, never a guess.
- Request limit (20 in 10 minutes, from Vahid's http.ts): the screen shows the server's message.
- Very slow answer: the screen shows progress text and keeps the form values.

## Trust and privacy

- What leaves the server, and to whom: the website address goes to the Jina Reader API (third party). The text of the site, the profile fields the user edits (including summary, references and the answers to the four questions) and the search purpose go to Anthropic's Claude (or to OpenRouter and its model provider when LLM_PROVIDER=openrouter). Screen 1 and screen 2 say this in plain words and tell the user not to enter confidential details. Public sites only.
- Original grant text is CC BY-ND: shown verbatim with source link. Our summary is visibly separate.
- Keys stay in .env and are never printed or committed. The model is Haiku or Sonnet, never Opus.
- Personal data of people (managing directors) is not extracted.

## Named tests

Run with bun test. Existing: lib/matrix.test.ts has five tests (one missing mark makes a cell missing, no marks is never a pass, marks land under the right criterion, paused versus closed status, paused sorts last). To add: lib/reader.test.ts (pickPages picks one page per topic and ignores other hosts; Impressum fallback is tried only when no link was found), a matrix test with a size mismatch (a large company against a "Kleinstunternehmen" grant must be a cross), and a region test (a Berlin company against a Bavaria-only grant must be a cross, unknown state a question mark).

The claim "the table helps a company see where it fits" would be false if, on the five test companies, a person who knows the company finds that the top three rows contain a programme the company clearly cannot use (wrong state, wrong size, wrong sector) on more than one company. That check is done by Hugo and Christoph and written to docs/test-results.md.

## Kill list

Cut for now: sorting by column, saving and sharing a report link, embeds, notifications, the application pack on this screen, per-field confidence editing, the NACE codes, a second reader, a database.

## Tickets and lanes

| Ticket | What | Door | Blast | Acceptance command | Author | Reviewer |
|---|---|---|---|---|---|---|
| T3, T4 | lib/matrix.ts and /api/matrix (done, uncommitted tests extra) | two-way | small | bun test lib/matrix.test.ts and bun run typecheck | Claude owner session | Codex |
| T5 | The three screens in app/page.tsx (own worktree) | two-way | medium | bun run typecheck and a click-through on 3 companies, screenshots | Muse | Codex, then owner |
| T1b | lib/reader.test.ts | two-way | small | bun test lib/reader.test.ts | Claude owner session | Codex |
| T8 | Profile prompt for grants (no ISO 27001 question for a metalworker) | two-way | small | profile call for the metalworker has no ISO question | Claude owner session | Codex |
| T6 | Five-company test and docs/test-results.md | none | small | the file has one row per company, reviewed by Christoph | Claude owner session | Hugo and Christoph |
| T7 | Legal read of the data flow | one-way before a public demo | medium | written verdict | Kiro | Hugo |

Files each lane may touch: Muse only app/page.tsx and files under app/components. Nobody touches Vahid's data files, his other routes or lib/types.ts. Only the owner session merges. Author is never the reviewer.

## Report format (every agent, every report)

Three headings: Ran and saw (with pass counts pasted), Inferred, Not verified. A DONE counts only after git ls-remote shows the commit and the owner session has run the acceptance command.

## Accepted risks and deferred follow-ups

- The keyword fallback casts the keyword matcher's thinner match type to fill the row. Accepted for the demo. Owner: Claude session. Follow-up: a proper adapter once Vahid's two GrantMatch types are merged into one.
- Expert-view columns come from grouping Vahid's free-text requirement marks with regular expressions. A mark can land under the wrong column. Accepted, because the original text and quote are one click away. Owner: Claude session, follow-up: ask Vahid to give marks a category field.
- The 60 second reader and model latency (5 to 14 seconds in our tests, longer for the matrix) is not measured for the matrix yet. Owner: Claude session.
- Public hosting, the Claude key on the host, a shared rate limit and a trusted client identity are Vahid's issue #6. Owner: Vahid. Until then the demo runs from a laptop.
- Jina Reader follows redirects on its own servers. We refuse IP literals and non-public DNS answers before sending a URL, but cannot see where a redirect ends. Accepted for public sites; the risk falls on Jina's network, not ours. Owner: Claude session, follow-up: read Jina's documentation on redirect handling.
- Findings 6 and 7 above stay open until Vahid changes his files.

## Gate record: Codex red-team, 10 Dec 2026, verdict NO-GO on spec at 3d4c43f

Reviewer: Codex (a different model from the author). Review was read-only. Eleven findings, five P1.

| # | Finding | Resolution |
|---|---|---|
| 1 P1 | The demo flow is not built yet | True, it is the build. Opus builds it on build/matrix-ui. Status: in progress |
| 2 P1 | Privacy promise said only public site text goes to a model | Fixed in this spec (Trust and privacy). The screens must say it. Brief to the builder updated |
| 3 P1 | IP literals and redirects reach the reader | Fixed in lib/reader.ts: IP literals and non-public DNS answers are refused before any request, with tests. Redirects inside Jina are not under our control: accepted risk below |
| 4 P1 | One matrix request can make up to 14 model calls, and the rate limit trusts x-forwarded-for | Partly fixed: limit cut to 5 per list, so at most 12 calls. The shared quota and a trusted client identity are in Vahid's lib/http.ts and issue 6: owner Vahid, needed before a public host |
| 5 P1 | Reader reads whole pages and has no total deadline | Fixed in lib/reader.ts: 80,000 byte cap per page, one 40 second deadline, Impressum paths tried at the same time. Route time budget on the target host still to be checked |
| 6 P2 | Valid profiles can exceed the 100,000 character body cap | Not fixed. Vahid's lib/requests.ts and lib/http.ts. Owner Vahid |
| 7 P2 | Failed per-item checks silently remove rows | Not fixed. Needs a change in Vahid's lib/pipeline.ts to report skipped items. Owner Vahid. The screen says "some checks may be missing" whenever the model was used |
| 8 P2 | Empty marks look like "no requirements" | Handled in lib/matrix.ts: no marks always shows "Not checked yet", never a pass |
| 9 P2 | Regex grouping puts marks under misleading columns | Improved: applicant pattern first, "already" no longer means timing, a test with Codex's two examples. Still approximate, so the expert view is labelled "grouped automatically" on screen. Follow-up: a category field on each mark, owner Vahid |
| 10 P2 | "Original text" left out the description | Fixed: summary, description and requirements are all shown |
| 11 P3 | Rendering and links cannot be reviewed yet | Rule added to the builder brief: text only, never raw HTML, links only with http or https |

Round 2: Codex re-reviews after the fixes and the screens exist. Review rounds are capped at two for today, then scope is frozen.

## Open owner decisions

- Who checks the five profiles and top rows against reality (default: Hugo and Christoph).
- Whether the demo uses Haiku or Sonnet (default Sonnet for the matrix, Haiku for the profile if latency allows).
