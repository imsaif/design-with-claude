import Link from "next/link";
import {
  ChatBubbleLeftRightIcon,
  ClipboardDocumentListIcon,
  EyeIcon,
} from "@heroicons/react/24/outline";

import { SKILLS } from "@/app/data/skills";
import { HERO_LINE, HERO_SUB } from "@/lib/message";
import { AddToClaude } from "./AddToClaude";
import { CopyInstallCommands } from "./CopyInstallCommands";

// Requests people can type as they are, each answered by a different skill.
const EXAMPLES = [
  {
    icon: ChatBubbleLeftRightIcon,
    ask: "Be honest, is this signup screen any good?",
    answer:
      "Get the problems ranked by how much they hurt, with a reason and a direction for each.",
  },
  {
    icon: ClipboardDocumentListIcon,
    ask: "People keep abandoning this form. Why?",
    answer:
      "Find the fields, labels and error messages that get in people's way, and what to change.",
  },
  {
    icon: EyeIcon,
    ask: "Can someone using a screen reader get through this?",
    answer:
      "See where they would get stuck, and how to fix it against the accessibility guidelines.",
  },
];

export function HomeHero() {
  return (
    <div className="gs">
      <section className="gs-hero">
        <div className="gs-hero-stack">
          <h1 className="gs-hero-title">{HERO_LINE}</h1>
          <p className="gs-hero-sub">{HERO_SUB}</p>
          <AddToClaude />
          <p className="home-install-note">
            Free and open source. Using Claude Code? Adding it here turns it on
            there too, or{" "}
            <CopyInstallCommands label="copy the install commands" /> for the
            full version.
          </p>
        </div>

        <div className="home-examples">
          <h2 className="home-examples-title">Then just ask</h2>
          <div className="gs-cards gs-cards--three">
            {EXAMPLES.map(({ icon: Icon, ask, answer }) => (
              <article key={ask} className="gs-card">
                <Icon className="gs-card-icon" aria-hidden="true" />
                <h3 className="gs-card-title">&ldquo;{ask}&rdquo;</h3>
                <p className="gs-card-body">{answer}</p>
              </article>
            ))}
          </div>
          <Link href="/library" className="home-examples-link">
            See all {SKILLS.length} skills
          </Link>
        </div>
      </section>
    </div>
  );
}
