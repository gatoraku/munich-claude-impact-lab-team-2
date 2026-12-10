"use client";
import { ExternalLink, MapPin, ShieldCheck, TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { FirstLook } from "@/lib/first-look";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";
import ui from "../ui/theme.module.css";
import css from "./find.module.css";
import { count } from "./shared";

/** One line of public facts. The full list, with sources, opens in a window. */
export function Facts({ look, city, change }: { look: FirstLook; city: string | null; change: () => void }) {
  const [open, setOpen] = useState(false);
  const { facts, manualChecks } = look.company;
  const number = (label: RegExp, pattern: RegExp) => facts.filter((f) => f.status !== "unknown" && label.test(f.label)).map((f) => f.value.match(pattern)?.[1]).find(Boolean);
  const contracts = number(/public contracts/i, /in (\d+) award/);
  const wrongCity = facts.some((f) => /impressum/i.test(f.label) && /^Not matched/.test(f.value));
  return (
    <>
      <p className={`${ui.line} ${css.facts}`}>
        <button type="button" className={css.inline} onClick={change} aria-label={wrongCity ? undefined : `City: ${city || "not given"}. Change`}><Icon of={wrongCity ? TriangleAlert : MapPin} />{wrongCity ? "Check the city" : city || "Add city"}</button>
        <button type="button" className={css.inline} onClick={() => setOpen(true)}><Icon of={ShieldCheck} />{contracts ? count(Number(contracts), "public contract") : "Public facts"}</button>
      </p>
      {open && (
        <Dialog title="Public facts" icon={ShieldCheck} onClose={() => setOpen(false)}>
          <ul className={css.factList}>
            {facts.map((f) => <li key={f.label} className={ui.box}><b>{f.label}</b><p>{f.value}</p>{f.sourceUrl ? <a href={f.sourceUrl} target="_blank" rel="noreferrer"><Icon of={ExternalLink} size={16} />{f.source}</a> : <small>{f.source}</small>}</li>)}
          </ul>
          <h3>Check yourself</h3>
          <p className={ui.line}>{manualChecks.map((c) => <a key={c.url} href={c.url} target="_blank" rel="noreferrer" title={c.why}><Icon of={ExternalLink} size={16} />{c.label}</a>)}</p>
        </Dialog>
      )}
    </>
  );
}
