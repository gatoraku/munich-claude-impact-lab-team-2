# Backend guide for the front end

Four calls, all `POST` with JSON. All types are in [`lib/types.ts`](../lib/types.ts), so import them in your components.

The user gets a quick first look from public data, then a proper check once they tell us more.

| Step | Call | Send | Get back |
|---|---|---|---|
| 1. First look, a few seconds, no Claude | `/api/first-look` | `{ "companyName": "Example GmbH", "purpose": "penetration testing", "durationMonths": 24 }`, optionally `"city"` and `"website"` | `FirstLook`: public facts about the company, up to 5 tenders, up to 5 grants, and `detailsNeeded` |
| 2. Read the company | `/api/profile` | `{ "companyName": "Example GmbH", "url": "example.de" }`, or `"text"` with a description instead of `"url"` | `Profile` |
| 3. Let the user correct it and answer `detailsNeeded` | none | | the `Profile`, with answers in `details: [{ "topic": "References", "detail": "..." }]` |
| 4. Proper check, tenders | `/api/match` | `{ "profile": { ... }, "goal": { "purpose": "penetration testing", "durationMonths": 24 } }` | `{ "matches": TenderMatch[] }`, best first, up to 5 |
| 4. Proper check, grants | `/api/grants` | the same as `/api/match` | `{ "grants": GrantMatch[], "standard", "watchList", "recommendations" }`, best first, up to 5 |

**For the demo:** `GET /api/examples` returns three saved real companies with their results, so the screens work even if the wifi or a source fails. Always show `savedAt`. It also holds the proper checks and, in `history`, earlier winners by tender id. `partners` and `coach` hold saved answers for the first tenders, also by tender id.

Call `/api/match` and `/api/grants` at the same time, so each list appears as soon as it is ready.

**How complete the answer is.** Both answers also carry optional numbers: `checked` (looked at in detail), `weak` (left out because the work is about something else) and `notChecked` (failed or took too long). `partial: true` means something is missing; the server does not keep such an answer, so asking again tries again. `/api/match` adds `live: false` when the live search gave nothing in time and only saved tenders were used. Each `TenderMatch` may carry `timeLeft: { days, note }`, worked out by code, for example "8 days left, 5 required points open".

**Time limits.** Picking tenders may take 4 seconds, then the search order decides. One check may take 9 seconds, then it counts as `notChecked`. A website has 6 seconds to answer.

**Ask the user five things on the start screen:**

| # | Question | Field | Required |
|---|---|---|---|
| 1 | Company name | `companyName` | Yes |
| 2 | What are you looking for? | `purpose` | Yes |
| 3 | Company website | `website` | No, but it gives much better results |
| 4 | City | `city` | No, but many grants depend on the state |
| 5 | For how long, in months? | `durationMonths` | No, send `null` |

`/api/profile` takes the website as `url`, and `/api/match` and `/api/grants` take 2 and 5 as `goal`. Everything else is asked after the first look.

`goal` is optional. Without it, we match on the company profile alone.

If a call fails, the answer is `{ "error": "..." }` with a non-2xx status. The message is written for users, so you can show it as it is.

## Germany, the United Kingdom, the USA or Canada (beta)

Send `"country": "UK"`, `"US"` or `"CA"` with `/api/first-look`, `/api/match` and `/api/grants`. Without it, or with `"DE"`, everything works as before. Use the same country in all three calls. The other calls need nothing new: they see the country from the tender or grant you send.

| What | Outside Germany |
|---|---|
| `country`, `note`, `credit` | Come with the first look, matches and grants. Always show `note` and `credit`. The licence asks for the credit line |
| `live` | Always `false`, because these tenders are a saved list. `checked`, `weak`, `notChecked`, `partial`, `timeLeft` and the time limits work as for Germany |
| `tender.estimatedValue` | `{ "amount": 120000, "currency": "GBP" }` or `null`. Format it with its own currency. `estimatedValueEur` is always `null`, so never print a euro sign |
| `grant.level` | Can also be `"national"` |
| `detailsNeeded[].unit` | `"GBP"` instead of `"EUR"` |
| `standard`, `watchList`, `recommendations` | Always empty. Hide these blocks |
| `/api/history` | Always an empty list with a `note` |
| `/api/coach` | `draft.language` is `"en"`, and `draft.german` holds the English text too. Show one text without a language switch |
| Message to a partner | `german` and `english` are the same English text |

