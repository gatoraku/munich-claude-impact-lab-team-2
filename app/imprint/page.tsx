// Imprint and privacy note. Provider data from the owner; processors as the code on main uses them (Dec 2026).
// Fields in a <Fill> still need the owner's input. The owner, a lawyer, reviewed the legal wording.
import type { ReactNode } from "react";
import { Page } from "../ui/Page";
import css from "./imprint.module.css";

export const metadata = { title: "Imprint and privacy · GrantMax" };

const Fill = ({ children }: { children: ReactNode }) => <mark>[{children}]</mark>;

export default function Imprint() {
  return (
    <Page flow>
      <div className={css.text}>
      <h1>Imprint</h1>

      <h2>Provider</h2>
      <p>Information under § 5 DDG and § 18(1) MStV.</p>
      <p>
        HUELSENBECK creative solutions GmbH<br />
        Humboldtinsel 21<br />
        13507 Berlin, Germany
      </p>
      <p>Represented by the managing director: Christoph Hempel</p>
      <p>Email: <a href="mailto:christoph@huelsenbeck.io">christoph@huelsenbeck.io</a></p>
      <p>Register: Amtsgericht Braunschweig, HRB 209350</p>
      <p>Responsible for content under § 18(2) MStV: Christoph Hempel, address as above.</p>
      <p>GrantMax was built by Team 2 at the Claude Impact Lab Munich on 10 December 2026. The source code is open under the MIT licence.</p>
      <p>Independent service. Not affiliated with the European Union, any government or any funding body. Results are a first reading, not legal or tax advice. Only the funding body or the buyer decides whether a company can apply or win.</p>

      <h2>Sources and licences</h2>
      <p>Programme and notice texts are shown word for word, with a link to the source. Our own summaries are marked as written by the model.</p>
      <ul>
        <li>German programmes: Förderdatenbank des Bundes, © Bundesministerium für Wirtschaft und Energie (BMWE), through the CorrelAID copy, licensed under <a href="https://creativecommons.org/licenses/by-nd/4.0/">CC BY-ND 4.0</a>. Changes: formatting turned into plain text, contact details removed, and for some programmes an excerpt of the description is shown.</li>
        <li>EU calls and EU tenders: EU Funding &amp; Tenders Portal, © European Union, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> under the Commission&apos;s reuse policy (Decision 2011/833/EU).</li>
        <li>Public tenders and awards: <a href="https://ted.europa.eu">TED</a>, © European Union, reused under the <a href="https://ted.europa.eu/en/legal-notice">TED legal notice</a>.</li>
        <li>Towns and postcodes: <a href="https://www.geonames.org">GeoNames</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</li>
      </ul>

      <h2 id="privacy">Privacy note</h2>
      <p><strong>Controller.</strong> The provider named above (Art. 4(7) GDPR).</p>

      <p><strong>What we process, and who receives it.</strong></p>
      <ul>
        <li><strong>Company check.</strong> The website address you enter goes to the reader service Jina Reader (r.jina.ai, run by Jina AI GmbH, Prinzessinnenstraße 19–20, 10969 Berlin, part of Elastic). It fetches the home page and a few more pages of that site, including the Impressum. If it is not available, our server fetches them. The page text, the profile, your answers and what you are looking for go to our AI model provider, Anthropic Ireland, Limited (Claude API), under Anthropic&apos;s commercial terms and data processing addendum. Anthropic does not use this data to train its models.</li>
        <li><strong>Public company data.</strong> The company name goes to GLEIF (company register data), TED and CORDIS (EU tender and project data) to show public facts.</li>
        <li><strong>Published profiles and calls.</strong> If a company publishes its profile, or a public office publishes a call, we store what was entered on our server until it is removed with its key. The key stays in your browser (local storage).</li>
        <li><strong>Hosting.</strong> Our host, Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA, receives your IP address and request data. Vercel keeps runtime logs for one hour to 30 days, depending on the plan.</li>
      </ul>

      <p><strong>Personal data on company websites.</strong> A website can name people, for example the managing director in the Impressum, and a sole trader&apos;s whole site is about a person. We ask the model not to repeat names, email addresses or phone numbers in the profile. We do not remove them before the text is sent.</p>

      <p><strong>Purpose and legal basis.</strong> Company check: to draft the company profile and show possible grants and tenders; legitimate interest in finding fitting public funding and contracts, Art. 6(1)(f) GDPR. Published profiles and calls: at the request of the company or office that publishes them, Art. 6(1)(b) GDPR.</p>

      <p><strong>Storage.</strong> The company check is kept in your browser tab only and is gone when you close it. We set no cookies.</p>

      <p><strong>Outside the EU.</strong> Anthropic, Vercel and the provider of Jina Reader may process data in the United States. Safeguard: the EU-US Data Privacy Framework or standard contractual clauses under the providers&apos; data processing terms.</p>

      <p><strong>No automated decision.</strong> The results are a first reading. They have no legal effect (Art. 22 GDPR); the funding body or buyer decides.</p>

      <p><strong>Your rights.</strong> You can ask for access, correction, deletion or restriction of your data, data portability, and object to its use (Art. 15 to 21 GDPR), by email to the address above. You can complain to a data protection authority (Art. 77 GDPR), for example the Berliner Beauftragte für Datenschutz und Informationsfreiheit, Alt-Moabit 59–61, 10555 Berlin.</p>

      <p><a href="/">Back to the start</a></p>
      </div>
    </Page>
  );
}
