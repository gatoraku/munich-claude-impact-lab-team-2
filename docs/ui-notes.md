# UI notes (build/matrix-ui)

Screenshots of the demo flow (`/?demo=1`, 1360px wide) are in `docs/ui-notes/`:

- 1-start.png: screen 1, website address and privacy text
- 2-review.png: screen 2, editable profile and the four questions
- 3-matrix.png: screen 3, matrix with filters, watch list and Forschungszulage card
- 4-matrix-expanded.png: screen 3 with the paused ZIM row expanded
- 5-keyboard-focus.png: a row opened with the keyboard, focus ring visible

## Outside my lane

- `bun run typecheck` fails on a fresh checkout with TS2882 on `import "./globals.css"` until `next-env.d.ts` exists. `next dev` or `next build` writes that file (it is git-ignored). A fix would be a `"typecheck": "next typegen && tsc --noEmit"` script or running the build first. That is a package.json change, so I left it to the owner session.
