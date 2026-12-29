"use client";

import { useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { ArrowPathIcon } from "@heroicons/react/24/outline";

import { TeamRequestForm } from "@/components/teams/TeamRequestForm";
import { ClaudeMark } from "./ClaudeMark";

// Shortened from a real /design-critic review of a designer's own studio site, run in
// the Claude desktop app with a browser (interview, 28 Dec 2026). Names removed on
// purpose. The choices are plain lines: the desktop app shows them as cards, Claude.ai
// as text, so the demo promises only the text.
const CRITIQUE = [
  {
    label: "Blocking: the proof contradicts itself.",
    rest: "A case study says Next.js; the site runs WordPress.",
  },
  { label: "Blocking: the contact email is misspelt.", rest: "Enquiries may never arrive." },
  { label: "Significant: white on orange, 3.2:1.", rest: "Text needs 4.5:1." },
];

const CHOICES = ["Pause and fix (recommended)", "Fix the email first", "Keep it live"];

/**
 * The home page's live answer. Replay remounts the answer body so the CSS
 * sequence runs again. The team line rises in once the answer has landed;
 * it swaps the answer for the team pack form in place (a plain link to /teams
 * without JavaScript). Both views stay mounted so typed answers survive.
 */
export function HomeDemo() {
  const [run, setRun] = useState(0);
  const [view, setView] = useState<"answer" | "team">("answer");
  const [focusKey, setFocusKey] = useState(0);
  const offerRef = useRef<HTMLAnchorElement>(null);

  const openTeam = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new tab: let it go to /teams
    e.preventDefault();
    setView("team");
    setFocusKey((n) => n + 1);
  };

  const backToAnswer = () => {
    setView("answer");
    requestAnimationFrame(() => offerRef.current?.focus());
  };

  return (
    <div className="hb-chat">
      <div className="hb-view" data-off={view !== "answer" || undefined} inert={view !== "answer"}>
        <div className="hb-chat-head">
          <p className="hb-chat-caption">A real designer&apos;s review in Claude, shortened, names removed</p>
          <button type="button" className="hb-replay" onClick={() => setRun((n) => n + 1)}>
            <ArrowPathIcon aria-hidden="true" />
            Replay
          </button>
        </div>
        <div className="hb-chat-body" key={run}>
          <p className="hb-ask">
            <span className="hb-type">
              <code>/design-critic</code> Here&apos;s my studio&apos;s site. Help me.
            </span>
          </p>
          <p className="hb-status">
            <ClaudeMark className="hb-status-mark" />
            Opened the live site in the browser, desktop and mobile
          </p>
          <p className="hb-stream hb-d0">Ranked worst first:</p>
          <ol className="hb-list">
            {CRITIQUE.map(({ label, rest }, i) => (
              <li key={label} className={`hb-stream hb-d${i + 1}`}>
                <span className="hb-num" aria-hidden="true">
                  0{i + 1}
                </span>
                <span>
                  <b>{label}</b>
                  {rest && ` ${rest}`}
                </span>
              </li>
            ))}
          </ol>
          <p className="hb-stream hb-d4 hb-note-line">
            <b>Not checked:</b> the contact form and load speed.
          </p>
          <p className="hb-stream hb-d5 hb-note-line">
            <b>Your call:</b> keep sending prospects to the site, or pause until it&apos;s fixed?
          </p>
          <ol className="hb-stream hb-d6 hb-choices">
            {CHOICES.map((c, i) => (
              <li key={c}>
                <span aria-hidden="true">{"ABC"[i]}</span>
                {c}
              </li>
            ))}
          </ol>
        </div>
        <p className="hb-offer">
          <b>Using it at work?</b>
          <Link href="/teams" ref={offerRef} onClick={openTeam}>
            Set it up for your team&apos;s rules →
          </Link>
        </p>
      </div>

      <div className="hb-view hb-team" data-off={view !== "team" || undefined} inert={view !== "team"}>
        <div className="hb-chat-head">
          <button type="button" className="hb-back" onClick={backToAnswer}>
            ← Back to the review
          </button>
        </div>
        <div className="hb-team-body" style={{ flex: 1 }}>
          <h2 className="hb-team-title">Set Claude up for your team</h2>
          <p className="hb-team-lede">
            Tell us your team&apos;s design rules. We&apos;ll make a pack by hand that sets Claude
            up to follow them, and email it to you. Free while we learn what teams need.
          </p>
          <TeamRequestForm compact focusKey={focusKey} />
        </div>
      </div>
    </div>
  );
}
