"use client";
import { useEffect, useState } from "react";
import { FitBar, type FitPoint } from "./FitBar";
import css from "./theme.module.css";

const bar = (...statuses: FitPoint["status"][]): FitPoint[] => statuses.map((status) => ({ status, label: "" }));
const ROWS = [bar("none", "none", "none", "none", "none"), bar("met", "met", "met", "none", "none"), bar("met", "met", "met", "partner", "partner")];
const WORDS = { company: ["A tender asks", "Your company shows", "A partner may cover"], office: ["Your tender asks", "Companies show", "Partners may cover"] };

/** How the platform works, as a picture. It says "Example", so nobody takes it for data. */
export function How({ side = "company" }: { side?: keyof typeof WORDS }) {
  const [filled, setFilled] = useState(false); // empty first, then the bars fill once
  useEffect(() => { const id = setTimeout(() => setFilled(true), 100); return () => clearTimeout(id); }, []);
  return (
    <figure className={css.how}>
      <figcaption>Example</figcaption>
      {WORDS[side].map((word, i) => <div key={word}><span>{word}</span><FitBar plain points={filled ? ROWS[i]! : ROWS[0]!} /></div>)}
    </figure>
  );
}
