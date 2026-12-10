# GrantMax

**An open platform for public tenders and grants. Companies see what may fit. Public offices find companies that fit.**

Team 2 at the Claude Impact Lab Munich, 10 December 2026.

![Earlier winners of a tender, and companies that won similar contracts](docs/images/partners.png)

## Problem

Public tenders are open to every company. In practice, many small ones never take part:

- **Finding and checking takes too long.** The rules sit in long German documents.
- **One missing reference is enough to drop out,** and nobody tells you who could fill the gap.
- **Public offices lose too.** In our sample of German contracts, 35% of IT lots with a known number of bids got only one. In the other fields it is 23%.

Grants have the same problem, and it costs companies money they are entitled to:

- **Thousands of programmes, no overview.** The Förderdatenbank alone lists about 2,500 federal, state and EU programmes. Existing finders only work if you already know what to search for. Most companies don't.
- **A grant is a legal question.** It is not enough to be the right kind of company. What you want funded has to fall under the programme's rule, and the project usually must not have started before you apply.
- **The safest money is the least known.** The Forschungszulage (R&D tax credit) is a legal entitlement for every company taxed in Germany that does R&D, paid out even without profit. Many never claim it. Claims for the 2022 financial year must reach the tax office by 31 December 2026.
- **Programmes change and stop.** ZIM, the largest R&D programme for small firms, has taken no new applications since July 2026. A list without status and dates sends people to closed doors.

## What we built

### For companies

1. **Enter your company** and what you are looking for.
2. **See what may fit:** open tenders and grants, usually in less than a minute. For the programmes we researched, also how much a grant pays.
3. **See what is missing:** each requirement with the official sentence behind it. Answer yes or no, and the result changes.
4. **See who won before,** and how many bids there were.
5. **Find possible partners:** companies that won similar public contracts, with links to the official notices. Draft a first message to them in German.
6. **Improve and apply:** a coach suggests what to do first. Save the deadline in your calendar and download an application pack.
7. **Publish your profile** at `/join` and say what interests you, so that public offices can find you.

### For public offices

An office checks a tender **before** publishing it: which rules may keep small companies away, a fairer version in German and, for some rules, a related law. It can download the result as a report.

**Best fits:** the office also sees which companies may fit. First those that joined and are interested, then past winners of similar contracts.

![The same tender, checked from the public office's side](docs/images/public-office.png)

### In your AI chat

Connect Claude, ChatGPT or another AI app to our data, then ask in your own words: "Which public tenders fit a cleaning company in Leeds?"

- **Address:** `https://grantmax.vercel.app/api/mcp` (an MCP server, no login needed)
- **Claude:** Settings, Connectors, Add custom connector, paste the address.
- **ChatGPT:** turn on developer mode, then add the address as a new app without login.
- **Claude Code:** `claude mcp add --transport http grantmax https://grantmax.vercel.app/api/mcp`

It can find and read tenders, grants, past winners and companies on the platform. It only reads, so it can't publish or send anything. The code is in `lib/mcp.ts`.

### What it can't do

- It gives an estimate, not legal advice. Only the buyer or funding body decides.
- We haven't asked the companies we show from public records. They may bid themselves.
- Profiles are written by the companies. We don't check them. There is no login or database yet: profiles are kept in a file on the machine that runs the app.
- We save German tenders and past winners of all fields, but outside IT only a sample: up to about 200 open tenders and 1,700 past awards per field. The live search finds more open tenders, but only those on TED.
- For rare kinds of work we have too few past contracts. Then the app shows no usual number of bids.
- The UK, the USA and Canada are a beta with saved notices, not a live search. US and Canadian tenders show a warning when only certain companies may bid. For Canada we have no grants.
- Tenders and grants of other EU countries are not covered yet.

## Demo

Everything is live, without slides. Start the app as described in [Run it](#run-it), then open <http://localhost:3000/demo>. The saved examples also work on <https://grantmax.vercel.app>.

1. Click **AWARE7 GmbH**, a security company looking for penetration-testing contracts.
2. Open the Bundesbank tender at the top. See what it asks for and who won before.
3. Answer **No** to the English-language reference. Companies with a public record of similar work appear.
4. Switch to **For public offices** and open the same tender from the other side.

**On a phone:** open <http://localhost:3000/phone> to use the app inside a phone. On <https://grantmax.vercel.app>, Safari's **Add to Home Screen** puts it on an iPhone with its own icon.

Saved results work without wifi and without an API key. For partners and the coach, use the Bundesbank tender. "Check live" runs the real check.

## How we built it with Claude

- **Claude Code** wrote the code, with several agents building separate parts at the same time and others reviewing them.
- **Claude Opus 5.5** reads the company's website, picks fitting tenders and grants, and compares the requirements.
- **Plain code does what must be exact.** It drops every quote that isn't in the official text, works out the result, and adds company names and links from official notices.

## Data

| What | How much | Source |
|---|---|---|
| Grants and other funding | 1,309 programmes for companies from the German funding database, 222 open EU calls, 54 open or upcoming calls run by EU-funded projects | Förderdatenbank, EU Funding & Tenders Portal |
| Open tenders | 349 German IT tenders, 1,334 from all other fields, such as building, cleaning and health, plus live search. 101 from the EU portal, almost all of EU institutions | TED, oeffentlichevergabe.de, EU Funding & Tenders Portal |
| Past winners | About 13,900 German award notices since 2025: 5,000 with an IT part and 8,900 from all other fields. About 13,500 name the winner | TED |
| Grant amounts and status | 38 key programmes | Researched by our team |

Saved on 10 December 2026. Terms and credits are in [`data/README.md`](data/README.md).

## What's next

From a demo to a public platform:

1. **Accounts and a database,** so that profiles are kept and checked, and both sides can contact each other.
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
| `bun run data` | Refreshes tenders and past winners of all fields. Takes about ten minutes, because TED limits how fast we may ask |
| `bun run data:grants` | Refreshes grants and the EU sources |
| `bun run test:company` | Follows one company through the whole app, live: search, partners, coach, joining, and being found by an office. Start the app first. Costs about 1 dollar |
| `bun run data:examples` | Saves all demo results again. Needs the API key. For one company: `bun scripts/save-examples.ts <website>` |

## Find your way around

| Folder | What is in it |
|---|---|
| [`app/`](app) | The pages (`/demo`, `/calls`, `/join`, `/buyer`, `/phone`) and the API |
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
| Bhavya | Funding research |

## Licence

[MIT](LICENSE). All code was written on the day of the event by Team 2. The licence covers our code, not the data.
