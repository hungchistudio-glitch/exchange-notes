import { type InterfaceLanguage } from "@/lib/appPreferences";
import {
  INTERFACE_LANGUAGE_CODE,
  type LanguageCode,
} from "@/lib/languages";
import { loadTranslations } from "@/lib/i18n";
import { insertValues } from "@/lib/utils";
import type { TranslationLanguage } from "@/lib/i18n/types";

/* =========================================================
   Yumi's reminder, in the two languages the reader actually has

   The push was one hardcoded string — "Yumi 想你了 · Yumi misses you" — sent
   to everybody. A reader whose interface is Spanish and who is learning
   Italian was reminded in neither of their languages.

   It is bilingual on purpose, and stays bilingual: the interface language so
   the reminder is understood, and the language being learned because a
   notification is a free moment of contact with it. This is a language app;
   the reminder to come back may as well teach a sentence.

   With a word of the reader's own that is due (lib/push/dueWord.ts;
   2026-12-21) the word is the title, said in the interface language only: a
   title that named it twice would be cut off before the second half. The
   body stays in both.
   ========================================================= */

/** The two halves of a notification, already joined. */
export type YumiReminderCopy = {
  title: string;
  body: string;
};

/** How the two languages are joined, matching the original's shape. */
const SEPARATOR = " · ";

/*
 * Which interface language writes a given language's half.
 *
 * The two sets happen to be the same five, so every learning language has a
 * dictionary — but they are separate types and nothing guarantees they stay
 * aligned. Falling back to English is better than failing to remind anyone.
 */
const DICTIONARY_FOR: Record<LanguageCode, TranslationLanguage> = {
  en: "english",
  "zh-TW": "traditional-chinese",
  es: "spanish",
  fr: "french",
  it: "italian",
  ja: "japanese",
  ko: "korean",
};

function dictionaryFor(code: LanguageCode): TranslationLanguage {
  return DICTIONARY_FOR[code] ?? "english";
}

/** The dictionaries of the two languages the reader has, the interface's first. */
function dictionariesFor(
  interfaceLanguage: InterfaceLanguage,
  learningLanguage: LanguageCode | null | undefined,
) {
  const interfaceCode = INTERFACE_LANGUAGE_CODE[interfaceLanguage] ?? "en";

  /* An account with no learning language yet reads in one language. */
  const codes: LanguageCode[] =
    learningLanguage && learningLanguage !== interfaceCode
      ? [interfaceCode, learningLanguage]
      : [interfaceCode];

  return Promise.all(codes.map((code) => loadTranslations(dictionaryFor(code))));
}

/*
 * Two dictionaries can still say the same thing if their translated copy
 * happens to match. Comparing what came out is what catches that, rather than
 * trusting that two different codes mean two different sentences.
 */
const inBoth = (sentences: readonly string[]) => [...new Set(sentences)].join(SEPARATOR);

/**
 * The reminder, written in the reader's interface language and the one they
 * are learning.
 *
 * The same language twice is written once. A reader learning English with an
 * English interface gets "Yumi misses you", not "Yumi misses you · Yumi
 * misses you", which is the kind of thing that only shows up on the one
 * account nobody tested with.
 */
export async function yumiReminderCopy(
  interfaceLanguage: InterfaceLanguage,
  learningLanguage: LanguageCode | null | undefined,
  word?: string | null,
): Promise<YumiReminderCopy> {
  const dictionaries = await dictionariesFor(interfaceLanguage, learningLanguage);

  if (word) {
    return {
      title: insertValues(dictionaries[0].stay.pushWordTitle, { word }),
      body: inBoth(dictionaries.map((dictionary) => dictionary.stay.pushWordBody)),
    };
  }

  return {
    title: inBoth(dictionaries.map((dictionary) => dictionary.settings.yumiReminders.pushTitle)),
    body: inBoth(dictionaries.map((dictionary) => dictionary.settings.yumiReminders.pushBody)),
  };
}

/**
 * The last one to someone who has stayed away (lib/push/reminderRhythm.ts;
 * Chi, 2026-12-28): it says so, and asks for nothing.
 */
export async function yumiLastReminderCopy(
  interfaceLanguage: InterfaceLanguage,
  learningLanguage: LanguageCode | null | undefined,
): Promise<YumiReminderCopy> {
  const dictionaries = await dictionariesFor(interfaceLanguage, learningLanguage);

  return {
    title: inBoth(dictionaries.map((dictionary) => dictionary.settings.yumiReminders.lastPushTitle)),
    body: inBoth(dictionaries.map((dictionary) => dictionary.settings.yumiReminders.lastPushBody)),
  };
}
