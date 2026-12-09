import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page here reads live data (bookings, settings), so we keep the
  // simpler "dynamic by default" rendering model instead of Cache Components.
  cacheComponents: false,
  // Don't generate AGENTS.md notes for AI coding tools.
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
