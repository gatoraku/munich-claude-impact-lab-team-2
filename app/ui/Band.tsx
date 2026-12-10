import { Mark } from "./Mark";
import css from "./theme.module.css";

const PICTURE = ["met", "met", "met", "partner", "none"];

/** The deep blue band at the top of a start screen. `bar` adds the picture: what you show, what a partner covers, what is still open. */
export function Band({ title, text, bar }: { title: string; text?: string; bar?: boolean }) {
  return (
    <header className={css.band} data-bar={!!bar}>
      <b className={css.name}><Mark />GrantMax</b>
      <h1>{title}</h1>
      {text && <p>{text}</p>}
      {bar && <div aria-hidden="true">{PICTURE.map((on, i) => <i key={i} data-on={on} style={{ animationDelay: `${i * 120}ms` }} />)}</div>}
    </header>
  );
}
