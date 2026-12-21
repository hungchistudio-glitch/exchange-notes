import type { MetadataRoute } from "next";

import type { InterfaceLanguage } from "@/lib/appPreferences";
import { HOME_ADDRESSES } from "@/lib/i18n/firstVisit";
import { canonicalHome, homeAlternates } from "@/lib/landing/homeMetadata";
import { SITE_ORIGIN } from "@/lib/site";

/** The public pages, for search engines to find (2026-12-01), the landing in each language (2026-12-21). */
export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(
    Object.entries(homeAlternates()).map(([tag, path]) => [tag, `${SITE_ORIGIN}${path}`]),
  );
  const homes = (Object.keys(HOME_ADDRESSES) as InterfaceLanguage[]).map((language) => ({
    url: `${SITE_ORIGIN}${canonicalHome(language)}`,
    changeFrequency: "weekly" as const,
    priority: language === "english" ? 1 : 0.9,
    alternates: { languages },
  }));

  return [
    ...homes,
    { url: `${SITE_ORIGIN}/about`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_ORIGIN}/login`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_ORIGIN}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_ORIGIN}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
