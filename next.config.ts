import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // /en/learn/ -> /en/learn/index.html, so the files work on any plain web server.
  trailingSlash: true,
  reactCompiler: true,
  agentRules: false,
  experimental: { globalNotFound: true },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
