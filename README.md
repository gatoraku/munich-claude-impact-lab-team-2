# Win public contracts you can't win alone

**We show small companies which public tenders and grants may fit, what is missing, and who has a public record of it.**

Team 2 at the Claude Impact Lab Munich, 10 December 2026. Working title: _Second Opinion_ (not final).

![Earlier winners of a tender, and companies that won similar contracts](docs/images/partners.png)

## Problem

Small companies miss public contracts and grants they could win:

- **Finding and checking takes too long.** The rules sit in long German documents.
- **One missing reference is enough to drop out,** and nobody tells you who could fill the gap.
- **Public offices lose too.** In our sample of German IT contracts, 35% of lots with a known number of bids got only one.

## What we built

### For companies

1. **Enter your company** and what you are looking for.
2. **See what fits:** open tenders and grants, usually in about 12 seconds. For the programmes we researched, also how much a grant pays.
3. **See what is missing:** each requirement with the official sentence behind it. Answer yes or no, and the result changes.
4. **See who won before,** and how many bids there were.
5. **See who you could win it with:** companies that won similar public contracts, with links to the official notices.
6. **Improve and apply:** a coach suggests what to do first, and you can download an application pack.

### For public offices

An office checks a tender **before** publishing it: which rules may keep small companies away, a fairer version in German, and the law behind it.

![The same tender, checked from the public office's side](docs/images/public-office.png)

### What it can't do

- It gives an estimate, not legal advice. Only the buyer or funding body decides.
- We haven't asked the companies we show. They may bid themselves.
- Tenders are German ones and those of EU institutions. Other countries' tenders and national grants are not covered yet.

## Demo

Everything is live, without slides. Start the app as described in [Run it](#run-it), then open <http://localhost:3000/demo>.

1. Click **AWARE7 GmbH**, a security company looking for penetration-testing contracts.
2. Open the Bundesbank tender at the top. See what it asks for and who won before.
3. Answer **No** to the English-language reference. Companies with a public record of similar work appear.
4. Switch to **For public offices** and open the same tender from the other side.

**On a phone:** open <http://localhost:3000/phone> to use the app inside a phone. Once the site is online, Safari's **Add to Home Screen** puts it on an iPhone with its own icon.

Saved results work without wifi and without an API key. "Check live" runs the real check.

## How we built it with Claude

- **Claude Code** wrote the code, with several agents building separate parts at the same time and others reviewing them.
- **Claude Opus 5.5** reads the company's website, picks fitting tenders and grants, and compares the requirements.
- **Plain code does what must be exact.** It drops every quote that isn't in the official text, works out the result, and adds company names and links from official notices.

## Data

| What | How much | Source |
|---|---|---|
| Grants | 1,309 German programmes, 222 open EU calls, 54 calls run by EU-funded projects | Förderdatenbank, EU Funding & Tenders Portal |
| Open tenders | 351 German ones plus live search, and 101 of EU institutions | TED, oeffentlichevergabe.de, EU Funding & Tenders Portal |
| Past winners | 5,000 award notices for German IT contracts | TED |
| Grant amounts and status | 38 key programmes | Researched by our team |

Saved on 10 December 2026. Terms and credits are in [`data/README.md`](data/README.md).

## What's next

From a search tool to a place where small companies win public contracts **together**:

1. **Companies join,** so others can find and contact them. Today we only show public records.
2. **Teams report whether they won and why.** Public data names winners, not the reasons others lost.
3. **Public offices learn from results:** do fairer rules really bring more bids?
4. **More of Europe,** starting with other countries' tenders.

## Run it

You need [Bun](https://bun.sh). There is no database to set up: the data is in `data/`.

```bash
git clone https://github.com/gatoraku/munich-claude-impact-lab-team-2.git
cd munich-claude-impact-lab-team-2
cp .env.example .env   # add your Claude API key for live checks, never commit it
bun install
bun run dev
```

| Command | What it does |
|---|---|
| `bun test` | Runs the tests |
| `bun run typecheck` | Checks the types |
| `bun run data` | Refreshes tenders and past winners |
| `bun run data:grants` | Refreshes grants and the EU sources |
| `bun run data:examples` | Saves the demo results again. Needs the API key |

## Find your way around

| Folder | What is in it |
|---|---|
| [`app/`](app) | The pages (`/demo`, `/buyer`, `/phone`) and the API |
| [`lib/`](lib/README.md) | The logic, one file per job, with tests next to it |
| [`data/`](data/README.md) | All data as JSON, with sources and terms |
| [`docs/`](docs/README.md) | API guide, funding logic and our research |
| [`scripts/`](scripts) | Download the data and save the demo results |

## Team

| Name | Role |
|---|---|
| Christoph | Producer / problem framing |
| Vahid | Data / backend |
| Hugo | Generalist / AI transformation |
| Karolina | _tbd_ |

## Licence

[MIT](LICENSE). All code was written on the day of the event by Team 2. The licence covers our code, not the data.
