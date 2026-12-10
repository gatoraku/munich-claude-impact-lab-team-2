// Imprint and privacy note. Text follows docs/legal-read.md. Everything in a <Fill> is for the owner to fill;
// nothing here is invented. Must be completed and checked by a lawyer before any public host.
import type { ReactNode } from "react";

export const metadata = { title: "Imprint — Funding and tender matrix" };

const Fill = ({ children }: { children: ReactNode }) => <mark>[Owner: {children}]</mark>;

export default function Imprint() {
  return (
    <main className="page imprint">
      <h1 className="page-title">Imprint</h1>
      <p><strong>Draft.</strong> The owner fills the marked fields before any public launch. A lawyer should check this page.</p>

      <h2>Provider</h2>
      <p>Information under § 5 DDG and § 18(1) MStV.</p>
      <p>
        <Fill>full name, or company name and legal form</Fill><br />
        <Fill>street and number</Fill><br />
        <Fill>postcode and town, country</Fill>
      </p>
      <p>Represented by: <Fill>name of the representative, only for a company; otherwise delete this line</Fill></p>
      <p>Email: <Fill>email address</Fill></p>
      <p>Register: <Fill>register court and number, or delete this line</Fill></p>
      <p>VAT ID: <Fill>VAT ID, or delete this line</Fill></p>
      <p>Built by Team 2 at the Claude Impact Lab Munich.</p>
      <p>Independent service. Not affiliated with the European Union or any funding body. Results are a first reading, not advice. Only the funding body or the buyer decides whether a company can apply.</p>

      <h2>Sources and licences</h2>
      <p>Programme and notice texts are shown word for word, with a link to the source. Our own summaries are marked as written by the model.</p>
      <ul>
        <li>German programmes: Förderdatenbank des Bundes, © Bundesministerium für Wirtschaft und Energie (BMWE), through the CorrelAID copy, licensed under <a href="https://creativecommons.org/licenses/by-nd/4.0/">CC BY-ND 4.0</a>. Changes: formatting turned into plain text, contact details removed, and for some programmes an excerpt of the description is shown.</li>
        <li>EU calls and EU tenders: EU Funding &amp; Tenders Portal, © European Union, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> under the Commission&apos;s reuse policy (Decision 2011/833/EU).</li>
        <li>Public tenders and awards: <a href="https://ted.europa.eu">TED</a>, © European Union, reused under the <a href="https://ted.europa.eu/en/legal-notice">TED legal notice</a>.</li>
        <li>Towns and postcodes: <a href="https://www.geonames.org">GeoNames</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</li>
      </ul>

      <h2 id="privacy">Privacy note</h2>
      <p><strong>Who is responsible.</strong> The provider named above.</p>

      <p><strong>What leaves this page, and to whom.</strong></p>
      <ul>
        <li>The website address you enter goes from our server to the reader service Jina Reader, run by Elastic (<Fill>name and address of the Elastic company that runs Jina Reader</Fill>). It fetches the home page and up to four more pages of that site, including the Impressum.</li>
        <li>The page text, the profile fields, your answers and the purpose go to the model provider: Anthropic (Claude API) (<Fill>contracting Anthropic entity</Fill>), or, when it is set up, OpenRouter and the model provider behind it.</li>
        <li>On the demo page for partners, the company name also goes to GLEIF (company register data), TED and CORDIS (EU tender and project data).</li>
        <li>Our host receives your IP address and request data: <Fill>name of the host and how long it keeps access logs</Fill>.</li>
      </ul>

      <p><strong>Personal data.</strong> A company website can name people, for example the managing director in the Impressum, and a sole trader&apos;s whole site is about a person. We ask the model not to repeat names, email addresses or phone numbers in the profile. We do not remove them before the text is sent.</p>

      <p><strong>Purpose and legal basis.</strong> We use the data only to draft the company profile and to show possible grants and tenders. Legal basis: our and the company&apos;s legitimate interest in finding fitting public funding and tenders, Art. 6(1)(f) GDPR. <Fill>confirm the legal basis with a lawyer</Fill></p>

      <p><strong>Storage.</strong> Our code writes nothing to a database or file on our server. The profile stays in your browser tab (session storage) and is gone when you close the tab. We set no cookies. The providers keep data under their own terms: Anthropic does not use API data to train its models; OpenRouter says it does not keep prompts unless the account opts in. <Fill>retention periods of each provider, from their contracts</Fill></p>

      <p><strong>Outside the EU.</strong> Anthropic and OpenRouter are based in the United States. Safeguard: <Fill>EU-US Data Privacy Framework or standard contractual clauses, per provider</Fill>.</p>

      <p><strong>No automated decision.</strong> The results are a first reading. They have no legal effect, and the funding body or buyer decides.</p>

      <p><strong>Your rights.</strong> You can ask for access, correction, deletion or restriction of your data, and object to its use (Art. 15 to 21 GDPR), by email to the address above. You can complain to a data protection authority (Art. 77 GDPR): <Fill>name of the competent authority</Fill>.</p>

      <p><a href="/">Back to the start</a></p>
    </main>
  );
}
