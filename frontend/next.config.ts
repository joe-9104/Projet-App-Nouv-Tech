import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Django routes require their trailing slash (`/api/auth/login/`). The API
  // proxy (app/api/[...path]/route.ts) forwards the exact pathname, so Next
  // must not strip it.
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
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
