import { DETECTION_CONFIDENCE_FLOOR, detectLanguage } from "@/lib/languageDetection";
import { englishForms } from "@/lib/lexicon/englishForms";
import { otherLanguage } from "@/lib/lexicon/languageRouting";
import type { LexiconEntry } from "@/lib/lexicon/types";
import type { LanguageCode } from "@/lib/languages";
import { translateWithMyMemory } from "@/lib/translation/myMemory";
import {
  chineseInCedict,
  englishInCedict,
  headwordOf,
  type CedictEntry,
} from "@/lib/vocabulary/ccCedict";
import {
  cardLanguagesFor,
  lookupByHand,
  ownLanguages,
  type LookupLanguages,
} from "@/lib/vocabulary/handWritten";

/* =========================================================
   The best this server can do with no model

   Three things, asked in this order:

   - The dictionaries written by hand (handWritten.ts): about four thousand
     everyday words in all seven languages, and twenty-three thousand more
     between English and Chinese (Chi, 2026-12-29).
   - CC-CEDICT, bundled (ccCedict.ts): Chinese explained in English, a
     hundred and seventy thousand words of it, and never a word of Spanish,
     French, Italian, Japanese or Korean.
   - A plain translation service that is not Gemini (MyMemory), for whatever
     both of them miss.

   When all three have nothing, the honest answer is "not this one": stated,
   with the word echoed back, and with `translationUnavailable` set, so that
   every surface says so rather than filling the gap with something invented.
   ========================================================= */

type DictionaryApiDefinition = {
  example?: string;
};

type DictionaryApiMeaning = {
  partOfSpeech?: string;
  definitions?: DictionaryApiDefinition[];
};

type DictionaryApiEntry = {
  word?: string;
  meanings?: DictionaryApiMeaning[];
};

/** What the caller already knows about which languages are in play. */
export type OfflineLookupContext = LookupLanguages & {
  /**
   * Only what is on this server's own disk. The preview beside every lookup
   * asks this way: with the network in it, measured on 2026-10-01, the
   * instant half took four to five seconds.
   */
  instant?: boolean;
};

/** What the query is taken to be, and what the card should hold. */
type Languages = {
  queryLanguage: LanguageCode;
  source: LanguageCode;
  gloss: LanguageCode;
};

function normalizePartOfSpeech(value?: string) {
  const normalized = value?.trim().toLocaleLowerCase("en-US") ?? "";

  if (normalized.includes("verb")) return "verb";
  if (normalized.includes("adjective")) return "adjective";
  if (normalized.includes("noun")) return "noun";
  if (normalized.includes("phrase")) return "phrase";
  return "";
}

/**
 * Canned sentences, in the only two languages this file can write.
 *
 * They are templates and the response says so — `degraded` on the route,
 * which every surface turns into a visible note plus a retry. They exist
 * because a word with no sentence at all reads as a broken card, not because
 * anyone thinks they teach usage.
 */
function createExamples(englishText: string, chineseText: string) {
  return {
    en: `Today I learned the word “${englishText}”.`,
    "zh-TW": `我今天學會了「${chineseText}」這個詞。`,
  };
}

/** A CC-CEDICT answer, with either of its two languages at the head. */
function entryFromCedict(
  { english, chinese, partOfSpeech, category }: CedictEntry,
  { queryLanguage, source, gloss }: Languages,
): LexiconEntry {
  const examples = createExamples(english, chinese);
  const chineseLeads = source === "zh-TW";

  return {
    term: chineseLeads ? chinese : english,
    translation: chineseLeads ? english : chinese,
    partOfSpeech,
    termExample: chineseLeads ? examples["zh-TW"] : examples.en,
    translationExample: chineseLeads ? examples.en : examples["zh-TW"],
    confidence: "medium",
    category,
    termLanguage: source,
    translationLanguage: gloss,
    queryLanguage,
    kind: "word",
    highlight: null,
  };
}

