import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    { path: "", priority: 1 },
    { path: "/editor", priority: 0.8 },
    { path: "/canvas", priority: 0.8 },
  ];
  return pages.map(({ path, priority }) => ({
    changeFrequency: "monthly",
    priority,
    url: `${SITE.url}${path}`,
  }));
}
