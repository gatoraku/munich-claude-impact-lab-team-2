import { Database, Gauge, Globe, Landmark, Lock, Map, MapPin, Plug, Scale, Search, UserPlus } from "lucide-react";
import { HEAD_LINKS } from "./links";
import { Stars } from "./Stars";
import css from "./SiteFoot.module.css";

const ICONS = { "/": Search, "/score": Gauge, "/map": Map, "/join": UserPlus, "/buyer": Landmark };
const REPO = "https://github.com/gatoraku/munich-claude-impact-lab-team-2";
const DISCLAIMER = "Independent service. Not affiliated with the European Union or any public body. Results are a first reading, not advice.";

/** The GitHub mark. Our icon set has no brand logos. */
const GitHubMark = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
  </svg>
);

/** The foot of every page. `slim` is one line, for pages that fit the window like an app. */
export function SiteFoot({ slim = false }: { slim?: boolean }) {
  if (slim) return (
    <footer className={css.slim}>
      <p><b><Stars size={24} />GrantMax</b><span>Independent service, not linked to any public body. A first reading, not advice.</span></p>
      <nav aria-label="Legal"><a href="/imprint"><Scale size={16} aria-hidden="true" />Imprint</a><a href="/imprint#privacy"><Lock size={16} aria-hidden="true" />Privacy</a><a href={REPO}><GitHubMark />Source code</a></nav>
    </footer>
  );
  return (
    <footer className={css.foot}>
      <div className={css.columns}>
        <div className={css.about}>
          <p className={css.name}><Stars size={36} />GrantMax</p>
          <p className={css.claim}>Public money, easier to find.</p>
          <ul className={css.facts}>
            <li><Globe size={16} aria-hidden="true" />Germany, EU, UK, US and Canada</li>
            <li><MapPin size={16} aria-hidden="true" />Built at the Claude Impact Lab Munich</li>
          </ul>
        </div>
        <nav aria-label="Service">
          <h2>Service</h2>
          <ul>{HEAD_LINKS.map(([href, label]) => { const Icon = ICONS[href]; return <li key={href}><a href={href}><Icon size={16} aria-hidden="true" />{label}</a></li>; })}</ul>
        </nav>
        <nav aria-label="Open source">
          <h2>Open source</h2>
          <ul>
            <li><a href={REPO}><GitHubMark />Source code</a></li>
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
        <p className={css.source}><span>© 2026 GrantMax · MIT licence</span><a href={REPO} className={css.git}><GitHubMark />Source code on GitHub</a></p>
      </div>
    </footer>
  );
}
