import type { MetadataRoute } from "next";
import { SITE } from "@/lib/shared";

export default function robots(): MetadataRoute.Robots {
  return {
    host: SITE.url,
    rules: { allow: "/", disallow: ["/api/"], userAgent: "*" },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
