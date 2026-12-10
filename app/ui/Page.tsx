import type { ReactNode } from "react";
import { SiteFoot } from "../components/SiteFoot";
import { SiteHead } from "../components/SiteHead";
import css from "./theme.module.css";

/** The frame of the pages for public offices and for joining: the same head and colours as the start page. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div className={css.theme}>
      <div className={css.head}><SiteHead /></div>
      <main className={css.main}>
        <div className={css.content}>{children}</div>
        <SiteFoot slim />
      </main>
    </div>
  );
}
