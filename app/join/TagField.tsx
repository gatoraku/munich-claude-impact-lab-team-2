"use client";
import { Plus, X, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { Icon } from "../ui/Icon";
import ui from "../ui/theme.module.css";
import css from "./join.module.css";

/** A list the user builds one entry at a time. Enter, "Add" or leaving the field adds it. */
export function TagField({ word, hint, icon, values, onChange, max, length = 150, required }: {
  word: string; hint?: string; icon: LucideIcon; values: string[]; onChange: (values: string[]) => void; max: number; length?: number; required?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const add = () => {
    const entry = text.trim();
    if (entry && !values.includes(entry)) onChange([...values, entry]);
    setText("");
  };
  const full = values.length >= max;
  return (
    <div className={ui.field}>
      <span><Icon of={icon} /><label htmlFor={id}>{word}</label>{hint && <small id={`${id}hint`}>{hint}</small>}</span>
      {values.length > 0 && (
        <ul className={ui.tags}>
          {values.map((v) => <li key={v} className={css.mine}>{v}<button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}><Icon of={X} size={16} /></button></li>)}
        </ul>
      )}
      <div className={css.with}>
        <input id={id} value={text} maxLength={length} disabled={full} required={required && !values.length} aria-describedby={hint ? `${id}hint` : undefined} placeholder={full ? "List is full" : ""}
          onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <button type="button" className={ui.second} disabled={full || !text.trim()} onClick={add}><Icon of={Plus} />Add</button>
      </div>
    </div>
  );
}
