# Backend guide for the front end

Two calls, both `POST` with JSON. All types are in [`lib/types.ts`](../lib/types.ts), so import them in your components.

| Step | Call | Send | Get back |
|---|---|---|---|
| 1. Read the company | `/api/profile` | `{ "companyName": "Example GmbH", "url": "example.de" }`, or `"text"` with a description instead of `"url"` | `Profile` |
| 2. Let the user correct it | none | | the edited `Profile` |
| 3. Find tenders | `/api/match` | `{ "profile": { ... }, "goal": { "purpose": "run a cloud platform for a public authority", "durationMonths": 24 } }` | `{ "matches": TenderMatch[] }`, best first, up to 5 |

**Ask the user for:**

1. **Company name** and website, or a short description if there is no website
2. **Purpose:** what they are looking for, in their own words
3. **For how long:** how many months the contract or project should run. Send `null` for no preference.

`goal` is optional. Without it, we match on the company profile alone.

If a call fails, the answer is `{ "error": "..." }` with a non-2xx status. The message is written for users, so you can show it as it is.

## What to show for each match

- **Tender:** `tender.title`, `tender.buyer`, `tender.deadline`, `tender.durationMonths` when known, and a link to `tender.url`
- **Score:** `score` from 0 to 100. `null` means the notice lists no requirements we can check.
- **Requirements:** `marks`, each `met`, `missing` or `ask`, with the `quote` from the notice and our `evidence`
- **Improve your profile:** `tips`, with `impact` high, medium or low
- **Competition:** `competition.competitors` with real past wins, `typicalBids`, `singleBidShare`, and `basis`, which explains the numbers
- **Your chance:** `chance.level` and `chance.reasons`

## Wording that keeps us honest

- Say **"likely competitors"**. They won similar contracts before; we don't know who will bid.
- Say **"estimated chance"**, and show the reasons next to it.
- Link to the official notice, because some requirements are only in the tender documents.

## Run it

```bash
cp .env.example .env   # add your Claude API key, never commit it
bun install
bun run dev
```

`bun run data` refreshes the open tenders and past awards from TED. It needs no key.

Put screens in `app/` and `components/`. The logic lives in `lib/`.
