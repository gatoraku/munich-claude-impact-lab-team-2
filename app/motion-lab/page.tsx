import { WorkingStatus } from "../components/motion/WorkingStatus";
import { ReaderSweep } from "../components/motion/ReaderSweep";
import { FlowLine } from "../components/motion/FlowLine";
import { StarProgress } from "../components/motion/StarProgress";
import { DatabaseMap, type MapProgramme } from "../components/motion/DatabaseMap";

const THEMES = ["Digital & IT", "Research & innovation", "Energy & environment", "Consulting & services", "Training & education", "Founding", "Investment & equipment", "Hiring & staff", "Export & markets", "Other supplies & services"];

// Sample stand-ins for the demo page only, labelled as examples below. Real titles arrive with real data.
const PROGRAMMES: MapProgramme[] = THEMES.flatMap((theme, ti) =>
  Array.from({ length: 30 }, (_, i) => ({ id: `sample-${ti}-${i}`, title: `Example programme ${i + 1} in ${theme} (sample)`, theme })),
);

export default function MotionLabPage() {
  return (
    <main style={{ maxWidth: 1100, width: "100%", boxSizing: "border-box", margin: "0 auto", padding: "24px 16px 64px", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 40 }}>
      <header>
        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-xl)" }}>Motion lab</h1>
        <p style={{ color: "var(--ink-2)" }}>The motion kit on one page. All data on this page is a labelled example; the clock in the first block is real.</p>
      </header>

      <section style={{ minWidth: 0 }} aria-labelledby="ws">
        <h2 id="ws" style={{ fontFamily: "var(--font-serif)" }}>1. WorkingStatus</h2>
        <WorkingStatus steps={["Reading the website", "Understanding the company", "Checking funding programmes"]} current={1} label="Working" />
        <p>Critique: the clock is true and the steps are named, so it never invents progress. Risk: a long third step still looks stuck; the step words, not a bar, carry that wait.</p>
      </section>

      <section style={{ minWidth: 0 }} aria-labelledby="rs">
        <h2 id="rs" style={{ fontFamily: "var(--font-serif)" }}>2. ReaderSweep</h2>
        <ReaderSweep
          text="We build digital platforms for public authorities and hold ISO 27001 certification for our Munich team."
          phrases={[{ text: "digital platforms for public authorities", label: "What it does" }, { text: "ISO 27001", label: "Certification" }, { text: "Munich", label: "Where" }]}
          caption="Example text. Tinted phrases are the phrases the reading found, with a number badge for the field they fill."
        />
        <p>Critique: the sweep explains reading and the tint stays after it passes, so the claim can be checked. A phrase that is not in the text gets no tint and no badge.</p>
      </section>

      <section style={{ minWidth: 0 }} aria-labelledby="fl">
        <h2 id="fl" style={{ fontFamily: "var(--font-serif)" }}>3. FlowLine</h2>
        <FlowLine from="Website" to="Profile" verb="reading the pages" />
        <FlowLine from="Profile" to="Funding database" verb="comparing requirements" />
        <p>Critique: both ends are named and the chip says the verb now, so the pulsing dots never stand for a count. On a narrow screen the ends wrap and the line shrinks.</p>
      </section>

      <section style={{ minWidth: 0 }} aria-labelledby="sp">
        <h2 id="sp" style={{ fontFamily: "var(--font-serif)" }}>4. StarProgress</h2>
        <StarProgress animated label="Checking funding programmes" />
        <StarProgress lit={3} label="Still version: 3 stars lit" />
        <p>Critique: the arc is open and navy on paper, and a text label always sits beside it, so it cannot read as a rating. Under reduced motion the animated version shows all stars lit and still.</p>
      </section>

      <section style={{ minWidth: 0 }} aria-labelledby="dm">
        <h2 id="dm" style={{ fontFamily: "var(--font-serif)" }}>5. DatabaseMap</h2>
        <DatabaseMap programmes={PROGRAMMES} themes={THEMES} matchedThemes={["Digital & IT", "Research & innovation"]} companyLabel="Example company (sample)" />
        <p>Critique: dots group by theme and the company star lands by a matched theme, which shows the shape of the check at a glance. This demo uses sample titles, and the caption states the dots are a sample only, not a live or current programme count.</p>
      </section>
    </main>
  );
}
