// The app inside a phone, on the website. It is the real app, not a picture.
import base from "../demo/demo.module.css";
import css from "./phone.module.css";

export const metadata = { title: "On your phone" };

export default function Phone() {
  return (
    <main className={`${base.page} ${css.page}`}>
      <div className={base.top}>
        <nav className={base.sides}><a href="/demo">For companies</a><a href="/buyer">For public offices</a><a className={base.phoneLink} aria-current="page">On your phone</a></nav>
        <h1>Check a tender from your phone.</h1>
        <p>This is the real app. Tap a saved example, or check your own company.</p>
        <h2>Put it on your iPhone</h2>
        <ol className={css.steps}>
          <li>Open this website in Safari on your phone.</li>
          <li>Tap <b>Share</b>, then <b>Add to Home Screen</b>.</li>
          <li>Open it from its icon. It fills the screen like an app.</li>
        </ol>
        <p className={base.note}>It needs an internet connection.</p>
      </div>
      <div className={css.phone}><iframe src="/demo" title="The app, ready to use" /></div>
    </main>
  );
}
