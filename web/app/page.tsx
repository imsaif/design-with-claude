import { Nav } from "@/components/skills/Nav";
import { HomeHero } from "@/components/skills/HomeHero";
import { Footer } from "@/components/skills/Footer";

export default function LandingPage() {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Nav />
      <main id="main-content">
        <HomeHero />
      </main>
      <Footer />
    </>
  );
}
