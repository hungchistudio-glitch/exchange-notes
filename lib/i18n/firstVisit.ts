import { GUESSED_LANGUAGE_COOKIE } from "@/lib/appPreferences";
import type { InterfaceLanguage } from "@/lib/appPreferences";

/* =========================================================
   The language of a first visit (Chi, 2026-12-21: 自動用對方手機的語言,
   七語各自的首頁網址)

   Until now a visitor who had chosen nothing got English, whatever their
   phone was in, on an app that speaks seven languages. Two things answer
   for them now, in this order:

   1. The address. /ja is the landing page in Japanese, for a link someone
      shares and for a search engine, which has no phone to read.
   2. The browser's own languages (Accept-Language).

   Neither is a choice. A guess is written to the same cookie the choice
   uses, because the server and the browser must read one answer, but with
   GUESSED_LANGUAGE_COOKIE beside it. A language the reader picks clears that
   mark (setInterfaceLanguage), and a picked language is never overridden:
   not by the browser, and not by an address either.

   proxy.ts applies it; nothing here touches a request.
   ========================================================= */

/** Beside the language cookie while that language is only a guess. */
export { GUESSED_LANGUAGE_COOKIE };

/** The landing page's address in each language. "/" itself follows the browser. */
export const HOME_ADDRESSES: Record<InterfaceLanguage, string> = {
  english: "/en",
  "traditional-chinese": "/zh-tw",
  spanish: "/es",
  french: "/fr",
  italian: "/it",
  japanese: "/ja",
  korean: "/ko",
};

const LANGUAGE_BY_ADDRESS = new Map(
  (Object.entries(HOME_ADDRESSES) as Array<[InterfaceLanguage, string]>).map(
    ([language, address]) => [address, language],
  ),
);

/** The language an address names, or null for every other page. */
export function languageOfAddress(path: string): InterfaceLanguage | null {
  return LANGUAGE_BY_ADDRESS.get(path) ?? null;
}

/** An address of these typed in other letters, /zh-TW above all: as it is written. Null for one already so, and for every other page. */
export function tidyAddress(path: string): string | null {
  const written = path.toLowerCase();
  return written !== path && LANGUAGE_BY_ADDRESS.has(written) ? written : null;
}

/*
 * By primary subtag. Every Chinese reads as Traditional: it is the Chinese
 * this app is written in, and nearer to a reader of Simplified than English.
 */
const LANGUAGE_BY_SUBTAG: Record<string, InterfaceLanguage> = {
  en: "english",
  zh: "traditional-chinese",
  es: "spanish",
  fr: "french",
  it: "italian",
  ja: "japanese",
  ko: "korean",
};

/**
 * The first language in an Accept-Language header that the app speaks.
 * Null when there is no header (most crawlers) or none of them is ours.
 */
export function languageFromHeader(header: string | null): InterfaceLanguage | null {
  if (!header) return null;

  const ranked = header
    .slice(0, 500)
    .split(",")
    .map((part, index) => {
      const [tag, ...parameters] = part.trim().toLowerCase().split(";");
      const quality = parameters.map((value) => value.trim()).find((value) => value.startsWith("q="));
      const q = quality ? Number(quality.slice(2)) : 1;
      return { subtag: tag.split("-")[0], q: Number.isFinite(q) ? q : 0, index };
    })
    .filter(({ q }) => q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);

  for (const { subtag } of ranked) {
    if (Object.hasOwn(LANGUAGE_BY_SUBTAG, subtag)) return LANGUAGE_BY_SUBTAG[subtag];
  }
  return null;
}

export type FirstVisitAnswer =
  /** Nothing to do: the reader chose, or there is nothing to go by. */
  | { kind: "keep" }
  /** Render in this language, and remember it as a guess. */
  | { kind: "guess"; language: InterfaceLanguage }
  /** An address in a language the reader did not pick: their own landing page. */
  | { kind: "own-home" };

export function answerFirstVisit({ path, stored, guessed, acceptLanguage }: {
  path: string;
  /** The language cookie, already checked; null when absent or unreadable. */
  stored: InterfaceLanguage | null;
  /** Whether that cookie is only a guess. */
  guessed: boolean;
  acceptLanguage: string | null;
}): FirstVisitAnswer {
  const addressed = languageOfAddress(path);

  if (stored && !guessed) {
    return addressed && addressed !== stored ? { kind: "own-home" } : { kind: "keep" };
  }
  if (addressed) {
    return addressed === stored ? { kind: "keep" } : { kind: "guess", language: addressed };
  }
  if (stored) return { kind: "keep" };

  const language = languageFromHeader(acceptLanguage);
  return language ? { kind: "guess", language } : { kind: "keep" };
}
