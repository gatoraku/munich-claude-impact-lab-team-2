# Max: Codex build

## Five builder changes

1. Recolored the body blue with a navy outline; cheeks, lantern window and the softly shaded beam use yellow with navy outlines.
2. Kept Max on cream surfaces, and gave the landing scene its own cream backdrop.
3. Removed the lantern and light beam at 48px and below, including CSS-sized instances.
4. Simplified the 32px face by removing cheek marks, eye glints, thought dots and the oops mark while retaining the expression.
5. Added a visible independence sentence beside Max from the shared `INDEPENDENCE_LINE` brand constant.

The SVG remains decorative (`aria-hidden`), the reduced-motion behavior remains in place, and the design uses one star with no ring or group of stars.

## Size review

Compared with Sonnet's implementation at commit `1bb13e7` (`origin/build/landing`), using the committed Max Lab captures at the same 32px, 96px and 240px columns.

| Size | Codex build | Sonnet build | Preferred |
|---|---|---|---|
| 32px | Cleaner face: no cheeks or eye glints; silhouette stays readable. | Slightly darker, with tiny cheek and eye details still present. | Codex |
| 96px | More depth from the blue shading; the face and lantern remain distinct. | Quieter solid fill, with a crisp outline and less surface detail. | Sonnet |
| 240px | Rounder and more expressive; the gradient gives the star some volume. | Flatter and simpler, with a strong silhouette and clear yellow accents. | Codex |

## Ship decision

Ship Sonnet's implementation overall. Its solid blue body follows option A more literally and its independence line is integrated into the product landing scene. Codex is cleaner at 32px and more dimensional at 240px, but its line currently appears in the lab scene only. Keep the Codex small-size face simplification if the two implementations are combined.
