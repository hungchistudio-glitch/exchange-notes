import type { Metadata } from "next";

import { loadTranslations } from "@/lib/i18n";
import { loadLegalCopy } from "@/lib/legal";
import type { InterfaceLanguage } from "@/lib/appPreferences";
import { getInterfaceLanguageMeta } from "@/lib/languages";
import { getServerInterfaceLanguage } from "@/lib/preferences/serverPreferences";

export type InfoPageKind = "about" | "community" | "privacy" | "terms";

/*
 * Open Graph wants language_TERRITORY with an underscore ("zh_TW", "fr_FR"),
 * not the BCP-47 tag the document uses ("zh-Hant", "fr"). The speech tag
 * already carries a region for every interface language.
 */
export function openGraphLocale(language: InterfaceLanguage): string {
  return getInterfaceLanguageMeta(language).speechTag.replace("-", "_");
}

/* =========================================================
   What a link to one of these pages looks like when it leaves the app

   These four are the only routes in Exchange Notes a person can open
   without an account, which makes them the only ones that are ever pasted
   into a message, indexed, or previewed. They shipped carrying the root
   layout's metadata: every one of them titled "Exchange Notes" and
   described as a dictionary, which is neither what they are nor how anyone
   would find them.

   Read on the server from the same cookie the root layout reads, so a
   reader sharing the French page shares a French title rather than an
   English one — and so the title matches the first heading on the page
   that opens.
   ========================================================= */
export async function buildInfoMetadata(page: InfoPageKind): Promise<Metadata> {
  const language = await getServerInterfaceLanguage();
  const copy = (await loadTranslations(language)).info;

  const title = copy.nav[page];
  const description =
    page === "about"
      ? copy.about.tagline
      : page === "community"
        ? copy.community.intro
        : (await loadLegalCopy(language))[page].intro;

  /* "About Exchange Notes" already says whose it is: never "… · Exchange
     Notes" after it (the root layout's template adds it to the rest). */
  const named = title.includes("Exchange Notes");
  return {
    title: named ? { absolute: title } : title,
    description,
    openGraph: {
      title: named ? title : `${title} · Exchange Notes`,
      description,
      locale: openGraphLocale(language),
      type: "website",
    },
  };
}
