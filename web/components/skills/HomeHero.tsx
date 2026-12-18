import Link from "next/link";

import { HERO_LINE } from "@/lib/message";
import { USAGE } from "@/lib/usage";
import { AddToClaude } from "./AddToClaude";
import { ClaudeMark } from "./ClaudeMark";
import { CopyInstallCommands } from "./CopyInstallCommands";

// Home only. HERO_SUB stays the shared line for the library, search and link previews.
const HOME_SUB =
  "Get the design review you'd want from a senior colleague, right in Claude: what's broken, why it matters, and how to fix it.";

// Shortened from a real /design-critic answer in Claude.ai (18 Dec 2026).
const CRITIQUE = [
  { label: "Blocking: the grey button.", rest: "It reads as disabled." },
  { label: "Blocking: placeholders as labels.", rest: "They vanish as people type." },
  { label: "Significant: password rules appear only after a failure.", rest: "" },
];

// Each card is a command that answered this question in Claude.ai chat.
const SPECIALISTS = [
  {
    command: "/design-critic",
    ask: "Be honest, is this signup screen any good?",
    answer: "Problems ranked, each with a fix.",
  },
  {
    command: "/design-empathy",
    ask: "Who is our checkout actually for?",
    answer: "No invented personas. It tests what you believe.",
  },
  {
    command: "/information-architect",
    ask: "Why can't people find anything in our menu?",
    answer: "Which labels overlap, and how to regroup them.",
  },
];

export function HomeHero() {
  return (
    <div className="hb">
      <section className="hb-hero">
        <div className="hb-hero-text">
          <h1 className="hb-title">{HERO_LINE}</h1>
          <p className="hb-sub">{HOME_SUB}</p>

          <div className="hb-cta">
            <AddToClaude />
            <p className="hb-works">
              <ClaudeMark className="hb-works-mark" />
              <span>
                Works in{" "}
                <span className="sr-only">Claude.ai, Cowork and Claude Code</span>
                <span className="hb-works-name" aria-hidden="true" />
              </span>
            </p>
          </div>

          <p className="hb-note">
            Free and open source. Using Claude Code?{" "}
            <CopyInstallCommands label="Copy the install commands" />.
          </p>

          <dl className="hb-stats" aria-label="Usage">
            {USAGE.map(({ value, label }) => (
              <div key={label} className="hb-stat">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="hb-demo">
          <figure className="hb-chat">
            <figcaption className="hb-chat-head">
              A real answer from the plugin, in Claude
            </figcaption>
            <div className="hb-chat-body">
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
          </figure>
        </div>
      </section>

      <section className="hb-specialists" aria-labelledby="hb-specialists-title">
        <div className="hb-specialists-head">
          <h2 id="hb-specialists-title">Ask a specialist</h2>
          <p className="hb-brief">
            Not sure which one? Start with <code className="hb-chip">/design-brief</code>{" "}
            and it picks one for you.
          </p>
          <Link href="/library">See every specialist</Link>
        </div>
        <div className="hb-cards">
          {SPECIALISTS.map(({ command, ask, answer }) => (
            <article key={command} className="hb-card">
              <code className="hb-chip">{command}</code>
              <h3>&ldquo;{ask}&rdquo;</h3>
              <p>{answer}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
