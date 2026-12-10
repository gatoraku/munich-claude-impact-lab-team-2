# Backend guide for the front end

Two calls, both `POST` with JSON. All types are in [`lib/types.ts`](../lib/types.ts), so import them in your components.

| Step | Call | Send | Get back |
|---|---|---|---|
| 1. Read the company | `/api/profile` | `{ "url": "example.de" }` or `{ "text": "We build..." }` | `Profile` |
| 2. Let the user correct it | none | | the edited `Profile` |
| 3. Find tenders | `/api/match` | `{ "profile": { ... } }` | `{ "matches": TenderMatch[] }`, best first, up to 5 |

If a call fails, the answer is `{ "error": "..." }` with a non-2xx status. The message is written for users, so you can show it as it is.

## What to show for each match

- **Tender:** `tender.title`, `tender.buyer`, `tender.deadline`, and a link to `tender.url`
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
