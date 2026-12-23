import { createGetUrl } from "fumadocs-core/source";

const trimSlash = (url: string) => url.replace(/\/$/, "");

/** Public facts about the docs site, shared by layout, metadata and SEO routes. */
export const SITE = {
  /** The Tramus web app the docs link back to. */
  appUrl: trimSlash(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://tramus.vercel.app",
  ),
  description:
    "Learn how to send API requests, use environments and map request flows on the canvas with Tramus.",
  name: "Tramus",
  // Set NEXT_PUBLIC_DOCS_URL to the docs deployment's domain.
  url: trimSlash(
    process.env.NEXT_PUBLIC_DOCS_URL ?? "https://tramus-docs.vercel.app",
  ),
} as const;

export const appName = SITE.name;
export const docsRoute = "/docs";
export const docsImageRoute = "/og/docs";

export const gitConfig = {
  branch: "main",
  /** Where the MDX pages live in the monorepo, for "Edit on GitHub". */
  contentDir: "apps/docs/content/docs",
  repo: "tramus",
  user: "AjayRajNegi",
};

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, "image.png"];

  return { segments, url: getImageUrl(segments, page.locale) };
}
