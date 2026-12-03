import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // The dev-only "N" badge sits bottom-left by default, right on top of the tab pill.
  devIndicators: { position: "top-right" },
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
};

export default nextConfig;
