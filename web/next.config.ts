import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        // /how-to-design-with-claude was merged into /how-it-works.
        source: "/how-to-design-with-claude",
        destination: "/how-it-works",
        permanent: true,
      },
      // The paid MCP sign-up (the V2 companion flow, then /get-started) was
      // retired on 2026-12-22: 16 sign-ups ever, no specialist use since
      // September. Old links and emailed setup links land on the home page.
      ...["/get-started", "/start", "/profile", "/install", "/companion", "/upgrade", "/account"].map(
        (source) => ({ source, destination: "/", permanent: false }),
      ),
    ];
  },
};

export default nextConfig;