**USA and Canada only:**

| What | Meaning |
|---|---|
| `warning` on a tender, in the first look and in matches | Only certain companies may bid, such as small US firms or suppliers on a list. Show it at the top of the card. The same point is the first entry in `marks`, with the quote. For companies from other countries these tenders come last |
| `tender.estimatedValue` | Always missing. Show "not stated" |
| Grants in Canada | Always empty. Show `note`, which explains why |

An unknown country gives a 422. To empty the results when the user switches, call again with the new country. Saved examples are for Germany only.

**Add a country:** put its files in `data/` with ids that start with its code, such as `us-`, and add one entry to `COUNTRIES` in `lib/countries.ts`.

## What to show in the first look

- **Call it a first look,** and show `note`. It is not a judgement on whether the company qualifies.
- **Company facts:** `company.facts` with their source and `examples` when there are any, and `company.manualChecks` as links. "unknown" is neutral, so don't colour it red.
- **Tenders:** `view` is `strong` when the company has won similar contracts, otherwise `possible`. Show `reasons`.
- **Grants:** `grants[].grant`, with `warning` at the top when there is one. `matched` says why it is shown. Put those with `general: true` in their own group, such as "Useful for most companies".
- **Next step:** turn `detailsNeeded` into a short form. Each question has an `input` type, `options` or a `unit`, and a `why` line. Let the user skip any of them. `askedBy` says how many of the shown tenders ask for it.

## What to show for each match

- **Tender:** `tender.title`, `tender.buyer`, `tender.deadline`, `tender.durationMonths` when known, and a link to `tender.url`
- **Can we apply?** `eligibility.headline` and `eligibility.reason`, first and largest. `eligibility.blocking` lists what stands in the way.
- **Score:** `score` from 0 to 100. `null` means there is nothing to check, or nothing is confirmed yet. Then show `eligibility.reason` instead of a number.
- **Topic:** `fit`, `strong` or `partial`. Weak fits are left out, so the list can have fewer than five, or none.
- **Requirements:** `marks`, each `met`, `missing` or `ask`, with the `quote` from the notice and our `evidence`
- **Improve your profile:** `tips`, with `impact` high, medium or low
- **Competition:** `competition.competitors` with real past wins, `typicalBids`, `singleBidShare`, and `basis`, which explains the numbers
- **Your chance:** `chance.level` and `chance.reasons`

## What to show for each grant

- **Grant:** `grant.title`, `grant.funder`, `grant.deadline` or `grant.deadlineNote`, and a link to `grant.url`
- **Warning:** `warning` at the top, for example when applications are paused
- **Grants only, `money`:** funding `rate` and `max` amount for the programmes our team has researched, with `sourceUrl`. It may be missing. When `confirmed` is false, add "please confirm"
- **Can we apply?** `eligibility`, shown the same way as for tenders
- **Fit:** `score`, `summary`, `marks` and `tips`, as for tenders. There is no competition or chance: we have no such data for grants, and most are judged against the rules, not against other applicants.
- **Standard check:** `standard`, four programmes we check for every company, each `fits`, `does not fit` or `ask`, with the reason
- **Watch list:** `watchList`, paused or upcoming programmes. Show them in their own block as "Prepare now", never as open.
- **Recommendations:** `recommendations`, cards that open up more funding. Put `kind: "urgent"` first.
- **Credit:** `grant.source`. Show programme texts word for word, separate from Claude's explanations (see [`data/README.md`](../data/README.md)).
- Hide keywords that start with `Bereich:`, `Branche:` or `Größe:`. They are database labels.

## Make it feel fast

| Step | Typical time |
|---|---|
| `/api/first-look` | 2 to 3 seconds |
| `/api/profile` | 5 to 6 seconds |
| `/api/match` and `/api/grants`, side by side | 5 to 6 seconds |

- **Start early:** send `/api/profile` together with `/api/first-look`. The same request is answered only once and kept for 30 minutes, so asking again later is instant and free.
- **Don't wait for both lists:** show tenders and grants each as soon as they arrive.
- **Demo companies:** `/api/examples` has their full results, with no waiting.

## Who won it last time

