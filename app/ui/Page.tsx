import type { ReactNode } from "react";
import { SiteHead } from "../components/SiteHead";
import css from "./theme.module.css";

/** The frame of the pages for public offices and for joining: the same head and colours as the start page. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div className={css.theme}>
      <div className={css.head}><SiteHead /></div>
      <main className={css.main}>
        <div className={css.content}>{children}</div>
        <footer className={css.foot}>
          <span>Independent service. Not affiliated with the European Union or any public body. Results are a first reading, not advice.</span>
          <span><a href="/imprint">Imprint</a> · <a href="/imprint#privacy">Privacy note</a></span>
        </footer>
      </main>
    </div>
  );
}
