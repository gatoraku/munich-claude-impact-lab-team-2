"use client";
import { ArrowRight, Bot, Gauge, Globe, LayoutGrid, MessagesSquare, Plug, Sparkles, TableProperties, type LucideIcon } from "lucide-react";
import css from "./StoryLanding.module.css";

const REPO = "https://github.com/gatoraku/munich-claude-impact-lab-team-2";
const WAYS: { icon: LucideIcon; where: "Website" | "Claude"; title: string; text: string; link: [string, string] }[] = [
  { icon: TableProperties, where: "Website", title: "Dashboard", text: "All grants and tenders in one table, each point with its official sentence.", link: ["Try it with your website", "#start-field"] },
  { icon: MessagesSquare, where: "Claude", title: "Continue in Claude", text: "Your results come with one button: Continue in Claude. The chat already knows your company.", link: ["See a result first", "#start-field"] },
  { icon: Plug, where: "Claude", title: "AI connector (MCP)", text: "Add it to Claude or another MCP app. No login, no key.", link: ["How to connect it", REPO + "#-inside-claude-and-chatgpt"] },
  { icon: Bot, where: "Claude", title: "Plugin for Claude Code", text: "Two commands install the connector and our helper.", link: ["See the commands", REPO + "#1%EF%B8%8F%E2%83%A3-connect-it-once"] },
  { icon: Gauge, where: "Website", title: "Application score", text: "Paste your draft. See what to fix first.", link: ["Score a draft", "/score"] },
];

/** Every way to use GrantMax: on this website and inside an AI app. */
export function WaysToUse() {
  return (
    <section className="ds ways" id="ways" aria-labelledby="ways-head">
      <p className="ds-kicker"><LayoutGrid size={14} aria-hidden="true" /> WHERE YOU CAN USE IT</p>
      <h2 id="ways-head" className="ds-head">On this website, or inside Claude.</h2>
      <ul className={css.ways}>
        {WAYS.map(({ icon: I, where, title, text, link }) => (
          <li key={title} className={css.way}>
            <span className={css.wayIcon}><I size={24} aria-hidden="true" /></span>
            <div className={css.wayBody}>
              <span className={css.wayWhere}>{where === "Claude" ? <Sparkles size={14} aria-hidden="true" /> : <Globe size={14} aria-hidden="true" />} {where}</span>
              <h3>{title}</h3>
              <p>{text}</p>
              <a href={link[1]}>{link[0]} <ArrowRight size={16} aria-hidden="true" /></a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
