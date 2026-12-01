import type { MetadataRoute } from "next";

import { SITE_ORIGIN } from "@/lib/site";

/*
 * What search engines may index (2026-12-01): the public pages, and nothing
 * behind sign-in. The signed-in screens redirect a crawler to /login anyway,
 * so listing them only saves it the trip and keeps them out of results; the
 * review screens are 404 in production (lib/reviewRoutes.ts) and the API is
 * not for reading.
 */
const SIGNED_IN = [
  "/capture", "/discover", "/friends", "/games", "/hangyumi", "/home",
  "/invitations", "/listen", "/lookup", "/messages", "/notes", "/profile",
  "/pronunciation", "/recap", "/reports", "/review", "/scanner", "/shop",
  "/starweaver", "/vocabulary", "/wordvault", "/onboarding",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...SIGNED_IN, "/api/", "/auth/"],
    },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
    host: SITE_ORIGIN,
  };
}
