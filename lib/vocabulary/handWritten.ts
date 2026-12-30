import "server-only";

import { DETECTION_CONFIDENCE_FLOOR, detectLanguage } from "@/lib/languageDetection";
import { LANGUAGE_CODES, type LanguageCode } from "@/lib/languages";
import { dictionaryForms } from "@/lib/lexicon/dictionaryForms";
import { resolveCardLanguages, type LanguageRoles } from "@/lib/lexicon/languageRouting";
import type { LexiconEntry } from "@/lib/lexicon/types";
import { findObjectWord } from "@/lib/vision/objectLexicon";
import { coreWordEntry, findCoreWord } from "@/lib/vocabulary/coreLexicon";
import { findGameCard } from "@/lib/vocabulary/gameCards";
import { formAsTyped, normalizeTyped, type CoreWord } from "@/lib/vocabulary/lexiconIndex";
import {
  chineseSenses,
  findSettledChinese,
  findWiderWord,
  type Meanings,
} from "@/lib/vocabulary/widerWords";

/* =========================================================
   The dictionaries written by hand, asked as one (2026-12-29)

   Four of them, each asked before the next:

   - coreLexicon.ts: four thousand everyday words in all seven languages.
   - lib/vision/objectLexicon.ts: the four hundred things the camera knows,
     in all seven too.
   - widerWords.ts: twenty-three thousand more between English and Chinese,
     and what a word means where one Chinese word will not do.
   - gameCards.ts: the word games' cards, all seven languages again.

   A word is asked for as typed in every one of them before any is asked for
   the form it may be of ("saw" is a 鋸子 before it is "see"), and in one
   language before the next. Nothing here asks the network, and nothing here
   guesses: a word none of them has is null, and offlineLookup.ts takes over.
   ========================================================= */

/** What is known about the languages in play. */
export type LookupLanguages = {
  /** The query's language, when something has decided it. */
  source?: LanguageCode | null;
  /** The language the reader asked the card to lead in, if they asked. */
  head?: LanguageCode | null;
  /** What the reader studies, reads, and grew up with. */
  roles: LanguageRoles;
};

/** The languages this reader has to do with, the one being learnt first. */
export function ownLanguages({ learning, support, native }: LanguageRoles): LanguageCode[] {
  return [...new Set([learning, support, ...(native ? [native] : [])])];
}

/** The two languages the card holds, for a text typed in this one. */
export function cardLanguagesFor(
  typed: LanguageCode,
  { head, roles }: LookupLanguages,
): { source: LanguageCode; gloss: LanguageCode } {
  const { headLanguage, glossLanguage } = resolveCardLanguages(typed, roles);

  return {
    source: head ?? headLanguage,
    gloss: head && head === glossLanguage ? headLanguage : glossLanguage,
  };
}

/* ---------- in which languages ---------- */

const ONLY_KANA = /^[\p{Script=Hiragana}\p{Script=Katakana}ー\s]+$/u;

/**
 * The languages to look a text up in, in order.
 *
 * A script settles it, or nearly: kana is Japanese and Hangul Korean, and
 * characters alone are Chinese unless the reader has to do with Japanese.
 *
 * Latin letters settle nothing. The spelling's guess goes first only where it
 * names one of the reader's own languages. It takes "dance", "fire" and
 * "insurance" for French, and to a reader who has nothing to do with French
 * those are English words: so their own languages and English are asked, then
 * the guess, then the rest. A word none of the reader's own has is still
 * found where it belongs ("mangiare", met on a menu).
 */
