"use client";
import { Banknote, CircleHelp, CircleCheck, CircleX, ClipboardCheck, Clock, Coins, FlaskConical, Landmark, Laptop, MessagesSquare, Scale, Users, type LucideIcon } from "lucide-react";
import type { MatrixRow } from "@/lib/matrix";
import type { Overview, StandardCard } from "@/lib/standard-cards";
import { shortMoney } from "@/lib/short-money";
import { Icon } from "../ui/Icon";
import { SafeLink } from "./ui";
import css from "./StandardStrip.module.css";

const ICON: Record<StandardCard["id"], LucideIcon> = { "research-allowance": FlaskConical, "bafa-consulting": MessagesSquare, "promotional-loan": Landmark, "state-digital-grant": Laptop };
const STATUS: Record<StandardCard["status"], [LucideIcon, string]> = { fits: [CircleCheck, css.fits!], ask: [CircleHelp, css.ask!], "does not fit": [CircleX, css.no!] };

/** The programmes every company should look at, above the table. */
export function StandardStrip({ overview }: { overview: Overview | null | undefined }) {
  if (!overview?.standard.length) return null;
  return (
    <section className={css.strip} aria-labelledby="standard">
      <h2 id="standard" className={css.title}><Icon of={ClipboardCheck} size={17} /> Standard programmes</h2>
      <ul className={css.cards}>
        {overview.standard.map((c) => {
          const [shape, tone] = STATUS[c.status];
          return (
            <li key={c.id}>
              <p className={css.name}><Icon of={ICON[c.id]} size={17} /> <SafeLink href={c.link} showHost={false}>{c.name}</SafeLink></p>
              <p className={`${css.status} ${tone}`}><Icon of={shape} size={15} /> {c.word}</p>
              <p className={css.reason}>{c.reason}</p>
              {c.amount && <p className={css.amount}><Icon of={Coins} size={15} /> {c.amount}</p>}
            </li>
          );
        })}
      </ul>
      {overview.watch.length > 0 && (
        <p className={css.watch}>
          <strong><Icon of={Clock} size={15} /> Prepare now</strong>
          {overview.watch.map((w) => <span key={w.id}><SafeLink href={w.link} showHost={false}>{w.name}</SafeLink> ({w.when})</span>)}
        </p>
      )}
      {overview.checked && <p className={css.checked}>{overview.checked}</p>}
    </section>
  );
}

/** Amount, legal right and how to get to the money, as small words in a row. Only what we know. */
export function RowFacts({ row }: { row: MatrixRow }) {
  const amount = shortMoney(row.money);
  const access = row.access === "needs a call" || row.access === "partner only" ? row.access : null;
  if (!amount && !row.right && !access) return null;
  return (
    <span className={css.facts}>
      {row.right && <span><Icon of={Scale} size={13} /> {row.right}</span>}
      {amount && <span title={[row.money?.rate, row.money?.max].filter(Boolean).join(" · ")}><Icon of={Banknote} size={13} /> {amount}{row.money?.confirmed ? "" : " (to confirm)"}</span>}
      {access && <span><Icon of={Users} size={13} /> {access === "needs a call" ? "Needs a call" : "Partner only"}</span>}
    </span>
  );
}
