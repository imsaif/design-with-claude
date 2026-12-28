"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowPathIcon } from "@heroicons/react/24/outline";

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

/**
 * The home page's live answer. Replay remounts the answer body so the CSS
 * sequence runs again. The team line rises in once the answer has landed.
 */
export function HomeDemo() {
  const [run, setRun] = useState(0);

  return (
    <div className="hb-chat">
      <div className="hb-chat-head">
        <p className="hb-chat-caption">A real answer from the plugin, in Claude</p>
        <button type="button" className="hb-replay" onClick={() => setRun((n) => n + 1)}>
          <ArrowPathIcon aria-hidden="true" />
          Replay
        </button>
      </div>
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
      <p className="hb-offer">
        <b>Using it at work?</b>
        <Link href="/teams">Set it up for your team&apos;s rules →</Link>
      </p>
    </div>
  );
}
