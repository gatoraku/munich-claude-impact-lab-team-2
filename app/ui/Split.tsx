"use client";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";
import css from "./theme.module.css";

/** List left, one result right. On a phone the list comes first, and `open` shows the result full screen with a way back. */
export function Split({ list, children, open, onBack, label, back = "Back" }: { list: ReactNode; children: ReactNode; open: boolean; onBack: () => void; label: string; back?: string }) {
  const detail = useRef<HTMLElement>(null);
  useEffect(() => { if (open && matchMedia("(max-width: 860px)").matches) detail.current?.focus(); }, [open]);
  return (
    <div className={css.split} data-open={open}>
      <div className={css.list}>{list}</div>
      <section ref={detail} tabIndex={-1} className={css.detail} aria-label={label}>
        <button type="button" className={`${css.close} ${css.back}`} onClick={onBack}><Icon of={ArrowLeft} />{back}</button>
        {children}
      </section>
    </div>
  );
}
