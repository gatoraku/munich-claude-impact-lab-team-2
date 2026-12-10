# CLAUDE.md – Team 2, Claude Impact Lab Munich

Context for everyone's Claude Code on this repo.

## The event
- Hackathon on 10 Dec 2026. Build 09:30–17:00, repo link due **16:45**, then a 2-minute live demo (no slides).
- This repo must be public, MIT-licensed, and all code must be written today by the team.

## Rules for Claude
- Never commit secrets. Keys live in `.env` (git-ignored); add new variables to `.env.example` with an empty value.
- Prefer the simplest thing that demos live. Working beats elegant; no over-engineering.
- Keep the README sections (Problem, What we built, Demo, How we built it with Claude, What's next) up to date as we go.
- Small, frequent commits with clear messages. Pull before you push; work on short-lived branches or coordinate in the team chat before pushing to `main`.
- Do not copy in code from earlier projects or other repos; build fresh.
- If you add a dependency, add it to the project's dependency file and note how to run things in the README.

## Stack
Next.js (App Router), React and TypeScript, run with Bun. Claude API for reading and matching. Data in `data/` as JSON, no database. API guide: `docs/api.md`. Code map: `lib/README.md`. Documents: `docs/README.md`. Hosting is not decided yet.
