"use client";
import { BadgeCheck, ExternalLink, FileText, FlaskConical, MapPin, ShieldCheck, TriangleAlert } from "lucide-react";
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
  const projects = number(/EU research/i, /in (\d+) project/);
  const register = number(/register number/i, /(HR[AB] ?\d+)/);
  const wrongCity = facts.some((f) => /impressum/i.test(f.label) && /^Not matched/.test(f.value));
  return (
    <div className={`${ui.line} ${css.facts}`}>
      {wrongCity
        ? <button type="button" className={css.inline} onClick={change}><Icon of={TriangleAlert} />Check the city</button>
        : <button type="button" className={css.inline} onClick={change} aria-label={`City: ${city || "not given"}. Change`}><Icon of={MapPin} />{city || "Add city"}</button>}
      {contracts && <span><Icon of={BadgeCheck} />{count(Number(contracts), "public contract")} on record</span>}
      {projects && <span><Icon of={FlaskConical} />{count(Number(projects), "EU project")}</span>}
      {register && <span className={css.wideOnly}><Icon of={FileText} />{register}</span>}
      <button type="button" className={css.inline} onClick={() => setOpen(true)}><Icon of={ShieldCheck} />All facts</button>
      {open && (
        <Dialog title="Public facts" icon={ShieldCheck} onClose={() => setOpen(false)}>
          <ul className={css.factList}>
            {facts.map((f) => <li key={f.label}><b>{f.label}</b><p>{f.value}</p>{f.sourceUrl ? <a href={f.sourceUrl} target="_blank" rel="noreferrer"><Icon of={ExternalLink} size={16} />{f.source}</a> : <small>{f.source}</small>}</li>)}
          </ul>
          <h3>Check yourself</h3>
          <p className={ui.line}>{manualChecks.map((c) => <a key={c.url} href={c.url} target="_blank" rel="noreferrer" title={c.why}><Icon of={ExternalLink} size={16} />{c.label}</a>)}</p>
        </Dialog>
      )}
    </div>
  );
}
