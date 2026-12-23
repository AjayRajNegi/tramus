import type { MetadataRoute } from "next";
import { SITE } from "@/lib/shared";
import { source } from "@/lib/source";

export default function sitemap(): MetadataRoute.Sitemap {
  return source.getPages().map((page) => ({
    changeFrequency: "weekly",
    priority: page.url === "/docs" ? 1 : 0.7,
    url: `${SITE.url}${page.url}`,
  }));
}
