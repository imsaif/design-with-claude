"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowPathIcon } from "@heroicons/react/24/outline";

import { TeamRequestForm } from "@/components/teams/TeamRequestForm";
import { ClaudeMark } from "./ClaudeMark";

// Shortened from a real /design-critic answer in Claude.ai (18 Dec 2026).
const CRITIQUE = [
  { label: "Blocking: the grey button.", rest: "It reads as disabled." },
  {
    label: "Blocking: placeholders as labels.",
    rest: "They vanish as people type.",
  },
  {
    label: "Significant: password rules appear only after a failure.",
    rest: "",
  },
];

type Tab = "answer" | "team";
const TABS: { id: Tab; label: string }[] = [
  { id: "answer", label: "See an answer" },
  { id: "team", label: "Set up for your team" },
];

/**
 * The home page's demo panel. Opens on a real answer; a second tab holds the
 * team pack form. Nothing switches by itself: when the answer finishes, a
 * prompt offers the form. Both panels stay mounted so typed answers survive a
 * tab change. Replay remounts the answer body so the CSS sequence runs again.
 */
export function HomeDemo() {
  const id = useId();
  const [tab, setTab] = useState<Tab>("answer");
  const [run, setRun] = useState(0);
  const [focusKey, setFocusKey] = useState(0);
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ answer: null, team: null });

  const openTeam = () => {
    setTab("team");
    setFocusKey((n) => n + 1);
  };

  // Arrow keys move between tabs (WAI-ARIA tabs pattern, automatic activation).
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const next: Tab = e.key === "Home" ? "answer" : e.key === "End" ? "team" : tab === "answer" ? "team" : "answer";
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="hb-chat">
      <div className="hb-chat-head">
        <div className="hb-tabs" role="tablist" aria-label="Design With Claude">
          {TABS.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${t.id}`}
              aria-controls={`${id}-panel-${t.id}`}
              aria-selected={tab === t.id}
              tabIndex={tab === t.id ? 0 : -1}
              className="hb-tab"
              onClick={() => (t.id === "team" ? openTeam() : setTab("answer"))}
              onKeyDown={onTabKey}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === "answer" && (
          <button type="button" className="hb-replay" onClick={() => setRun((n) => n + 1)}>
            <ArrowPathIcon aria-hidden="true" />
            Replay
          </button>
        )}
      </div>

      <div
        role="tabpanel"
        id={`${id}-panel-answer`}
        aria-labelledby={`${id}-tab-answer`}
        hidden={tab !== "answer"}
      >
        <p className="hb-chat-caption">A real answer from the plugin, in Claude</p>
        <div className="hb-chat-body" key={run}>
          <p className="hb-ask">
            <span className="hb-type">
              <code>/design-critic</code> Be honest, is this signup screen any good?
            </span>
          </p>
          <p className="hb-status">
            <ClaudeMark className="hb-status-mark" />
            Preparing a critique from the described design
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
        </div>
        {/* Outside the replayed body so it doesn't vanish on Replay; rises in once the answer has landed */}
        <div className="hb-offer">
          <p className="hb-offer-text">
            <b>Using it at work?</b>
            <span>We&apos;ll set Claude up to follow your team&apos;s design rules.</span>
          </p>
          <button type="button" className="hb-offer-btn" onClick={openTeam}>
            Set up for your team
          </button>
        </div>
      </div>

      <div
        role="tabpanel"
        id={`${id}-panel-team`}
        aria-labelledby={`${id}-tab-team`}
        hidden={tab !== "team"}
        className="hb-team"
      >
        <p className="hb-team-lede">
          Tell us your team&apos;s design rules. We&apos;ll make a pack by hand that sets Claude up
          to follow them, and email it to you. Free while we learn what teams need.
        </p>
        <TeamRequestForm compact focusKey={focusKey} />
      </div>
    </div>
  );
}