function languagesToAsk(
  query: string,
  { source, roles }: LookupLanguages,
): LanguageCode[] {
  const detection = detectLanguage(query);
  const own = ownLanguages(roles);

  if (detection.hanAlone) {
    const mine = own.filter((language) => language === "zh-TW" || language === "ja");
    return mine.includes("ja") ? [...new Set<LanguageCode>([...mine, "zh-TW"])] : ["zh-TW"];
  }

  const guess = source ?? detection.language;
  if (guess && (guess === "zh-TW" || guess === "ja" || guess === "ko")) return [guess];

  const guessed = guess ? [guess] : [];
  return [
    ...new Set<LanguageCode>(
      guess && own.includes(guess)
        ? [guess, ...own, "en", ...LANGUAGE_CODES]
        : [...own, "en", ...guessed, ...LANGUAGE_CODES],
    ),
  ];
}

/* ---------- under which form ---------- */

type Form = { form: string; only?: CoreWord["partOfSpeech"] };

/** The text as typed, then what a dictionary may list it under. */
function formsOf(query: string, language: LanguageCode): Form[] {
  const forms: Form[] = [{ form: query }, ...dictionaryForms(query, language)];

  // "to park" is what one does with a car and not the 公園; "to go" is a phrase of its own.
  return language === "en" && /^\s*to\s+\S/i.test(query)
    ? [{ form: query, only: "phrase" }, { form: query, only: "verb" }, ...forms]
    : forms;
}

/* ---------- the card ---------- */

type Card = { source: LanguageCode; gloss: LanguageCode };

/** What was found, and how many ways of saying it the other side of the card has room for. */
type Found = { word: CoreWord; ways?: number; basic?: boolean };

const isEnglishOrChinese = (language: LanguageCode) => language === "en" || language === "zh-TW";

/** A word's forms on one side: the headword is one word, a gloss may be two or three. */
function sideOf(
  { word, ways = 1 }: Found,
  language: LanguageCode,
  { source }: Card,
  typed: { language: LanguageCode; form: string },
): string {
  const forms = word.forms[language];

  /*
   * The side that was typed is shown as it was typed: "film" stays "film"
   * where the entry says "movie" first. All but kana, which is a word's
   * reading as often as its spelling, and the list has the spelling.
   */
  if (language === typed.language && !(language === "ja" && ONLY_KANA.test(typed.form))) {
    return formAsTyped(forms, typed.form, language) ?? forms[0];
  }

  return language === source ? forms[0] : forms.slice(0, ways).join("；");
}

function cardOf(
  found: Found,
  card: Card,
  typed: { language: LanguageCode; form: string },
): LexiconEntry | null {
  const { word } = found;
  if (!word.forms[card.source][0] || !word.forms[card.gloss][0]) return null;

  const { basicTranslation, ...entry } = coreWordEntry(
    word,
    card.source,
    card.gloss,
    typed.language,
  );

  return {
    ...entry,
    term: sideOf(found, card.source, card, typed),
    translation: sideOf(found, card.gloss, card, typed),
    /*
     * Marked as the seven-language dictionary's always were: an answer that
     * is not waited out and asked for again. The others are not, so a word
     * the wider lists took over from CC-CEDICT still gets its example
     * sentences when the model turns out to be free a moment later.
     */
    ...(found.basic ? { basicTranslation } : {}),
  };
}

/* ---------- the four of them, in order ---------- */

const NONE: readonly string[] = [];

/** The everyday meanings of one English word, as a word of a dictionary. */
const wordOfMeanings = ({ english, senses }: Meanings): CoreWord => ({
  partOfSpeech: senses[0].partOfSpeech,
  category: senses[0].category,
  forms: {
    en: [english],
    "zh-TW": [...new Set(senses.map(({ chinese }) => chinese))],
    es: NONE, fr: NONE, it: NONE, ja: NONE, ko: NONE,
  },
});

/** One of the camera's words, which are all of them things. */
function cameraWord(form: string, language: LanguageCode, only: Form["only"]): CoreWord | null {
  const thing = only && only !== "noun" ? null : findObjectWord(form, language);

  return (
    thing && {
      partOfSpeech: "noun",
      category: "objects",
      forms: Object.fromEntries(
        LANGUAGE_CODES.map((code) => [code, [thing[code]]]),
      ) as unknown as CoreWord["forms"],
    }
  );
}

