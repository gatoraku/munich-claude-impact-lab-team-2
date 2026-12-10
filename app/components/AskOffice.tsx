"use client";
import { useState } from "react";
import { CircleCheck, Copy, Landmark, Languages, MessageCircleQuestion, ShieldCheck } from "lucide-react";
import officeChecks from "@/data/buyer-examples.json";
import { askPoints, officeQuestion, type AskLanguage } from "@/lib/ask-office";
import type { BuyerCheck } from "@/lib/buyer";
import type { MatrixRow } from "@/lib/matrix";
import { Icon } from "../ui/Icon";
import css from "./AskOffice.module.css";

const LANGUAGES: [AskLanguage, string][] = [["de", "Deutsch"], ["en", "English"], ["fr", "Français"], ["it", "Italiano"], ["es", "Español"]];

/** In a tender: pick a rule that is in the way, get a polite question to the office. Nothing is sent. */
export function AskOffice({ row, company }: { row: MatrixRow; company: string }) {
  const check = (officeChecks.checks as unknown as BuyerCheck[]).find((c) => c.tender.id === row.id) ?? null;
  const points = askPoints(row, check);
  const [picked, setPicked] = useState<number[]>([]);
  const [language, setLanguage] = useState<AskLanguage>("de");
  const [copied, setCopied] = useState<"" | "done" | "failed">("");
  if (!points.length) return null;
  const text = officeQuestion({ id: row.id, buyer: row.org }, points.filter((_, i) => picked.includes(i)), company, language);
  const toggle = (i: number) => { setCopied(""); setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i])); };
  const id = "ask-" + row.id;

  return (
    <section className={css.ask} aria-labelledby={id}>
      <div className={css.head}>
        <h3 id={id}><Icon of={MessageCircleQuestion} size={20} /> Ask the office</h3>
        {check && <a href={"/buyer?tender=" + encodeURIComponent(row.id) + "#rules"}><Icon of={Landmark} size={16} /> See the office&rsquo;s side</a>}
      </div>
      <p className={css.lead}>A rule is in your way? Bidders may ask the office before the deadline. Pick a rule, and we write the question.</p>
      <ul className={css.rules}>
        {points.map((p, i) => (
          <li key={i}><label className={picked.includes(i) ? css.on : undefined}><input type="checkbox" checked={picked.includes(i)} onChange={() => toggle(i)} /> {p.label}</label></li>
        ))}
      </ul>
      {text && (
        <div className={css.letter}>
          <div className={css.bar}>
            <span className={css.languages} role="group" aria-label="Language of the question">
              <Icon of={Languages} size={16} />
              {LANGUAGES.map(([code, name]) => <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => { setLanguage(code); setCopied(""); }}>{name}</button>)}
            </span>
            <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied("done"), () => setCopied("failed"))}>
              <Icon of={copied === "done" ? CircleCheck : Copy} size={16} /> {copied === "done" ? "Copied" : "Copy the question"}
            </button>
          </div>
          {copied === "failed" && <p role="status">Copying did not work. Please select the text and copy it.</p>}
          <p className={css.text} lang={language}>{text}</p>
          <p className={css.note}><Icon of={ShieldCheck} size={16} /> Nothing is sent. Write in the language of the notice, to the contact it names, and ask early. The answer may go to all bidders, so leave out secrets.</p>
        </div>
      )}
    </section>
  );
}
