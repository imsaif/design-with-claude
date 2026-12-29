import { Fragment } from "react";
import Link from "next/link";

import { StudyArt } from "@/app/design-research/StudyArt";
import { HERO_LINE } from "@/lib/message";
import { USAGE, USAGE_AS_OF } from "@/lib/usage";
import { AddToClaude } from "./AddToClaude";
import { ClaudeMark } from "./ClaudeMark";
import { HomeDemo } from "./HomeDemo";
import { CopyInstallCommands } from "./CopyInstallCommands";
import { TryThis } from "./TryThis";
import GlyphBackground from "@/components/backgrounds/GlyphBackground";

// Home only. HERO_SUB stays the shared line for the library, search and link previews.
const HOME_SUB =
  "Get the design review you'd want from a senior colleague, right in Claude: what's broken, why it matters, and how\u00a0to\u00a0fix\u00a0it.";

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

// Three strongest pieces from /design-research.
const RESEARCH = [
  {
    href: "/design-research/ai-generated-frontends",
    art: "accessibility" as const,
    title: "The accessibility of AI-generated UI",
    hook: "We audited 123 frontends built by AI tools. 74% would fail a basic quality check.",
  },
  {
    href: "/design-research/calcom-accessibility-audit",
    art: "drift" as const,
    title: "Accessibility audit of Cal.com's open-source code",
    hook: "Every finding checked by hand, including the serious one the tool missed.",
  },
  {
    href: "/design-research/building-empathy-in-the-terminal",
    art: "empathy" as const,
    title: "Building empathy in the terminal",
    hook: "How dwic questions your assumptions about people without inventing users.",
  },
];

const ASOF_LABEL = new Date(`${USAGE_AS_OF}T00:00:00Z`).toLocaleDateString("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function HomeHero() {
  return (
    <div className="hb">
      <section className="hb-hero">
        <div className="hb-hero-text">
          <h1 className="hb-title">
            <span className="sr-only">{HERO_LINE}</span>
            {/* Words rise in; the product name then rolls through where it works and
                settles on "Claude" (one pass, under 5 seconds, CSS only). */}
            <span aria-hidden="true">
              {["A", "product", "designer", "inside"].map((word, i) => (
                <Fragment key={word}>
                  <span className="hb-word">
                    <span style={{ animationDelay: `${0.08 * i}s` }}>{word}</span>
                  </span>{" "}
                </Fragment>
              ))}
              <span className="hb-cycle">
                {["Claude.ai", "Cowork", "Claude Code", "Claude"].map((name, i, all) => (
                  <span
                    key={name}
                    style={{
                      animationDelay: `${0.32 + 1.8 * i}s${i < all.length - 1 ? `, ${0.32 + 1.8 * (i + 1)}s` : ""}`,
                    }}
                    className={i < all.length - 1 ? "hb-cycle-pass" : "hb-cycle-last"}
                  >
                    {name}
                  </span>
                ))}
              </span>
            </span>
          </h1>
          <div className="hb-note">
            <p className="hb-works">
              <ClaudeMark className="hb-works-mark" />
              <span>
                Works in <b>Claude.ai, Cowork and Claude Code</b>
              </span>
            </p>
          </div>
          <p className="hb-sub">{HOME_SUB}</p>

          <div className="hb-cta">
            <AddToClaude />
            <CopyInstallCommands
              label="Copy for Claude Code"
              copiedLabel="Copied, now paste"
              icon
            />
          </div>

          <TryThis />

          <dl className="hb-stats" aria-label="Usage">
            {USAGE.map(({ value, label }, i) => (
              <div key={label} className="hb-stat">
                <dt>
                  {label}
                  {i === 0 && (
                    <span className="hb-stat-asof">
                      Updated <time dateTime={USAGE_AS_OF}>{ASOF_LABEL}</time>
                    </span>
                  )}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="hb-teams">
            Using it at work?{" "}
            <Link href="/teams">Get it set up for your team&apos;s rules</Link>
          </p>
        </div>
      </section>

      {/* Right of the hero on laptops and up; hidden on smaller screens */}
      <div className="hb-demo">
        {/* Glyph field (Animate UI, via aiex) behind the answer, in place of the flat grey */}
        <HomeDemo />
      </div>

      {/* Below the first screen */}
      <section
        className="hb-specialists"
        aria-labelledby="hb-specialists-title"
      >
        <div className="hb-specialists-head">
          <h2 id="hb-specialists-title">Ask a specialist</h2>
          <p className="hb-brief">
            Not sure which one? Start with{" "}
            <code className="hb-chip">/design-brief</code> and it picks one for
            you.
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

      <section className="hb-research" aria-labelledby="hb-research-title">
        <div className="hb-research-bg" aria-hidden="true">
          <GlyphBackground className="h-full" canvasClassName="hb-glyph" />
        </div>
        <div className="hb-research-head">
          <h2 id="hb-research-title">Research</h2>
          <Link href="/design-research">See all research</Link>
        </div>
        <div className="hb-research-cards">
          {RESEARCH.map(({ href, art, title, hook }) => (
            <Link key={href} href={href} className="hb-rcard">
              <span className="hb-rcard-art" aria-hidden="true">
                <StudyArt kind={art} />
              </span>
              <span className="hb-rcard-title">{title}</span>
              <span className="hb-rcard-hook">{hook}</span>
              <span className="hb-rcard-link">Read the study</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
