"use client";

import { useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { ArrowPathIcon } from "@heroicons/react/24/outline";

import { TeamRequestForm } from "@/components/teams/TeamRequestForm";
import { ClaudeMark } from "./ClaudeMark";

// Shortened from a real /design-critic review of a client's shop in Claude.ai with a
// browser (interview, 28 Dec 2026). Shop and brand names removed on purpose.
const CRITIQUE = [
  { label: "Blocking: 5.0 stars, zero reviews.", rest: "The rating has nothing behind it." },
  {
    label: "Blocking: \u201c100% Organic\u201d, no certificate.",
    rest: "Nothing on the site backs the claim.",
  },
  {
    label: "Significant: the cart asks for a login.",
    rest: "Checkout itself doesn\u2019t need one.",
  },
];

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
          <p className="hb-chat-caption">Shortened from a real client review, names removed</p>
          <button type="button" className="hb-replay" onClick={() => setRun((n) => n + 1)}>
            <ArrowPathIcon aria-hidden="true" />
            Replay
          </button>
        </div>
        <div className="hb-chat-body" key={run}>
          <p className="hb-ask">
            <span className="hb-type">
              <code>/design-critic</code> Review my client&apos;s shop.
            </span>
          </p>
          <p className="hb-status">
            <ClaudeMark className="hb-status-mark" />
            Opened the live shop in the browser: 11 pages, desktop only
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
            <b>Not checked:</b> mobile. The browser disconnected.
          </p>
          <p className="hb-stream hb-d5 hb-note-line">
            <b>Your call:</b> keep the organic claim, or take it down?
          </p>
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
            ← Back to the answer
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