`POST /api/history` with `{ "tender": ... }`, one unchanged tender. You get `{ "rounds": [...], "note" }`: earlier contracts by the same buyer that look similar, with `winners`, `bids` per lot, `valueEur` when published, and a link. It takes 1 to 5 seconds, so call it when the user opens a tender. Many tenders have no earlier round. Always show `note`: the notices name who won, not everyone who applied.

## Partner finder

`POST /api/partners` with `{ "profile", "goal", "match" }`, where `match` is one unchanged tender result. It takes 2 to 6 seconds. Tenders only, not grants.

| Field | What to show |
|---|---|
| `gaps` | Each requirement the company can't show yet, with the official `quote`. `partnerCanHelp` says whether another company could fill it, and `how` says what it would bring |
| `partners` | Up to 6 companies that won similar public contracts. `mayHelpWith` lists the gaps, `proof` links to the official award notices. When `mayCompete` is true, show "may bid itself" |
| `note` | Always show it: nobody was asked, and joint bids have legal limits |

Say "companies with a matching public record", not "partners who are available".

## Company profiles

| Call | What it does |
|---|---|
| `GET /api/companies` | All published profiles, newest first, then our invented examples (`example: true`) |
| `POST /api/companies` | Publishes a profile: `name`, `website`, `city`, `size`, `services`, `about`, `interests`, `references`, `certificates`, `openToPartners`, and `mayPublish: true`. Returns `{ company, key }` |
| `DELETE /api/companies` | Removes it again, with `{ id, key }` |

Profiles are public and written by the companies themselves, so show "not checked by us". Email addresses and phone numbers are refused. A company name can be used once only: a second profile with the same name gets "A company with this name has already joined."

Keep `key` in the browser. It is the only proof that a request comes from this company, and the calls below need it.

## Calls: where both sides meet

An office publishes a call. Companies say "interested". The office sees who, and answers everyone at once. There are no accounts: the office gets a `key` when it publishes, and a company uses the `key` of its profile. Types `Call`, `CallMessage`, `CallStage` and `InterestedCompany` are in [`lib/calls.ts`](../lib/calls.ts).

| Call | Who | Send | Get back |
|---|---|---|---|
| `GET /api/calls` | everyone | | `{ calls: Call[] }`, newest first, then three invented ones (`example: true`) |
| `POST /api/calls` | office | `{ "tenderId", "mayPublish": true }`, or `{ "title", "office", "stage", "text", "deadline", "noticeUrl", "mayPublish": true }` | `{ call, key }` |
| `DELETE /api/calls` | office | `{ "id", "key" }` | `{ "removed": true }` |
| `POST /api/calls/interested` | office | `{ "id", "key" }` | `{ companies: InterestedCompany[], "order": "A to Z" }` |
| `POST /api/calls/message` | office | `{ "id", "key", "text" }`, 10 to 600 characters | `{ messages }`, all answers, oldest first |
| `POST /api/interest` | company | `{ "callId", "companyId", "companyKey", "question" }`, `question` is optional, up to 200 characters | `{ "interested": true }` |
| `DELETE /api/interest` | company | `{ "callId", "companyId", "companyKey" }` | `{ "interested": false }` |
| `POST /api/interest/mine` | company | `{ "companyId", "companyKey" }` | `{ "callIds": [...] }` |

- `stage` is `"market consultation"` or `"published tender"`. `text` needs at least 200 characters. `deadline` is `YYYY-MM-DD` or `null`, `noticeUrl` an `https://` link or `null`.
- With `tenderId` (from `GET /api/buyer-check?q=`), title, office, deadline and link come from the official notice, and `official` is true. Each tender can be published once.
- **Nobody is checked, on any call.** `official` only says that the text comes from an official notice. It does not say who published the call here: anyone can publish a notice from our data, and then sees who is interested and can answer as the office. So every call needs a note about the publisher, also the official ones. Checking offices needs accounts, which we do not have yet.
- `tenderId` is the notice in our data, or `null`. Use it to link a tender card to its call.
- **Who is interested is only for the office.** `GET /api/calls` never says who or how many, because that would tell bidders how much competition to expect.
- **The list is from A to Z,** never by fit. On `/buyer`, mark a company in `joined` as interested when its `id` is in this list.
- **A question goes to the office only. The answer goes to everyone,** without the company's name, and cannot be changed later. So all companies have the same information.
- Email addresses and phone numbers are refused in the office name, the question and the answer. Contact and bids go through `noticeUrl`.
- A company cannot be interested in an invented call. It needs a published profile first.

