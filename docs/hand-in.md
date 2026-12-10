# Hand-in checklist

_Kiro, 10 Dec 2026, on branch `build/hand-in` cut from `build/matrix-flow` at db4f3d2. Re-run the last three rows after the redesign and the README are merged._

**The repo link is due at 16:45:** <https://github.com/gatoraku/munich-claude-impact-lab-team-2>

| Check | Result | How I checked |
|---|---|---|
| Repo is public | Yes | Unauthenticated `GET api.github.com/repos/gatoraku/munich-claude-impact-lab-team-2` returns 200 with `private: false`, `visibility: public`. |
| MIT licence present | Yes | `LICENSE` starts "MIT License", copyright Team 2 (Christoph, Vahid, Hugo, Karolina). GitHub detects `MIT`. |
| No `.env` committed | Yes | `git ls-files` finds one env file: `.env.example`. Across all refs, the history never added any other `.env*` file. `.gitignore` covers `.env` and `.env.*`. |
| No keys in the repo | 0 found | Pattern search for Anthropic, OpenRouter, Jina, AWS, GitHub, Slack, Google keys and private-key blocks: 0 matches in the `HEAD` tree, 0 in `origin/main`, 0 distinct matches in the full history of all refs. Also 0 tracked lines of the form `…API_KEY=<value>`. Counts only; no values were printed. |
| README sections present | Yes, on both branches | `main` and this branch have: Problem, What we built, Demo, How we built it with Claude, Data, What's next, Run it, Find your way around, Team, Licence. The content update is task 3, not done yet. |
| `.env.example` up to date | Yes for this branch | Every `process.env.*` read in `lib/`, `app/` and `scripts/` is listed, except `DEBUG`, which only one data script reads (`scripts/fetch-grants.ts`). See the merge note below. |
| Demo works from the saved examples, without keys | Yes for this branch | `next dev` with `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`, `JINA_API_KEY` and `LLM_PROVIDER` unset, and no `.env` file: `/`, `/demo`, `/buyer`, `/phone` and `/api/examples` all return 200. `/api/examples` returns the saved AWARE7 GmbH, Hallo Welt! GmbH and DataKustik GmbH results with profile, matches and grants, read from `data/examples.json`. "Show the saved result" on `/demo` and the saved buyer checks on `/buyer` render from those files without calling a model. I did not cut the network, so "offline" means "no key and no model call on this path", not tested with Wi-Fi off. |

## To watch when merging

- **`.env.example` will conflict.** `main` lists `JOIN_CLOSED`, `COMPANIES_FILE` and `CALLS_FILE` and lacks the five model and reader variables. The Muse branch drops `CLAUDE_CALLS_PER_DAY`, which this branch still reads. The merged file needs the union of what the merged code reads.
- **`main` stores data on the server.** `main` is 85 commits ahead of this branch and saves company profiles and calls to `data/local/companies.json` and `data/local/calls.json` (`lib/registry.ts`, `lib/calls.ts`). Merging `main` for the README brings that code in. Then the privacy note "nothing stored on our server" is false for those routes, and docs/legal-read.md, part (c), and the Imprint page need a line on it.
- **Screenshots for the README** are only on the Muse branch so far (`docs/ui-notes/*.png`).
- **Model text with "eligible"** is in 8 model-written strings of the Muse saved examples. See docs/legal-read.md, part (d).
