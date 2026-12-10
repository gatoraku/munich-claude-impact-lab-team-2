"use client";
import { CalendarClock, Circle, CircleCheck, LoaderCircle } from "lucide-react";
import type { FirstLook } from "@/lib/first-look";
import { Icon } from "../ui/Icon";
import { clock, day } from "./shared";
import ui from "../ui/theme.module.css";
import css from "./find.module.css";

/** Real steps and a real clock. Never a made-up percentage. */
export function Waiting({ seconds, sources, website, look }: { seconds: number; sources: boolean; website: boolean; look: FirstLook | null }) {
  const steps = [{ word: "Reading public sources", done: sources }, { word: "Reading about the company", done: website }, { word: "Checking each requirement", done: false, ready: website }];
  return (
    <div className={css.waiting}>
      <div>
        <p className={css.clock} aria-hidden>{clock(seconds)}</p>
        <ol role="status">
          {steps.map(({ word, done, ready = true }) => <li key={word} data-state={done ? "done" : ready ? "now" : "next"}><Icon of={done ? CircleCheck : ready ? LoaderCircle : Circle} />{word}</li>)}
        </ol>
      </div>
      {look && look.tenders.length + look.grants.length > 0 && (
        <section>
          <h2>First finds</h2>
          <ul className={`${ui.boxes} ${css.finds}`}>
            {look.tenders.map(({ tender: t }) => <li key={t.id} className={ui.box}><b>{t.title}</b><span><Icon of={CalendarClock} size={16} />{day(t.deadline)}</span></li>)}
            {look.grants.slice(0, 3).map(({ grant: g }) => <li key={g.id} className={ui.box}><b>{g.title}</b><span><Icon of={CalendarClock} size={16} />{g.deadline ? day(g.deadline) : "See programme"}</span></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
