import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static assets only; the Worker serves out/ and owns every API route.
  output: "export",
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
