import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@tramus/ui", "@tramus/protocol"],
};

export default nextConfig;
