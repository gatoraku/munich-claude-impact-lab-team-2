import type { ReactNode } from "react";
import { SiteFoot } from "../components/SiteFoot";
import { SiteHead } from "../components/SiteHead";
import css from "./theme.module.css";

/** The frame of the other pages: the same head and foot as the start page. `flow` lets a long text page scroll as one. */
export function Page({ children, flow = false }: { children: ReactNode; flow?: boolean }) {
  return (
    <div className={css.theme}>
      <div className={css.head}><SiteHead /></div>
      <div className={css.scroll} data-flow={flow || undefined}>
        <main className={css.main}>
          <div className={css.content}>{children}</div>
        </main>
        <div className={css.footWrap}><SiteFoot /></div>
      </div>
    </div>
  );
}
