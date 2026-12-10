"use client";

import { useState } from "react";
import Max, { LOOKS, MaxStill, POSES, type Look } from "../components/max/Max";
import MaxScene from "../components/max/MaxScene";
import RunAcross from "../components/max/RunAcross";
import { BRAND, TAGLINE } from "../components/max/brand";
import s from "./lab.module.css";

const NOTES: Record<Look, string> = {
  pip: "Chubby star body, tiny legs and arms. Clearest at 32px.",
  tip: "Round core, the points are the limbs. Most character, busier when small.",
  puff: "Pillow-soft star, bigger face, hops. Calmest, least star-like when small.",
};

export default function MaxLab() {
  const [still, setStill] = useState(false);
  const [look, setLook] = useState<Look>("pip");
  const [replay, setReplay] = useState(0);
  const [run, setRun] = useState(0);

  return (
    <MaxStill.Provider value={still}>
      <main className={s.page}>
        <header className={s.head}>
          <h1>Max lab</h1>
          <p>{BRAND}: {TAGLINE}</p>
        </header>

        <div className={s.controls}>
          <label><input type="checkbox" checked={still} onChange={(e) => setStill(e.target.checked)} /> Force reduced motion</label>
          <fieldset>
            <legend>Look</legend>
            {LOOKS.map((l) => (
              <label key={l}><input type="radio" name="look" checked={look === l} onChange={() => setLook(l)} /> {l}</label>
            ))}
          </fieldset>
          <button type="button" onClick={() => setReplay((n) => n + 1)}>Replay happy and oops</button>
          <button type="button" onClick={() => setRun((n) => n + 1)}>Run again</button>
        </div>

        <section>
          <h2>Three looks</h2>
          <div className={s.looks}>
            {LOOKS.map((l) => (
              <figure key={l} className={l === look ? s.picked : undefined}>
                <Max look={l} pose="wave" size={240} />
                <figcaption><strong>{l}</strong> {NOTES[l]}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section>
          <h2>Poses: {look}</h2>
          <div className={s.grid}>
            <span />
            {[32, 96, 240].map((px) => <span key={px} className={s.colhead}>{px}px</span>)}
            {POSES.map((pose) => (
              <div key={pose} className={s.row}>
                <span className={s.rowhead}>{pose}</span>
                {[32, 96, 240].map((px) => (
                  <span key={px} className={s.cell}><Max key={`${pose}${replay}`} look={look} pose={pose} size={px} /></span>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2>Run across</h2>
          <RunAcross key={look} trigger={run} look={look} size={64} />
          <div className={s.rule} />
        </section>

        <section>
          <h2>Lantern sweep</h2>
          <div className={s.sweep}>
            <Max look={look} pose="read" size={240} />
            <p>Reading the website</p>
          </div>
        </section>

        <section>
          <h2>Landing</h2>
          <MaxScene look={look}>
            <label className={s.field}>Company website<input type="url" placeholder="example.com" /></label>
          </MaxScene>
        </section>
      </main>
    </MaxStill.Provider>
  );
}