### What the screen needs

| Where | Text |
|---|---|
| `/buyer`, after the check | Button "Publish on the platform" |
| Publish form | "Market consultation" / "Published tender", "Deadline", "Link to official notice", checkbox "We may publish this" |
| After publishing | "Published. Keep this code." Show `key` once and save it in the browser |
| List of calls (company side) | Heading "Open calls". Labels: "Official text. Publisher not checked." when `official`, otherwise "Not checked by us". "Example" when `example` |
| Call card | Button "I am interested", field "Question to the office", note "The office sees your profile." |
| After the click | "Interest sent to the office", button "Withdraw" |
| No profile yet | "Publish your profile first" with a link to `/join` |
| Answers on the card | Heading "Answers from the office", note "Everyone sees the same answer." |
| Office, own call | Heading "Interested companies", note "A to Z. Not checked.", empty: "Nobody yet." |
| Office, answer | Field "Answer for everyone", button "Answer all companies" |
| `/buyer`, joined list | Badge "Interested in this tender" |

## Buyer check, for public offices

`POST /api/buyer-check` with `{ "tenderId" }`, or `{ "title", "text", "estimatedValueEur" }` for a draft. It takes about 7 seconds. `GET /api/buyer-check?q=cloud` finds open tenders to try, and also returns saved `examples`.

| Field | What to show |
|---|---|
| `summary` | How open the tender is to small companies, in two sentences |
| `hurdles` | Up to 8 rules that may keep small companies away, with the `quote`, a fairer `suggestion`, a German draft (`wordingDe`) and the `law` |
| `alreadyGood` | What already helps small companies |
| `market` | Bids and winners in similar past contracts, and the office's own history. Any part may be null |
| `note` | Always show it: this is a suggestion, not a finding that a rule is unlawful |

### Best fits

`POST /api/buyer-fits` takes the same body and finds companies that may fit. It takes about 5 seconds and is never cached, so a company that just joined shows up.

| Field | What to show |
|---|---|
| `joined` | Real companies first, then examples, each from A to Z; never by fit. `level` can differ between two runs, so show the counts of `fits` and `open` instead. Companies that joined and are interested: what fits, with the tender's `quote` and the company's own line (`wrote`), and what is still open. Mark `example: true` as "Example" |
| `notAsked` | Companies that won similar contracts, from public award notices. A past winner stays here even if a profile uses its name. Say that nobody asked them |
| `problem` | A message when Claude could not check the joined companies, otherwise null |

## Application coach

`POST /api/coach` with `{ "profile", "goal", "match", "question" }`. `match` is one unchanged tender or grant result. `goal` and `question` (up to 500 characters) are optional. It takes 10 to 15 seconds, so call it on a button click.

| Field | What to show |
|---|---|
| `strengths` | `point`: what to put first. `fact`: the profile line behind it |
| `improvements` | Most useful first: `action`, `why`, `effort` (`today`, `this week`, `longer`), `requirement` and `quote`. When `quote` is `null`, show "not stated in the notice" |
| `comparison` | `summary`, `winners` (past winners only, not who will bid now) and `unknowns`. `winners` is empty for grants |
| `draft` | First paragraph in `german` and `english`, with `[placeholders]` to fill in. `null` for the Forschungszulage |
| `answer` | Reply to the question, or `null` |
| `note` | Always show it |

## Application pack

`POST /api/pack` with `{ "profile": { ... }, "goal": { ... }, "match": { ... } }`, where `match` is one unchanged item from `/api/match` or `/api/grants`. You get `{ "filename", "markdown" }`: requirements, a to-do list, documents usually needed and open questions. Build the file download in the browser.

## Wording that keeps us honest

- Say **"likely competitors"**. They won similar contracts before; we don't know who will bid.
- Say **"possible fit"**, never "eligible". Only the buyer or funding body decides, and our legal notes ask for this wording.
- Say **"estimated chance"**, and show the reasons next to it.
- Link to the official notice, because some requirements are only in the tender documents.

## Run it

```bash
cp .env.example .env   # add your Claude API key, never commit it
bun install
bun run dev
```

`bun run data` refreshes the tenders and past awards, and `bun run data:grants` the grants. Neither needs a key.

Put screens in `app/`. The logic lives in `lib/`.
