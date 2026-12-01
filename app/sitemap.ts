import type { MetadataRoute } from "next";

import { SITE_ORIGIN } from "@/lib/site";

/** The public pages, for search engines to find (2026-12-01). */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_ORIGIN}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_ORIGIN}/about`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_ORIGIN}/login`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_ORIGIN}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_ORIGIN}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
