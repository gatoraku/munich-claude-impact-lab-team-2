import { Code, Database, Lock, Plug, Scale } from "lucide-react";
import { HEAD_LINKS } from "./links";
import { Stars } from "./Stars";
import css from "./SiteFoot.module.css";

const REPO = "https://github.com/gatoraku/munich-claude-impact-lab-team-2";
const DISCLAIMER = "Independent service. Not affiliated with the European Union or any public body. Results are a first reading, not advice.";

/** The foot of every page. `slim` is one line, for pages that fit the window like an app. */
export function SiteFoot({ slim = false }: { slim?: boolean }) {
  if (slim) return (
    <footer className={css.slim}>
      <span>{DISCLAIMER}</span>
      <nav aria-label="Legal"><a href="/imprint">Imprint</a><a href="/imprint#privacy">Privacy</a><a href={REPO}>Source code</a></nav>
    </footer>
  );
  return (
    <footer className={css.foot}>
      <div className={css.columns}>
        <div className={css.about}>
          <p className={css.name}><Stars size={36} />GrantMax</p>
          <p>Public grants and tenders from Germany, the EU, the UK, the US and Canada.</p>
          <p>Built at the Claude Impact Lab Munich, December 2026.</p>
        </div>
        <nav aria-label="Service">
          <h2>Service</h2>
          <ul>{HEAD_LINKS.map(([href, label]) => <li key={href}><a href={href}>{label}</a></li>)}</ul>
        </nav>
        <nav aria-label="Open source">
          <h2>Open source</h2>
          <ul>
            <li><a href={REPO}><Code size={16} aria-hidden="true" />Source code</a></li>
            <li><a href={`${REPO}#readme`}><Plug size={16} aria-hidden="true" />Use it in Claude</a></li>
            <li><a href={`${REPO}/blob/main/data/README.md`}><Database size={16} aria-hidden="true" />Data sources</a></li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h2>Legal</h2>
          <ul>
            <li><a href="/imprint"><Scale size={16} aria-hidden="true" />Imprint</a></li>
            <li><a href="/imprint#privacy"><Lock size={16} aria-hidden="true" />Privacy</a></li>
          </ul>
        </nav>
      </div>
      <div className={css.base}>
        <p>{DISCLAIMER}</p>
        <p>Data as of 10 Dec 2026 · MIT licence</p>
      </div>
    </footer>
  );
}
