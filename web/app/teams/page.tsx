import { Nav } from "@/components/skills/Nav";
import { Footer } from "@/components/skills/Footer";
import { TeamRequestForm } from "@/components/teams/TeamRequestForm";
import styles from "../design-research/research.module.css";

const PAGE_TITLE = "For teams";
const PAGE_DESCRIPTION =
  "Using Design With Claude at work? Tell us your team's design rules and we'll send a pack that makes Claude follow them.";

export const metadata = {
  title: `${PAGE_TITLE} · designwithclaude`,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/teams" },
};

export default function TeamsPage() {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Nav />
      <main id="main-content" className={styles.page}>
        <p className={styles.eyebrow}>For teams</p>
        <h1 className={styles.title}>Make Claude follow your team&apos;s design rules</h1>
        <p className={styles.lede}>
          Tell us how your team designs. We&apos;ll make a pack by hand that sets up Design With
          Claude for your rules, tokens and reviews, and email it to you. Free while we learn
          what teams need.
        </p>
        <TeamRequestForm />
      </main>
      <Footer />
    </>
  );
}