/** Everything the four have for one form, the first to be believed first. */
function* found(
  { form, only }: Form,
  language: LanguageCode,
  card: Card,
  nearby: boolean,
): Generator<Found | null> {
  const betweenTheTwo = isEnglishOrChinese(card.source) && isEnglishOrChinese(card.gloss);
  const core = findCoreWord(form, language, { inflected: false, only });
  const camera = nearby ? cameraWord(form, language, only) : null;

  if (betweenTheTwo && language === "en") {
    const meanings = chineseSenses(form, only);
    yield meanings && { word: wordOfMeanings(meanings), ways: Infinity };

    // "the rest", word for word, before another list reads it as a rest one takes.
    const phrase = /\s/.test(form.trim()) ? findWiderWord(form, language, only) : null;
    const written = phrase && normalizeTyped(phrase.forms.en[0]) === normalizeTyped(form);
    yield written ? { word: phrase, ways: 2 } : null;
  }
  if (betweenTheTwo && language === "zh-TW") {
    const word = findSettledChinese(form);
    yield word && { word };
  }

  // A thing seen through the camera is called what the camera calls it.
  if (!betweenTheTwo) yield camera && { word: camera };
  yield core && { word: core, basic: true };
  if (!nearby) return;
  if (betweenTheTwo) yield camera && { word: camera };

  const wider = betweenTheTwo ? findWiderWord(form, language, only) : null;
  yield wider && { word: wider, ways: 2 };

  const game = findGameCard(form, language, only);
  yield game && { word: game };
}

/** The card for a text one of the hand-written dictionaries has; null when none does. */
export function lookupByHand(query: string, context: LookupLanguages): LexiconEntry | null {
  const own = ownLanguages(context.roles);
  const guess = context.source ?? detectLanguage(query).language;

  for (const language of languagesToAsk(query, context)) {
    const card = cardLanguagesFor(language, context);
    if (card.source === card.gloss) continue;

    // Elsewhere only the everyday words count: an English "chat" is nobody's cat.
    const nearby = own.includes(language) || language === "en" || language === guess;

    for (const form of formsOf(query, language)) {
      for (const hit of found(form, language, card, nearby)) {
        const entry = hit && cardOf(hit, card, { language, form: form.form });
        if (entry) return entry;
      }
    }
  }

  return null;
}

/**
 * Whether this text is a word of `language` that one of them has, as typed or
 * under its dictionary form: evidence the spelling alone cannot give.
 */
export function isListedWord(text: string, language: LanguageCode): boolean {
  return formsOf(text, language).some(
    ({ form, only }) =>
      findCoreWord(form, language, { inflected: false, only }) !== null ||
      cameraWord(form, language, only) !== null ||
      findWiderWord(form, language, only) !== null ||
      findGameCard(form, language, only) !== null,
  );
}

/**
 * The language a text is spelled like, where that is worth telling anyone:
 * the spelling is sure of it, and nothing here knows better.
 *
 * Four hundred everyday English words are spelled like another language's
 * ("dance", "fire", "insurance"), so a word that English or one of the
 * reader's own languages has is not called French on the strength of its
 * ending. And characters alone are as much Japanese as Chinese to a reader
 * who has to do with Japanese.
 */
export function languageOfSpelling(query: string, roles: LanguageRoles): LanguageCode | null {
  const { language, confidence, hanAlone } = detectLanguage(query);
  if (!language || confidence < DETECTION_CONFIDENCE_FLOOR) return null;

  const own = ownLanguages(roles);
  if (hanAlone && own.includes("ja")) return null;
  if (own.includes(language)) return language;

  const known = [...new Set<LanguageCode>([...own, "en"])];
  return known.some((mine) => mine !== language && isListedWord(query, mine)) ? null : language;
}
