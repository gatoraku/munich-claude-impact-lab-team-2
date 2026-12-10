# 🎬 Demo script: one tender, both sides

_For issue #89, 10 Dec 2026. Based on Christoph's draft. Live site: https://grantmax.vercel.app. Everything below is in the saved AWARE7 result. If a live run shows something else, say what it shows._

**The story:** a small IT security company finds a Bundesbank contract. One rule is in its way, so it asks the office to open it up. Then we look at the same tender from the Bundesbank's side.

## ✅ Before you go on stage

- [ ] Tab 1: https://grantmax.vercel.app, start page (load it once, so the intro has already played)
- [ ] Tab 2: **Saved result** for aware7.de, with the Bundesbank row already open
- [ ] Tab 3: https://grantmax.vercel.app/buyer?tender=826634-2026#rules
- [ ] Tab 4: Claude with GrantMax, with the answer to this already on screen: "For tender 826634-2026 we have no project in English. Can we ask the office if there is another way? Show me the question in German."
- [ ] The same pages on localhost and a recording, in case the wifi fails
- [ ] Browser zoom at 125 %, laptop on power, notifications off

## 🎤 The script (2 minutes)

| Time | On screen | Say |
|---|---|---|
| **0:00** | Tab 1 | "In our data, 35% of IT contracts got only one bid. Small companies stay away, because the rules are long, and one missing proof is enough to lose. GrantMax changes that." |
| **0:15** | Type **aware7.de**, click **Read the website** | "AWARE7 is a small IT security company. We enter only the website. Claude reads it and drafts the profile." |
| **0:30** | Tab 2, the table | "Grants and tenders in one table. A question mark is never a pass. First row: the research tax credit. A legal entitlement, even without profit. If they did R&D in 2022, that claim ends on **31 December**." |
| **0:45** | The open Bundesbank row, the tick | "And here: the Bundesbank needs penetration tests. One point is proven, because AWARE7 has won such contracts before. The rest is still to confirm. Behind every point is the official sentence, and our code drops any quote that isn't really there." |
| **1:05** | **Ask the office**, click **One reference in English** | "One rule asks for a project done in English. Most small companies give up here. But bidders may ask the office. One click, and GrantMax writes the question in German, with a fairer rule." |
| **1:25** | **See the office's side** (or tab 3) | "And this is the same tender from the Bundesbank's side. Before an office publishes, it sees which rules keep small companies away. Fairer rules can mean more bids." |
| **1:40** | Tab 4 | "It also works inside Claude: the same tender, the same question, in one sentence. Two commands install it from our open repository. It never sends anything." |
| **1:50** | Tab 1 or the poster | "Built today with Claude Code. Free, public and open source. Scan the code and try your own company. Thank you." |

**Too long?** Leave out the sentence about the tax credit first, then tab 4.

## 🎯 Keep exact

- Say **"may fit"** and **"estimate"**, never "you are eligible" or "you qualify". Only the office or the funding body decides.
- Say **"we found no other"**, never "first" or "only".
- "35%" means IT lots in our sample where the number of bids is known (6,650 lots, checked 10 Dec; other fields 23%).
- The tax credit row says **"To confirm"** for AWARE7, so say "may be worth a claim", never that AWARE7 gets it. The 31 December date is not on screen in the saved result: say it, don't point at it. The claim also needs the certificate from the BSFZ first.
- AWARE7 and the Bundesbank are examples from public data. Nobody there asked for this check, and we sent them nothing.
- We suggest fairer rules. We don't say that a rule is unlawful.

## 🆘 If something breaks

| Problem | Do this, and keep talking |
|---|---|
| The live check is slow | Go to tab 2: "Here is the result from earlier today." |
| The page doesn't load | Use localhost, or play the recording |
| A judge names their own company | "Let's try it." It takes about 20 seconds |

## ❓ Likely questions

| Question | Answer |
|---|---|
| "How do you know Claude isn't making things up?" | "Claude has to quote the official text for every point. Our code drops each quote that isn't really there." |
| "Who pays for it?" | "It's free for everyone and the code is open. We see it as a public service." |
| "Others do this for €39 a month. Why you?" | "They cover more. We found no German federal or state grants in their sources. That is where we start, with the official text behind every point, and with both sides." |
| "Is a question to the office really allowed?" | "Yes, it's a normal step in German procurement. The company sends it itself, before the deadline." |
| "How do you stop fake offices?" | "New sign-ups are closed today. Next are verified office accounts." |
| "Does the list of fitting companies treat bidders equally?" | Short: "Offices may explore the market before a tender, and the tender stays open to everyone. We contact no one." Funding expert: "Offices may explore the market before they publish (§ 28 VgV). The tender stays open to everyone and must treat all bidders equally (§ 97(2) GWB). We contact no one, and an office must not give anyone an advantage from it (§ 7 VgV). A lawyer should check it before real use." |
| "How do you know AWARE7 can claim the tax credit?" | "We don't decide that. We show the legal conditions and the official text. The certificate office (BSFZ) and the tax office decide." |
| "Why open source?" | "Public contracts are paid with public money, so the tool should be open too. A city or a chamber can run its own copy, and anyone can install our plugin in Claude Code." |
| "Can it help with the application itself?" | Open **Score** and click the first example: "Like a CV check. This draft gets 40 of 100. Three fixes bring it to 90, and each one shows the official sentence. It's not a winning chance." |
| "What does one check cost?" | "About 25 cents and 15 seconds. The search in our database costs nothing: code picks up to 80 tenders, and Claude reads only the best ones in full." |
| "Is this legal advice?" | "No. It's an estimate with sources." |
| "Have real companies used it?" | Say only what is true: "Our funding expert tested it and found mistakes, and we fixed them today. Company tests are next." |

## 🕒 Still to do

- [ ] **Who speaks, who clicks?**
- [ ] Two rehearsals with a timer, and one recording
