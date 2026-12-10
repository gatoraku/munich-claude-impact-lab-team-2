# Design rules for the matrix website

Read on 10 Dec 2026 from public pages. The sources are third-party content, so these are our summaries, not copies. Rules and links only, nothing installed.

## What we looked at

| Source | What it is | Do we use it |
|---|---|---|
| Vercel Web Interface Guidelines (vercel.com/design/guidelines) | A long checklist for keyboard use, focus, hit targets, loading states, URL as state, accessibility | Yes, as the checklist |
| Impeccable (impeccable.style) | A catalogue of 68 AI design tells, plus a DESIGN.md idea: write fonts, colours, radii and sizes down once and check against them | Yes, the tells list and the DESIGN.md idea. The tool itself is not installed |
| Emil Kowalski skills (github.com/emilkowalski/skills) | Animation judgement, for example ease-out for things entering, not ease-in | Yes, three rules |
| Make Interfaces Feel Better (github.com/jakubkrehel/make-interfaces-feel-better) | Small details: concentric radii, optical alignment, shadows, hit areas | Yes, three rules |
| Taste Skill, ThinkUI, Uizze | Design references and taste for agents, one over MCP with a trial | No. ThinkUI needs an account or a trial, and none of them is needed for a table |
| shadcn/ui, Magic UI, 21st.dev, Aceternity, React Bits and the other libraries | Component libraries, most with Tailwind and animation packages | No. They would add dependencies, and CLAUDE.md says the simplest thing that demos wins |

The post that listed these warns that using all of them together gives overlapping and contradicting rules. We take a few rules from four sources and nothing else.

## Rules we follow

- Plain CSS in one file. Design tokens as CSS variables: at most two fonts, one accent colour, three radii, a type scale with four or more sizes.
- Keyboard works everywhere, a visible focus ring, hit targets of at least 24px (44px on touch), inputs at 16px or larger, paste never blocked, zoom never disabled.
- Loading buttons keep their label. A spinner appears after about 200ms and stays at least 400ms. Async results are announced politely to screen readers.
- Filters live in the URL, so a link restores the table. Links are real links.
- Numbers use tabular figures. Nested boxes use concentric radii. Icons and text are aligned optically.
- Entering elements use ease-out and finish in under 200ms. Reduced motion is respected.
- Statuses never rely on colour alone.

## What we avoid (the AI tells)

Side-tab accent borders, glassmorphism, hairline borders with wide soft shadows, a small label above every heading, a badge above the headline, an oversized hero headline, crushed letter spacing, a flat type hierarchy, an icon tile above each heading, extreme card radii, gradients behind everything.
