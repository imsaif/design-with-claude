import type { MetadataRoute } from "next";

const BASE = "https://www.designwithclaude.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: `${BASE}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${BASE}/how-it-works`, lastModified, changeFrequency: "monthly", priority: 0.9 },
    { url: `${BASE}/design-research`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/design-research/calcom-accessibility-audit`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/design-research/ai-generated-frontends`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/design-research/ai-generated-frontends/data`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${BASE}/design-research/agentic-terminal`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/design-research/building-empathy-in-the-terminal`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/design-research/after-your-design-becomes-code`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/get-started`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${BASE}/library`, lastModified, changeFrequency: "weekly", priority: 0.7 },
    { url: `${BASE}/privacy`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];
}
