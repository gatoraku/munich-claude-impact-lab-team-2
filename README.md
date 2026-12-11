# ⭐ GrantMax

**Public tenders and grants that may fit your company, with the official text behind every point.**

🏆 **Winning project** at the Claude Impact Lab Munich · Team 2 · 10 December 2026 · 🆓 free to use · 🔓 open source

<a href="https://grantmax.vercel.app"><img src="docs/images/poster.png" alt="GrantMax, Team 2 at the Claude Impact Lab. The QR code opens grantmax.vercel.app" width="300"></a>

![The start page: enter your website or try an example](docs/images/home.png)

| | |
|---|---|
| 🌐 **Website** | [grantmax.vercel.app](https://grantmax.vercel.app) |
| 🔌 **AI connector** | `https://grantmax.vercel.app/api/mcp` |
| 📝 **Application helper** | [Download the skill](https://grantmax.vercel.app/grantmax-application.zip) · [Practice form](https://grantmax.vercel.app/practice-form.html) |
| 🎬 **Demo script** | [`docs/demo.md`](docs/demo.md) |

![Grants and tenders that may fit a company, with every point we checked](docs/images/matrix.png)

## 🎯 Problem

**📄 Tenders:** open to every company, but many small ones never take part.

- ⏳ **Too slow:** the rules sit in long German documents.
- 🚪 **One missing reference is enough to drop out,** and nobody tells you who could fill the gap.
- 🏛️ **Public offices lose too:** in our sample of German contracts, 35% of IT lots with a known number of bids got only one. In the other fields it is 23%.

**💶 Grants:** companies miss money they are entitled to.

- 🧭 **No overview:** the Förderdatenbank alone lists about 2,500 programmes, and you must already know what to search for.
- ⚖️ **A legal question:** the project has to fall under the programme's rule, and usually must not have started before you apply.
- 💎 **The safest money is the least known:** the research tax credit (Forschungszulage) is a legal entitlement for companies taxed in Germany that do R&D, even without profit. Claims for 2022 must reach the tax office by 31 December 2026.
- 🛑 **Programmes stop:** ZIM, the largest R&D programme for small firms, has taken no new applications since July 2026.

## 🛠️ What we built

### 🏢 For companies

1. 🌐 **Enter your website.** Claude drafts a company profile, and you correct it.
2. 🔎 **See what may fit:** grants and tenders in one table, usually in 10 to 20 seconds.
3. ✅ **See why:** each point is met, missing or still open. An open point never counts as a pass.
4. 📜 **See the proof:** the official sentence, in the original language, one click away.
5. 🙋 **Ask the office:** a rule is in your way? Bidders may ask the office before the deadline. Pick the rule, and GrantMax writes the question in German, with a fairer version where we have checked the tender. You can also read it in English, French, Italian or Spanish. You send it yourself.
6. 🎯 **Score your application:** paste your draft at [`/score`](https://grantmax.vercel.app/score), like a CV check. You get a score against the official requirements, what each fix adds, and sentences to fill in. It is not a winning chance.
7. 💬 **Continue in Claude:** the button above your results opens a Claude chat with your company and the best fits already written in.
8. 📥 **Take it with you:** copy or download the result with the next steps.

![A rule is in the way: GrantMax writes the question to the office](docs/images/ask-office.png)

🕸️ **See how we searched:** below the table, a graph shows 2,043 saved programmes by theme, with your fits in blue. Max, our star, shows you where to look first.

🗺️ The [map](https://grantmax.vercel.app/map) shows programmes and tenders by theme and place.

### 🏛️ For public offices

- 🚧 **Check a tender before publishing it:** which rules may keep small companies away?
- ✍️ **Get a fairer version** in German and, for some rules, the related law.
- 🤝 **See who may fit:** companies that joined, then past winners of similar contracts.
- 🖨️ **Download the report.**

![The same tender, checked from the public office's side](docs/images/public-office.png)

### 💬 Inside Claude and ChatGPT

Our **connector** lets an AI app search our tenders and grants for you. Technically it is an **MCP server**: MCP is the open standard that AI apps use to connect to tools and data.

🔌 **Address:** `https://grantmax.vercel.app/api/mcp` · no login, no key

#### 1️⃣ Connect it once

| App | Steps |
|---|---|
| 🟠 **Claude** (web and desktop) | Open **Settings**, then **Connectors**, then **Add custom connector**. Name it `GrantMax`, paste the address and save. In a team account, an owner may have to add it first |
| ⌨️ **Claude Code** | Install our plugin with the two commands below |
| 🟢 **ChatGPT** | Turn on developer mode, then add the address as a new app without login |
| 🧩 **Other MCP apps** | Add a remote server of the type "Streamable HTTP" with the address |

```bash
claude plugin marketplace add https://github.com/gatoraku/munich-claude-impact-lab-team-2.git
```

```bash
claude plugin install grantmax@grantmax
```

The plugin brings the connector and the application helper together, straight from this repository.

#### 2️⃣ Ask in your own words

Open a new chat and check that GrantMax is switched on. Then try:

- 🔎 "Which public tenders fit a company that does penetration testing?"
- 💶 "Which grants fit a bakery in Regensburg that wants to save energy?"
- 📜 "What must a bidder prove for tender 826634-2026, and who won similar contracts?"
- 🙋 "We have no project in English. Ask the office if there is another way."
- 📝 "Help me apply for tender 826634-2026."

It works in German and other languages too.

#### 3️⃣ What Claude can use

| Tool | What it does |
|---|---|
| 🔎 `find_tenders` | Finds open public tenders for a kind of work |
| 📄 `get_tender` | Reads one tender: proof, scoring, past winners |
| 💶 `find_grants` | Finds grants, loans and EU calls for a plan |
| 📄 `get_grant` | Reads one grant: who may apply, conditions, amounts |
| 🙋 `ask_office` | Writes a question to the office about a rule in your way, in five languages. It accepts only quotes that are really in the notice |
| 🧮 `check_application` | Checks your drafted texts against the facts you confirmed |
| 🏢 `find_companies` | Finds companies on the platform |
| 📢 `list_open_calls` | Lists tenders that offices published on the platform |

🔒 **It only reads.** It can't publish, send or submit anything. The code is in [`lib/mcp.ts`](lib/mcp.ts).

🛠️ **Run it yourself:** start the app as in [Run it](#️-run-it) and use `http://localhost:3000/api/mcp`.

### 📝 Help with the application form

Claude suggests, checks and edits the texts for your application, one field at a time.

- 📎 **Proof first:** it reads the official requirements and asks for missing facts.
- 🧮 **Checked by code:** we flag numbers and certificates you never confirmed, open gaps and texts that are too long.
- 🧑‍⚖️ **You decide:** Claude never sends, signs or ticks a legal declaration.

**Set up:** add the connector, then upload the [skill](https://grantmax.vercel.app/grantmax-application.zip) in Claude under Settings, Capabilities, Skills. In Claude Code, the plugin above already has it.

### ⚠️ What it can't do

- ⚖️ It gives an estimate, not legal advice. Only the buyer or funding body decides.
- 📇 We haven't asked the companies we show from public records. They may bid themselves.
- 🔐 There is no login yet. New company profiles and calls are closed on the public site.
- 🧪 Outside IT, we save only a sample of German tenders. The live search finds more, but only on TED.
- 🌍 The UK, the USA and Canada are a beta, in the connector and the API only. We have no grants for Canada, and other EU countries' own tenders and grants are not covered yet.

## 🎬 Demo

Open <https://grantmax.vercel.app>.

1. 🖱️ Click **See result** under aware7.de, a small IT security company.
2. ✅ Open the Bundesbank tender and see each point we checked, then **Show the German original**.
3. 🙋 Scroll to **Ask the office** and pick "One reference in English".
4. 🏛️ Click **See the office's side**: the same tender, and which of its rules keep small companies away.
5. 🌐 Enter your own website for a live check, in about 20 seconds.

The live check needs a Claude API key on the server. If it is switched off on the public site, the saved examples and the map still work, and you can [run it yourself](#️-run-it).

## 🤖 How we built it with Claude

- 👩‍💻 **Claude Code** wrote the code: several agents built separate parts at the same time, others reviewed them.
- 📖 **Claude Sonnet 5.5** reads the website, picks fitting tenders and grants, and compares the requirements.
- 🏷️ **Claude Haiku 5.5** picks the tenders worth a closer look, and gave the German tenders and grants their short English names.
- 🧮 **Plain code does what must be exact:** it drops every quote that isn't in the official text, works out the result, and adds names and links from official notices.
- 🕸️ **The graph** is drawn with the open source library [React Flow](https://reactflow.dev) (`@xyflow/react`).

## 📊 Data

🌍 **5,033 public tenders, 1,866 grants and calls, and 23,414 past contracts** from Germany, the EU, the UK, the US and Canada.

**Germany and the EU**, on the website and in the connector:

| What | How much | Source |
|---|---|---|
| 💶 Grants | 1,309 German programmes, 222 open EU calls, 54 calls run by EU-funded projects | Förderdatenbank, EU Funding & Tenders Portal |
| 📄 Open tenders | 1,685 German ones from all fields, 101 from the EU portal, plus live search | TED, oeffentlichevergabe.de, EU Funding & Tenders Portal |
| 🏅 Past winners | About 13,900 German award notices since 2025 | TED |
| 🔬 Amounts and status | 38 key programmes | Researched by our team |

**Beta, in the connector and the API only:**

| Country | Grants | Open tenders | Source |
|---|---|---|---|
| 🇬🇧 United Kingdom | 168 | 1,569 | Find a Tender, Contracts Finder, GOV.UK |
| 🇺🇸 United States | 167 | 1,000 | SAM.gov, Grants.gov, USAspending.gov |
| 🇨🇦 Canada | – | 678 | CanadaBuys |

📅 Saved on 10 December 2026. Terms and credits: [`data/README.md`](data/README.md).

## 💚 Why open source

Public contracts are paid with public money. The tool that explains them should be open too.

- 🔍 **Check us:** every rule we apply is in the code. We show the official sentence behind each point.
- 🔌 **Use the parts:** the connector works in any MCP app, the plugin installs with two commands, and the office check can run on its own.
- 🏙️ **Make it yours:** a city, a chamber of commerce or another country can run its own copy. Put your tenders and grants as JSON in `data/`, add a Claude API key, and start it. No database needed.
- 🤝 **Improve it:** found a wrong result? Open an issue with the link to the notice.

The code is MIT-licensed. The data keeps the licences of its sources, see [Data](#-data).

## 🚀 What's next

1. 🔑 **Accounts and a database,** with verified companies and public offices.
2. 🏁 **Learn from results:** who applied, who won, and why.
3. 📈 **Show the effect:** do fairer rules really bring more bids?
4. 🌍 **More of Europe,** starting with other countries' tenders.

## ▶️ Run it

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
| `CLAUDE_MODEL=claude-haiku-5-5 bun scripts/english-names.ts` | Gives new German tenders and grants a short English name. Needs the API key |
| `bun run test:company` | Follows one company through the whole app, live: search, partners, coach, joining, and being found by an office. Start the app first. Costs about 1 dollar |
| `bun run data:examples` | Saves all demo results again. Needs the API key. For one company: `bun scripts/save-examples.ts <website>` |

## 🧭 Find your way around

| Folder | What is in it |
|---|---|
| [`app/`](app) | The pages (`/`, `/score`, `/map`, `/calls`, `/join`, `/buyer`) and the API |
| [`lib/`](lib/README.md) | The logic, one file per job, with tests next to it |
| [`data/`](data/README.md) | All data as JSON, with sources and terms |
| [`docs/`](docs/README.md) | API guide, funding logic and our research |
| [`scripts/`](scripts) | Download the data and save the demo results |
| [`plugin/`](plugin) | The plugin for Claude Code: our connector and the skill that helps with application forms |

## 👥 Team

| Name | Role |
|---|---|
| Christoph | Producer / problem framing |
| Vahid | Data / backend |
| Hugo | Generalist / AI transformation |
| Karolina | Company facts, map |
| Bhavya | Funding research |

## 📄 Licence

[MIT](LICENSE). All code was written on the day of the event by Team 2. The licence covers our code, not the data.
