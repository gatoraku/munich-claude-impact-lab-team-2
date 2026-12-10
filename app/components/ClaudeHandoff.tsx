"use client";
import { useState } from "react";
import { CircleCheck, Copy, ExternalLink, MessagesSquare, Plug, ShieldCheck } from "lucide-react";
import type { MatrixRow } from "@/lib/matrix";
import type { Profile } from "@/lib/types";
import { claudeChatUrl, handoffPrompt, MCP_ADDRESS } from "@/lib/claude-handoff";
import { Icon } from "../ui/Icon";
import css from "./ClaudeHandoff.module.css";

/** The bar above the results. The button works at once; "How it works" opens the rest. */
export function ClaudeHandoffBar({ profile, rows }: { profile: Profile; rows: MatrixRow[] }) {
  const [open, setOpen] = useState(false);
  const prompt = handoffPrompt(profile, rows, new Date().toISOString().slice(0, 10));
  return (
    <div className="handoff-bar" role="region" aria-label="Continue in Claude">
      <div className="handoff-bar-row">
        <p className="handoff-bar-line"><Icon of={MessagesSquare} size={18} /> Write the application with Claude</p>
        <a className="btn handoff-bar-go" href={claudeChatUrl(prompt)} target="_blank" rel="noopener noreferrer">Continue in Claude <Icon of={ExternalLink} size={16} /><span className="sr-only"> (opens claude.ai in a new tab)</span></a>
        <button type="button" className="btn btn-quiet handoff-bar-toggle" aria-expanded={open} aria-controls="handoff-bar-panel" onClick={() => setOpen((v) => !v)}>{open ? "Hide" : "How it works"}</button>
      </div>
      <div id="handoff-bar-panel" hidden={!open}><ClaudeHandoff profile={profile} rows={rows} /></div>
    </div>
  );
}

/** After the matrix: open a Claude chat that already knows the company and the best fits, and can read the details through our connector. */
export function ClaudeHandoff({ profile, rows }: { profile: Profile; rows: MatrixRow[] }) {
  const [copied, setCopied] = useState(false);
  const prompt = handoffPrompt(profile, rows, new Date().toISOString().slice(0, 10));
  return (
    <section className={css.handoff} aria-labelledby="handoff-h">
      <h2 id="handoff-h"><Icon of={MessagesSquare} size={22} /> Work on your application with Claude</h2>
      <p>Claude opens with your company and the best fits already written in. It reads the official notices and helps with a draft.</p>
      <div className={css.actions}>
        <a className="btn" href={claudeChatUrl(prompt)} target="_blank" rel="noopener noreferrer">Continue in Claude <Icon of={ExternalLink} size={16} /><span className="sr-only"> (opens claude.ai in a new tab)</span></a>
        <button type="button" className="btn btn-quiet" onClick={() => navigator.clipboard.writeText(MCP_ADDRESS).then(() => setCopied(true), () => setCopied(false))}>
          <Icon of={copied ? CircleCheck : Copy} size={16} /> {copied ? "Address copied" : "Copy connector address"}
        </button>
      </div>
      <p className={css.note}><Icon of={Plug} size={16} /> <span>First time? In Claude, add a custom connector with this address: <code>{MCP_ADDRESS}</code>. No login needed.</span></p>
      <p className={css.note}><Icon of={ShieldCheck} size={16} /> <span>Claude never files anything for you. The button passes your company name, website, place, services and these programme titles to Claude.</span></p>
    </section>
  );
}
