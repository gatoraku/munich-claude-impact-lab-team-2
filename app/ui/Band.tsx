import css from "./theme.module.css";

/** The title of a page. */
export const Band = ({ title, text }: { title: string; text?: string }) => (
  <header className={css.band}><h1 className="page-title">{title}</h1>{text && <p className="lede">{text}</p>}</header>
);
