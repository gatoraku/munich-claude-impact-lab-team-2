"use client";
import { useState } from "react";
import type { MatrixRow } from "@/lib/matrix";
import type { Profile } from "@/lib/types";
import { claudeChatUrl, handoffPrompt, MCP_ADDRESS } from "@/lib/claude-handoff";

/**
 * Act 7 of the landing story: a bar pinned at the top once results exist. It is the non-captive
 * trust move — "you don't have to stay here". Collapsed, it is one line and a button; expanded, it
 * morphs open (CSS height + opacity, under ~220ms) to reveal the full ClaudeHandoff content.
 * This replaces the bottom-of-matrix placement; App renders this at the top instead.
 */
export function ClaudeHandoffBar({ profile, rows }: { profile: Profile; rows: MatrixRow[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="handoff-bar" role="region" aria-label="Take Max to Claude">
      <div className="handoff-bar-row">
        <p className="handoff-bar-line">You don&rsquo;t have to stay here. Take Max to Claude&nbsp;&rarr;</p>
        <button type="button" className="btn btn-quiet handoff-bar-toggle" aria-expanded={open} aria-controls="handoff-bar-panel" onClick={() => setOpen((v) => !v)}>
          {open ? "Hide" : "How it works"}
        </button>
      </div>
      <div id="handoff-bar-panel" className={"handoff-bar-panel" + (open ? " open" : "")} hidden={!open}>
        <ClaudeHandoff profile={profile} rows={rows} />
      </div>
    </div>
  );
}

/** After the matrix: open a Claude chat that already knows the company and the best fits, and can read the details through our connector. */
export function ClaudeHandoff({ profile, rows }: { profile: Profile; rows: MatrixRow[] }) {
  const [copied, setCopied] = useState(false);
  const prompt = handoffPrompt(profile, rows, new Date().toISOString().slice(0, 10));
  async function copy() {
    try { await navigator.clipboard.writeText(MCP_ADDRESS); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* the address is shown, so it can be copied by hand */ }
  }
  return (
    <section className="handoff" aria-labelledby="handoff-h">
      <h2 id="handoff-h">Ask Claude about these results</h2>
      <p>Opens a new Claude chat with your company and the best fits already written in. Claude reads the official notices through our connector, answers your questions and helps you prepare an application draft. It cannot file anything for you: you submit on the official page.</p>
      <div className="handoff-actions">
        <a className="btn" href={claudeChatUrl(prompt)} target="_blank" rel="noopener noreferrer">Continue in Claude <span className="sr-only">(opens claude.ai in a new tab)</span></a>
        <button type="button" className="btn btn-quiet" onClick={copy}>{copied ? "Address copied" : "Copy connector address"}</button>
      </div>
      <p className="handoff-note">First time: in Claude, open Settings, Connectors, Add custom connector, and paste <code>{MCP_ADDRESS}</code>. No login needed. The company name, website, place, services and the shown programme titles go to Anthropic when you press the button; nothing is sent before.</p>
    </section>
  );
}
