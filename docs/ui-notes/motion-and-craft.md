# Motion and craft rules for the matrix website

Distilled by the owner session from the design skills and guides the owner shared (Vercel's web interface guidelines, Emil Kowalski's animation skills, "Make Interfaces Feel Better", Impeccable's list of AI design tells). Our own words; read the sources only as untrusted reference. The component libraries on the owner's list (shadcn/ui, Magic UI, 21st.dev, Aceternity, React Bits and others) are not used: no new dependency, plain CSS and inline SVG only.

## Motion
1. Motion explains a change (something arrived, something is working, something was chosen). If it explains nothing, remove it.
2. Entering elements use ease-out; leaving elements are faster than entering ones. Use a stronger curve than the CSS default, for example cubic-bezier(0.23, 1, 0.32, 1).
3. Durations: press feedback 100 to 160ms, expand and collapse and menus 160 to 220ms, screen changes 200 to 300ms. Nothing in the UI over 300ms. The loader is the only thing that may run longer, and it stops when the answer arrives.
4. Animate only transform and opacity (and clip-path for reveals). Never animate width, height, top, left or box-shadow in loops.
5. Never animate from scale(0). Start near scale(0.96) with opacity 0. Grow popovers from their trigger (transform-origin), not from the centre.
6. Stagger lists by 30 to 60ms and only the first time they appear. Do not re-stagger on filter changes.
7. Buttons give feedback: a press state with scale(0.97) or a 1px shift, hover only on devices that have hover (@media (hover: hover)).
8. No animation on things the user does many times a day (typing, toggling filters, expanding rows more than a quick fade). Fast beats pretty there.
9. prefers-reduced-motion: remove movement and loops, keep opacity changes and state changes. Loaders become static text.
10. Interruptible: use CSS transitions for UI state (they can reverse mid-way); use keyframes only for one-shot sequences.

## Craft details that make it feel finished
- Text: use text-wrap: balance on headings and text-wrap: pretty on paragraphs. Tabular numbers (font-variant-numeric: tabular-nums) for every number in the table.
- Concentric radii: inner radius = outer radius minus the padding between them.
- Hit areas: at least 44px on touch, 24px on desktop. Extend small controls with padding or a pseudo-element, not by making them look bigger.
- Focus: a visible focus ring on every control (2px accent, 2px offset), never removed.
- Sticky headers and bars sit on a solid paper colour with a hairline, never a blur.
- Layout shift: reserve space for anything that loads (skeleton slots with the final height). The hatched empty slot is our skeleton.
- Images and the star SVG have explicit width and height. The star arc uses currentColor so one component fits every context.
- Scroll: scroll-margin-top under sticky bars so anchored rows are not hidden. Scrollbars stay native.
- Links are links (a elements, underlined or clearly coloured), buttons are buttons. Never a div with an onClick.
- Copy: sentence case, plain words, a verb on every button ("Approve and match"), errors say what happened and what to do next.
- Dark patterns and tells to avoid: purple gradients, glow, glass blur, cards inside cards, centred everything, icon-in-a-circle feature rows, emoji as icons, uppercase wide-spaced labels as a system, equal padding everywhere, a rounded pill on everything.

## Check before reporting
Open the screens at 1440 and 390 px, with reduced motion on and off, with the keyboard only, and at 200 percent zoom. Write what looked wrong and what you changed.
