import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components stays off: every page depends on the session, and streaming a static
  // shell first would turn the 404 that non-admins get into a 200.
  experimental: {
    // Room for a 2 MB banner plus the form around it (see src/config/limits.ts).
    serverActions: { bodySizeLimit: "3mb" },
  },
  // Read from disk while building a deck, which the bundler cannot see.
  outputFileTracingIncludes: { "/**": ["./assets/fonts/*.ttf"] },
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