async function fetchEnglishDictionary(query: string) {
  try {
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(query)}`,
      { signal: AbortSignal.timeout(3500) },
    );

    if (!response.ok) return null;

    const entries = (await response.json()) as DictionaryApiEntry[];
    const entry = entries[0];
    const meaning = entry?.meanings?.find((candidate) => candidate.partOfSpeech);
    const example = meaning?.definitions?.find(
      (definition) => definition.example,
    )?.example;

    return {
      word: entry?.word?.trim() || query,
      partOfSpeech: meaning?.partOfSpeech,
      example: example?.trim(),
    };
  } catch {
    return null;
  }
}

/**
 * The word is not in any dictionary here and the model never answered, so the
 * only thing known is what the learner typed. That side is echoed back and the
 * other side is left empty for the UI to explain.
 *
 * This used to return "待確認" (or "Meaning to confirm" going the other way)
 * in the empty slot and wrap a sentence around it. Nothing downstream could
 * tell that apart from a real translation: it was read aloud, given its own
 * pinyin and zhuyin, and written into the learner's vocabulary as the meaning
 * of the word they had just looked up.
 *
 * The empty side is the language the card rule wanted for the headword, where
 * that is not the one typed: a French learner who typed "mow" is short a
 * French word, not an English one.
 */
function unresolvedEntry(
  query: string,
  { queryLanguage, source, gloss }: Languages,
): LexiconEntry {
  const missing = source === queryLanguage ? gloss : source;

  return {
    term: query.slice(0, 240),
    translation: "",
    partOfSpeech: "other",
    termExample: "",
    translationExample: "",
    confidence: "low",
    category: "other",
    termLanguage: queryLanguage,
    // A card whose two sides are one language is refused by the database.
    translationLanguage:
      missing === queryLanguage
        ? otherLanguage(queryLanguage, [queryLanguage, missing])
        : missing,
    queryLanguage,
    kind: "word",
    highlight: null,
    translationUnavailable: true,
  };
}

/* ---------- which languages ---------- */

const HAN = /\p{Script=Han}/u;

/** The languages written in the letters that settle nothing. */
const LATIN: ReadonlySet<LanguageCode> = new Set(["en", "es", "fr", "it"]);

/** The language a text no hand-written dictionary has is taken to be in. */
function languageOf(query: string, { source, roles }: OfflineLookupContext): LanguageCode {
  const detection = detectLanguage(query);
  const own = ownLanguages(roles);

  // Characters alone: Japanese to someone who has to do with it and not with Chinese.
  if (detection.hanAlone) return own.includes("ja") && !own.includes("zh-TW") ? "ja" : "zh-TW";

  /*
   * A guess the spelling is not sure of gives way to a language the reader
   * has to do with ("hirondelle" looks faintly Spanish, and is what a learner
   * of French met), and so does no evidence at all ("kerfuffle"). Never to
   * the language being studied whatever its letters: that filed the English
   * of someone learning Japanese as Japanese.
   */
  const guess = detection.language;
  const theirs = own.find((language) => LATIN.has(language));
  const believed =
    guess && (own.includes(guess) || detection.confidence >= DETECTION_CONFIDENCE_FLOOR);

  return source ?? (believed ? guess : theirs) ?? guess ?? detection.candidates[0] ?? roles.learning;
}

/** And the two languages of the card for a text in it. */
const languagesFor = (
  queryLanguage: LanguageCode,
  context: OfflineLookupContext,
): Languages => ({ queryLanguage, ...cardLanguagesFor(queryLanguage, context) });

const isBetween = ({ source, gloss }: Languages, one: LanguageCode, other: LanguageCode) =>
  (source === one && gloss === other) || (source === other && gloss === one);

/* ---------- CC-CEDICT ---------- */

/** What the big dictionary has for a word typed in Chinese, between Chinese and English. */
function chineseFromCedict(
  query: string,
  context: OfflineLookupContext,
): LexiconEntry | null {
  const languages = languagesFor("zh-TW", context);
  if (!isBetween(languages, "en", "zh-TW")) return null;

  const entry = chineseInCedict(query);
  if (!entry) return null;
  if (languages.source === "zh-TW") return entryFromCedict(entry, languages);

  // Someone learning English is after a word to say, not an explanation.
  const english = headwordOf(entry.english);
  return english ? entryFromCedict({ ...entry, english }, languages) : null;
}

/**
 * The same for one typed in English, as typed or as the plural it may be of.
 *
 * Asked of any Latin letters that are not one of the reader's other languages:
 * "triage" looks French, and the entry has to lead back to it to be shown.
 */
function englishFromCedict(
  query: string,
  context: OfflineLookupContext,
  { queryLanguage }: Languages,
): { entry: CedictEntry; languages: Languages } | null {
  const theirs = queryLanguage !== "en" && ownLanguages(context.roles).includes(queryLanguage);
  const languages = languagesFor("en", context);
  if (theirs || !isBetween(languages, "en", "zh-TW")) return null;

  const plurals = englishForms(query.trim().toLocaleLowerCase("en-US"))
    .filter(({ only }) => !only)
    .map(({ form }) => form);

  for (const form of [query, ...plurals]) {
    const entry = englishInCedict(form);
    if (entry) return { entry, languages };
  }

  return null;
}

/**
 * An English headword enriched from the free dictionary API.
 *
 * Runs whatever the gloss language is, because the part of speech and the
 * example sentence are facts about the English word rather than about the
 * pairing. Where there is no translation, that half stays empty rather than
 * invented.
 */
async function enrichEnglish(entry: LexiconEntry): Promise<LexiconEntry> {
  const dictionaryEntry = await fetchEnglishDictionary(entry.term);
  if (!dictionaryEntry) return entry;

  const term = dictionaryEntry.word.slice(0, 240);

  return {
    ...entry,
    term,
    partOfSpeech:
      normalizePartOfSpeech(dictionaryEntry.partOfSpeech) || entry.partOfSpeech,
    termExample:
      dictionaryEntry.example?.slice(0, 240) ||
      (entry.translationUnavailable
        ? // Nothing to quote a translation against, and a generic English
          // sentence next to a blank meaning reads as a half-loaded answer.
          ""
        : createExamples(term, entry.translation).en),
  };
}

async function lookupBigDictionary(
  query: string,
  context: OfflineLookupContext,
  languages: Languages,
): Promise<LexiconEntry> {
  const { queryLanguage } = languages;
  let card = languages;
  let entry: LexiconEntry | null = null;

  if (queryLanguage === "zh-TW") {
    entry = chineseFromCedict(query, context);
  } else if (!HAN.test(query)) {
    const found = englishFromCedict(query, context, languages);
    if (found) {
      card = found.languages;
      entry = entryFromCedict(found.entry, card);
    }
  }

  entry ??= unresolvedEntry(query, card);

  return card.queryLanguage === "en" && card.source === "en" && !context.instant
    ? enrichEnglish(entry)
    : entry;
}

/* ---------- the answer ---------- */

/**
 * The best this server can do with no model: see the note at the top. Always
 * returns something — an entry that admits it has no translation is still a
 * usable answer, and the route needs a value.
 */
export async function lookupOffline(
  query: string,
  context: OfflineLookupContext,
  translate: typeof translateWithMyMemory = translateWithMyMemory,
): Promise<LexiconEntry> {
  const byHand = lookupByHand(query, context);
  if (byHand) return byHand;

  const languages = languagesFor(languageOf(query, context), context);
  const { queryLanguage, source, gloss } = languages;
  const entry = await lookupBigDictionary(query, context, languages);

  if (!entry.translationUnavailable || context.instant || source === gloss) return entry;

  /*
   * Both sides the card rule asked for. A French learner who typed "chair"
   * needs a French headword as well as a gloss; a side that is the reader's
   * own text needs no translating.
   */
  const [term, translation] = await Promise.all([
    source === queryLanguage
      ? Promise.resolve(query)
      : translate(query, queryLanguage, source),
    gloss === queryLanguage
      ? Promise.resolve(query)
      : translate(query, queryLanguage, gloss),
  ]);

  if (!term || !translation) return entry;

  return {
    term: term.slice(0, 240),
    translation: translation.slice(0, 240),
    partOfSpeech: "other",
    termExample: "",
    translationExample: "",
    confidence: "medium",
    category: "other",
    termLanguage: source,
    translationLanguage: gloss,
    queryLanguage,
    kind: "word",
    highlight: null,
    basicTranslation: true,
  };
}
