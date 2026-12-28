import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components stays off: every page depends on the session, and streaming a static
  // shell first would turn the 404 that non-admins get into a 200.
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
