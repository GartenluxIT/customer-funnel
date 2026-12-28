import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Dag, Week, Maand and Flex are now one page, Overzicht ("/"). Old links and bookmarks land on the same period.
  // Not permanent, so browsers do not remember them if this changes again.
  async redirects() {
    return [
      { source: "/week", destination: "/?preset=last7", permanent: false },
      { source: "/month", destination: "/?preset=lastMonth", permanent: false },
      // Flex without a period in the URL used to show last month; with a period, that period is passed on as it is
      {
        source: "/flex",
        missing: [
          { type: "query", key: "preset" },
          { type: "query", key: "startDate" },
        ],
        destination: "/?preset=lastMonth",
        permanent: false,
      },
      { source: "/flex", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;