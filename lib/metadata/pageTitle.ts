import type { Metadata } from "next";

import { loadTranslations } from "@/lib/i18n";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { getServerInterfaceLanguage } from "@/lib/preferences/serverPreferences";

/*
 * A page's name in the tab, the app switcher, a bookmark and the history, in
 * the reader's interface language (Chi, 2026-12-09: 分頁標題在地化). Every
 * signed-in page used to be "Exchange Notes", and the games' "Yumi's games"
 * stayed English in every language. The root layout's template adds
 * "· Exchange Notes" (app/layout.tsx); the name is the one the page's own
 * heading or the navigation already uses, so the two always agree.
 *
 * Read from the same cookie the root layout reads; on the computer's
 * phone-width column, the shell takes the title from its frame
 * (app/phone-frame).
 */
export async function pageTitle(pick: (t: TranslationDictionary) => string): Promise<Metadata> {
  const t = await loadTranslations(await getServerInterfaceLanguage());
  return { title: pick(t) };
}
