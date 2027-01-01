import type { InterfaceLanguage } from "@/lib/appPreferences";

import type { LegalCopy } from "./types";

export type { LegalCopy, LegalDocument, LegalSection } from "./types";

/*
 * The day the current privacy policy and terms took effect.
 *
 * One date for both documents and every language, so they can never drift
 * apart. Change it whenever either document changes in substance, and tell
 * readers before it takes effect when the change matters to them (the
 * policy promises that).
 */
/* 2026-11-20: the studio is run from New York City, and New York law governs (Chi).
   2026-11-22: energy cookies are energy capsules in both documents (PR #268);
   the date is the day that wording went out (Chi: 條款日期改成更新當天).
   2026-12-21: our own daily totals and crash reports, no AI in the EEA, the
   UK and Switzerland, blocking, and exporting.
   2026-12-30: a friend's message goes to AI only when its reader asks,
   encrypted nightly copies, where visits come from, Yumi's invitations, no
   web fonts for a reader's phone, and what is filled in for a kept word.
   2027-01-01: the day's short story, and how her pets are looked after. */
export const LEGAL_EFFECTIVE_DATE = "2027-01-01";

/* Five literal imports, so the bundler makes five chunks rather than one. */
const LOADERS: Record<InterfaceLanguage, () => Promise<{ default: LegalCopy }>> = {
  english: () => import("@/lib/legal/en"),
  "traditional-chinese": () => import("@/lib/legal/zh-TW"),
  spanish: () => import("@/lib/legal/es"),
  french: () => import("@/lib/legal/fr"),
  italian: () => import("@/lib/legal/it"),
  japanese: () => import("@/lib/legal/ja"),
  korean: () => import("@/lib/legal/ko"),
};

const cache = new Map<InterfaceLanguage, LegalCopy>();

export async function loadLegalCopy(language: InterfaceLanguage): Promise<LegalCopy> {
  const cached = cache.get(language);
  if (cached) return cached;
  const copy = (await (LOADERS[language] ?? LOADERS.english)()).default;
  cache.set(language, copy);
  return copy;
}

/** Already loaded, or null. Never starts a load. */
export function getLegalCopy(language: InterfaceLanguage): LegalCopy | null {
  return cache.get(language) ?? null;
}

/** "Effective 15 October 2026", in the page's own language. */
export function formatEffective(copy: LegalCopy, htmlLang: string): string {
  const [year, month, day] = LEGAL_EFFECTIVE_DATE.split("-").map(Number);
  const date = new Intl.DateTimeFormat(htmlLang, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
  return copy.effective.replace("{date}", date);
}
