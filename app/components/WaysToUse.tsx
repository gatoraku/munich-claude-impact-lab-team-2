"use client";
import { Bot, Gauge, MessagesSquare, Plug, TableProperties, type LucideIcon } from "lucide-react";
import { MCP_ADDRESS } from "@/lib/claude-handoff";
import { useInView } from "./motion/useInView";

const REPO = "https://github.com/gatoraku/munich-claude-impact-lab-team-2";
const WAYS: { icon: LucideIcon; title: string; text: string; link: [string, string] }[] = [
  { icon: TableProperties, title: "Dashboard", text: "Grants and tenders in one table, with every point we checked and the official sentence behind it.", link: ["Try it with your website", "#start-field"] },
  { icon: MessagesSquare, title: "Continue in Claude", text: "One click on your results opens a Claude chat. It already knows your company and the best fits.", link: ["See a result first", "#start-field"] },
  { icon: Plug, title: "AI connector (MCP)", text: "Add our address to Claude, ChatGPT or another MCP app, and ask in your own words. No login, no key.", link: ["How to connect it", REPO + "#-inside-claude-and-chatgpt"] },
  { icon: Bot, title: "Plugin for Claude Code", text: "Two commands install the connector and our application helper, from our open repository.", link: ["See the commands", REPO + "#1%EF%B8%8F%E2%83%A3-connect-it-once"] },
  { icon: Gauge, title: "Application score", text: "Paste your draft. You get a score against the official requirements, and what to fix first.", link: ["Score a draft", "/score"] },
];

/** Every way to use GrantMax: on this website and inside an AI app. */
export function WaysToUse() {
  const [ref, inView] = useInView<HTMLElement>();
  return (
    <section ref={ref} className={"ds ways" + (inView ? " in-view" : "")} id="ways" aria-labelledby="ways-head">
      <p className="ds-kicker">WHERE YOU CAN USE IT</p>
      <h2 id="ways-head" className="ds-head">On this website, or inside Claude.</h2>
      <ul className="ds-grid ways-grid">
        {WAYS.map(({ icon: I, title, text, link }) => (
          <li key={title} className="ds-country">
            <h3 className="ds-country-name"><I size={22} aria-hidden="true" /> {title}</h3>
            <p>{text}</p>
            <a href={link[1]}>{link[0]}</a>
          </li>
        ))}
      </ul>
      <p className="ds-note">Connector address: <code>{MCP_ADDRESS}</code>. It only reads: it can&rsquo;t send or submit anything.</p>
    </section>
  );
}
