import type { Metadata } from "next";

import type { InterfaceLanguage } from "@/lib/appPreferences";
import { loadTranslations } from "@/lib/i18n";
import { HOME_ADDRESSES } from "@/lib/i18n/firstVisit";
import { openGraphLocale } from "@/lib/info/metadata";
import { INTERFACE_LANGUAGE_CODE, getInterfaceLanguageMeta } from "@/lib/languages";
import { SITE_ORIGIN } from "@/lib/site";

/* =========================================================
   What a search engine and a pasted link are told about the landing page

   One page in seven languages, each at its own address (Chi, 2026-12-21).
   "/" follows the visitor's browser, so it is the one to offer when none of
   the others fits (x-default); a crawler, which names no language, reads it
   in English, so it is also the English page, and /en points back to it
   rather than competing with it.
   ========================================================= */

const LANGUAGES = Object.keys(HOME_ADDRESSES) as InterfaceLanguage[];

/** The address search engines should keep for this language. */
export function canonicalHome(language: InterfaceLanguage): string {
  return language === "english" ? "/" : HOME_ADDRESSES[language];
}

/** Every language's address, by the tag a search engine reads. */
export function homeAlternates(): Record<string, string> {
  return {
    ...Object.fromEntries(
      LANGUAGES.map((language) => [getInterfaceLanguageMeta(language).htmlLang, canonicalHome(language)]),
    ),
    "x-default": "/",
  };
}

/** The app, said in the vocabulary search engines read (schema.org). */
export async function homeStructuredData(language: InterfaceLanguage) {
  const { landingDescription } = (await loadTranslations(language)).meta;
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Exchange Notes",
    url: `${SITE_ORIGIN}${canonicalHome(language)}`,
    description: landingDescription,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any",
    inLanguage: LANGUAGES.map((each) => INTERFACE_LANGUAGE_CODE[each]),
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
}

/**
 * `canonical` is the page's own language's address, except on "/", which is
 * always itself however it was drawn.
 */
export async function buildHomeMetadata(
  language: InterfaceLanguage,
  canonical: string,
): Promise<Metadata> {
  const { landingTitle: title, landingDescription: description } = (
    await loadTranslations(language)
  ).meta;

  return {
    /* Its own whole title, not "… · Exchange Notes": it already says it. */
    title: { absolute: title },
    description,
    alternates: { canonical, languages: homeAlternates() },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "Exchange Notes",
      locale: openGraphLocale(language),
      url: canonical,
    },
    /* The large card, so the preview picture (opengraph-image.png, drawn by
       scripts/landing-og-image.mjs) shows at its size. */
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}
