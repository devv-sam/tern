import type { NextConfig } from "next";

// Set when another site proxies the dashboard under a path, e.g. BASE_PATH=/analytics (README "Serving under a path").
const basePath = process.env.BASE_PATH || undefined;

const nextConfig: NextConfig = {
  // Static assets only; the Worker serves out/ and owns every API route.
  output: "export",
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath ?? "" },
  images: { unoptimized: true },
  transpilePackages: ["common"],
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
