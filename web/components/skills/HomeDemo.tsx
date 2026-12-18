"use client";

import { useState } from "react";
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

/** The home page's chat demo. Replay remounts the body so the CSS sequence runs again. */
export function HomeDemo() {
  const [run, setRun] = useState(0);

  return (
    <figure className="hb-chat">
      <figcaption className="hb-chat-head">
        <span>A real answer from the plugin, in Claude</span>
        <button
          type="button"
          className="hb-replay"
          onClick={() => setRun((n) => n + 1)}
        >
          <ArrowPathIcon aria-hidden="true" />
          Replay
        </button>
      </figcaption>
      <div className="hb-chat-body" key={run}>
        <p className="hb-ask">
          <span className="hb-type">
            <code>/design-critic</code> Be honest, is this signup screen any
            good?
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
    </figure>
  );
}
