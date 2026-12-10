"use client";
import { X, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";
import css from "./theme.module.css";

/** A window for details. Show it with `{open && <Dialog …>}`. Escape, "Close" and a click outside end it. */
export function Dialog({ title, icon, onClose, children }: { title: string; icon: LucideIcon; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = box.current;
    const before = document.activeElement as HTMLElement | null;
    if (!dialog?.open) dialog?.showModal();
    return () => { dialog?.close(); before?.focus(); };
  }, []);
  return (
    <dialog ref={box} className={css.dialog} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === box.current) onClose(); }}>
      <header><Icon of={icon} size={22} /><h2 id={id}>{title}</h2><button type="button" className={css.close} onClick={onClose}><Icon of={X} />Close</button></header>
      <div>{children}</div>
    </dialog>
  );
}
