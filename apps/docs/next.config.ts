import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";

const withMDX = createMDX();

const config: NextConfig = {
  reactStrictMode: true,
  // Serve each page as Markdown at /docs/<page>.md (and .txt) for LLMs.
  async rewrites() {
    return [
      {
        destination: "/llms.mdx/docs/:path*.md",
        source: "/docs/:path*.md",
      },
      {
        destination: "/llms.mdx/docs/:path*.txt",
        source: "/docs/:path*.txt",
      },
    ];
  },
};

export default withMDX(config);
