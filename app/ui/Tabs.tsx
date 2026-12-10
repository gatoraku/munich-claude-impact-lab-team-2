"use client";
import type { LucideIcon } from "lucide-react";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { Icon } from "./Icon";
import css from "./theme.module.css";

export interface Tab { id: string; word: string; icon: LucideIcon; count?: number; panel: ReactNode }

/** Keeps its own state. Give `value` and `onChange` when a button elsewhere must open a tab too. */
export function Tabs({ label, tabs, value, onChange }: { label: string; tabs: Tab[]; value?: string; onChange?: (id: string) => void }) {
  const base = useId();
  const [own, setOwn] = useState(tabs[0]?.id);
  const wanted = value ?? own;
  const open = tabs.some((t) => t.id === wanted) ? wanted : tabs[0]?.id;
  const show = (id: string) => { setOwn(id); onChange?.(id); };

  function move(e: KeyboardEvent<HTMLDivElement>) {
    const now = tabs.findIndex((t) => t.id === open);
    const last = tabs.length - 1;
    const next = { ArrowRight: now === last ? 0 : now + 1, ArrowLeft: now === 0 ? last : now - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    show(tabs[next]!.id);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label={label} className={css.tabs} onKeyDown={move}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={`${base}${t.id}`} aria-controls={`${base}${t.id}-panel`} aria-selected={t.id === open} tabIndex={t.id === open ? 0 : -1} onClick={() => show(t.id)}>
            <Icon of={t.icon} />{t.word}{t.count !== undefined && <i>{t.count}</i>}
          </button>
        ))}
      </div>
      {tabs.map((t) => <div key={t.id} role="tabpanel" id={`${base}${t.id}-panel`} aria-labelledby={`${base}${t.id}`} tabIndex={0} hidden={t.id !== open} className={css.panel}>{t.panel}</div>)}
    </>
  );
}
