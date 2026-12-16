import { Nav } from "@/components/skills/Nav";
import { InstallBanner } from "@/components/skills/InstallBanner";
import { SkillsDirectory } from "@/components/skills/SkillsDirectory";
import { EcosystemLinks } from "@/components/skills/EcosystemLinks";
import { Footer } from "@/components/skills/Footer";
import { SKILLS, CATEGORIES } from "@/app/data/skills";
import { HERO_LINE, HERO_SUB } from "@/lib/message";

export const metadata = {
  title: `${SKILLS.length} free design skills for Claude | dwic`,
  description: `${HERO_SUB} ${SKILLS.length} free skills across ${CATEGORIES.length} categories, in one plugin.`,
  alternates: {
    canonical: "/library",
  },
};

export default function LibraryPage() {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Nav />
      <main id="main-content">
        <section className="skills-hero">
          <h1>{HERO_LINE}</h1>
          <p className="skills-hero-sub">{HERO_SUB}</p>
          <InstallBanner />
        </section>
        <SkillsDirectory />
        <EcosystemLinks />
      </main>
      <Footer />
    </>
  );
}
