import type { NextConfig } from "next";

// STATIC_SITE=1 builds a plain folder of files that any web host can serve,
// such as GitHub Pages. There is no server in that build, so the reminder
// routes are left out and reminders only fire while the app is open.
const staticSite = process.env.STATIC_SITE === "1";

const nextConfig: NextConfig = {
  // Set when the app is served from a sub-folder, like /prayer-tracker.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  // The dev-only "N" badge sits bottom-left by default, right on top of the tab pill.
  devIndicators: { position: "top-right" },
  ...(staticSite
    ? { output: "export" as const, trailingSlash: true }
    : // These two need a server, so they are off in the static build.
      { cacheComponents: true, partialPrefetching: true }),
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
