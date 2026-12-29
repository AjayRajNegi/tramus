/** Public facts about the site, shared by metadata, robots, sitemap and JSON-LD. */
export const SITE = {
  description:
    "Send API requests, inspect responses and map how they connect on a visual canvas. Runs in your browser: nothing to download.",
  // Set NEXT_PUBLIC_DOCS_URL to the docs deployment (apps/docs).
  docsUrl: (
    process.env.NEXT_PUBLIC_DOCS_URL ?? "https://tramus-docs.vercel.app"
  ).replace(/\/$/, ""),
  name: "Tramus",
  repo: "https://github.com/AjayRajNegi/tramus",
  tagline: "API testing in your browser",
  // Set NEXT_PUBLIC_SITE_URL when the site moves to its own domain.
  url: (
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://tramus.vercel.app"
  ).replace(/\/$/, ""),
} as const;
