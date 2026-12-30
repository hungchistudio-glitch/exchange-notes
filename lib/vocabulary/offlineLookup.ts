import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

import { detectLanguage } from "@/lib/languageDetection";
import {
  otherLanguage,
  resolveCardLanguages,
  type LanguageRoles,
} from "@/lib/lexicon/languageRouting";
import type { LexiconEntry } from "@/lib/lexicon/types";
import { LANGUAGE_CODES, type LanguageCode } from "@/lib/languages";
import type { VocabularyCategory } from "@/lib/types/app";
import { lemmaCandidates } from "@/lib/lexicon/inflection";
import { findObjectWord, objectWordEntry, type ObjectWord } from "@/lib/vision/objectLexicon";
import { translateWithMyMemory } from "@/lib/translation/myMemory";
import { coreWordEntry, findCoreWordIn, hasCoreForm } from "@/lib/vocabulary/coreLexicon";

/* =========================================================
   The dictionaries that are already on the disk

   Two, asked in this order (the camera's object words come before both, or
   between them when the card is English and Chinese):

   - The built-in five-language dictionary (coreLexicon.ts, added
     2026-09-28): about eighteen hundred everyday words and phrases in
     English, Chinese, Spanish, French and Italian, answering any pairing.
   - CC-CEDICT, bundled, which maps English to Chinese and back and nothing
     else — it has never held a word of Spanish, French or Italian.

   Then, in lookupOffline, the basic translation service for whatever both
   of them miss.

   Which is the whole reason this file asks which languages it is being
   asked about. Before the app taught five languages, "the offline
   dictionary" and "the pair" were the same two languages and the question
   could not come up. Now a reader studying French can reach this path with
   the model unreachable, and when a word is in neither dictionary and the
   basic service has nothing either, the honest answer is "not this one" — stated,
   with the word echoed back, and with `translationUnavailable` set so every
   surface says so rather than filling the gap with something invented.
   ========================================================= */

const HAN_PATTERN = /\p{Script=Han}/u;
const INDEX_PATH = join(
  process.cwd(),
  "data",
  "cc-cedict-vocabulary-index.json.gz",
);

type OfflineTuple = [
  englishText: string,
  chineseText: string,
  partOfSpeech: string,
  category: VocabularyCategory,
];

type OfflineIndex = {
  version: number;
  chinese: Record<string, OfflineTuple>;
  english: Record<string, OfflineTuple>;
};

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
export type OfflineLookupContext = {
  /** The query's language, when something has decided it. */
  source?: LanguageCode | null;
  /**
   * The language the reader asked the card to lead in, if they asked.
   *
   * Honoured the same way the model honours it, which here mostly means
   * admitting defeat: this index speaks English and Chinese, so a request for
   * an Italian headword has no answer without a network.
   */
  head?: LanguageCode | null;
  /** What the reader studies, reads, and grew up with. */
  roles: LanguageRoles;
};

let offlineIndex: OfflineIndex | null = null;

function normalizeLookupText(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en-US");
}

function getOfflineIndex() {
  if (offlineIndex) return offlineIndex;

  const compressed = readFileSync(INDEX_PATH);
  const parsed = JSON.parse(gunzipSync(compressed).toString("utf8")) as OfflineIndex;

  if (
    parsed.version !== 1 ||
    typeof parsed.chinese !== "object" ||
    typeof parsed.english !== "object"
  ) {
    throw new Error("The offline vocabulary index has an unsupported format.");
  }

  offlineIndex = parsed;
  return parsed;
}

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
    termExample: `Today I learned the word “${englishText}”.`,
    translationExample: `我今天學會了「${chineseText}」這個詞。`,
  };
}

/** The two sides of an index row, put in the order the caller asked for. */
function entryFromTuple(
  tuple: OfflineTuple,
  source: LanguageCode,
  gloss: LanguageCode,
): LexiconEntry {
  const [englishText, chineseText, partOfSpeech, category] = tuple;

  const resolvedPartOfSpeech =
    partOfSpeech === "phrase" && !/\s/.test(englishText) ? "noun" : partOfSpeech;

  const chineseIsSource = source === "zh-TW";
  const examples = createExamples(englishText, chineseText);

  return {
    term: chineseIsSource ? chineseText : englishText,
    translation: chineseIsSource ? englishText : chineseText,
    partOfSpeech: resolvedPartOfSpeech,
    termExample: chineseIsSource
      ? examples.translationExample
      : examples.termExample,
    translationExample: chineseIsSource
      ? examples.termExample
      : examples.translationExample,
    confidence: "medium",
    category,
    termLanguage: source,
    translationLanguage: gloss,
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
 * The word is not in the offline index and the model never answered, so the
 * only thing known is what the learner typed. That side is echoed back and the
 * other side is left empty for the UI to explain.
 *
 * This used to return "待確認" (or "Meaning to confirm" going the other way)
 * in the empty slot and wrap a sentence around it. Nothing downstream could
 * tell that apart from a real translation: it was read aloud, given its own
 * pinyin and zhuyin, and written into the learner's vocabulary as the meaning
 * of the word they had just looked up.
 */
function unresolvedEntry(
  query: string,
  source: LanguageCode,
  gloss: LanguageCode,
): LexiconEntry {
  /*
   * The two sides can collide on this path and only on this path.
   *
   * When the card rule promotes a lookup to the language being studied — a
   * French learner typing an English word — the gloss it chose is the support
   * language, which is the very language the reader typed in. There is no
   * French to promote to without a model, so the headword falls back to their
   * own text, and the gloss has to move out of its way.
   *
   * Guarded here rather than at each caller because a row whose two sides are
   * the same language is refused by the database, and a card that renders one
   * would ask PronunciationBlock for the same annotation twice.
   */
  const glossLanguage =
    gloss === source ? otherLanguage(source, [source, gloss]) : gloss;

  return {
    term: query.slice(0, 240),
    translation: "",
    partOfSpeech: "other",
    termExample: "",
    translationExample: "",
    confidence: "low",
    category: "other",
    termLanguage: source,
    translationLanguage: glossLanguage,
    kind: "word",
    highlight: null,
    translationUnavailable: true,
  };
}

/**
 * An English headword enriched from the free dictionary API.
 *
 * Runs whatever the gloss language is, because the part of speech and the
 * example sentence are facts about the English word rather than about the
 * pairing. Only the translation half depends on the index having Chinese for
 * it, and when it does not, that half stays empty rather than invented.
 */
async function lookupEnglish(
  query: string,
  tuple: OfflineTuple | undefined,
  gloss: LanguageCode,
): Promise<LexiconEntry | null> {
  const dictionaryEntry = await fetchEnglishDictionary(query);

  if (!dictionaryEntry && !tuple) return null;

  const chineseIsUsable = gloss === "zh-TW" && Boolean(tuple);

  const base = chineseIsUsable
    ? entryFromTuple(tuple as OfflineTuple, "en", gloss)
    : unresolvedEntry(query, "en", gloss);

  const term = (dictionaryEntry?.word || base.term).slice(0, 240);

  return {
    ...base,
    term,
    partOfSpeech:
      normalizePartOfSpeech(dictionaryEntry?.partOfSpeech) || base.partOfSpeech,
    termExample:
      dictionaryEntry?.example?.slice(0, 240) ||
      (base.translationUnavailable
        ? // Nothing to quote a translation against, and a generic English
          // sentence next to a blank meaning reads as a half-loaded answer.
          ""
        : createExamples(term, base.translation).termExample),
  };
}

/**
 * The best this server can do with no model.
 *
 * The on-disk dictionary first; then, for anything it cannot translate, a
 * plain translation from a service that is not Gemini (MyMemory), marked as
 * basic. Always returns something — an entry that admits it has no
 * translation is still a usable answer, and the route needs a value.
 */
export async function lookupOffline(
  query: string,
  context: OfflineLookupContext,
  translate: typeof translateWithMyMemory = translateWithMyMemory,
): Promise<LexiconEntry> {
  const entry = await lookupDictionary(query, context);
  if (!entry.translationUnavailable) return entry;

  const { queryLanguage, source, gloss } = resolveOfflineLanguages(query, context);
  if (source === gloss) return entry;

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

/** Which language the query is in, and which two the card should hold. */
function resolveOfflineLanguages(query: string, context: OfflineLookupContext) {
  const isChinese = HAN_PATTERN.test(query);

  const queryLanguage =
    context.source ??
    (isChinese
      ? "zh-TW"
      : (detectLanguage(query).language ?? context.roles.learning));

  return { queryLanguage, ...cardLanguagesFor(queryLanguage, context) };
}

/** The two languages the card rule asks for, for a query in this language. */
function cardLanguagesFor(
  queryLanguage: LanguageCode,
  context: OfflineLookupContext,
) {
  const resolved = resolveCardLanguages(queryLanguage, context.roles);

  const source = context.head ?? resolved.headLanguage;
  const gloss =
    context.head && context.head === resolved.glossLanguage
      ? resolved.headLanguage
      : resolved.glossLanguage;

  return { source, gloss };
}

/*
 * The languages to look a query up in, in order. Only the one the caller is
 * sure of, when it is sure; otherwise the guess first, then the reader's
 * own languages, then the rest — a short word is often two languages'
 * word ("casa"), and the reader's own are the likelier meaning.
 */
function candidateLanguages(
  query: string,
  queryLanguage: LanguageCode,
  context: OfflineLookupContext,
): LanguageCode[] {
  if (context.source) return [context.source];
  if (HAN_PATTERN.test(query)) return ["zh-TW"];

  const { learning, support, native } = context.roles;
  return [
    queryLanguage,
    learning,
    support,
    ...(native ? [native] : []),
    ...LANGUAGE_CODES,
  ];
}

/** One of the camera's words, as typed or in the form a dictionary lists it ("dogs" is "dog"). */
function objectWordIn(query: string, language: LanguageCode): ObjectWord | null {
  return (
    findObjectWord(query, language) ??
    lemmaCandidates(query, language)
      .map((lemma) => findObjectWord(lemma, language))
      .find(Boolean) ??
    null
  );
}

async function lookupDictionary(
  query: string,
  context: OfflineLookupContext,
): Promise<LexiconEntry> {
  const isChinese = HAN_PATTERN.test(query);

  const queryLanguage =
    context.source ??
    (isChinese
      ? "zh-TW"
      : (detectLanguage(query).language ?? context.roles.learning));

  /*
   * The same rule the model is given, applied where there is no model. It
   * decides which two languages the card holds — which for a reader looking
   * up a word in a language they already read is the language they study,
   * not the language they typed.
   */
  const resolved = resolveCardLanguages(queryLanguage, context.roles);

  const source = context.head ?? resolved.headLanguage;
  const gloss =
    context.head && context.head === resolved.glossLanguage
      ? resolved.headLanguage
      : resolved.glossLanguage;

  /*
   * The camera's everyday words, in all five languages.
   *
   * CC-CEDICT below speaks English and Chinese only, so a French learner
   * whose camera named a "chaise" at a Gemini peak used to get the word back
   * with no meaning. The same few hundred objects the phone can recognise
   * are written out in every language (lib/vision/objectLexicon.ts), so for
   * those this path can answer any pairing — including the one the card rule
   * asks for, a French headword for a word typed in English. Between English
   * and Chinese the built-in dictionary goes first, and these come after it.
   */
  const objectWord = objectWordIn(query, queryLanguage);
  const beyondDictionary = (language: LanguageCode) =>
    language !== "en" && language !== "zh-TW";

  if (
    objectWord &&
    source !== gloss &&
    (beyondDictionary(source) || beyondDictionary(gloss))
  ) {
    return objectWordEntry(objectWord, source, gloss, queryLanguage);
  }

  /*
   * The built-in five-language dictionary (coreLexicon.ts, Chi's choice on
   * 2026-09-28): about eighteen hundred everyday words and phrases written
   * out in all five languages, so this path can answer any pairing the card
   * rule asks for — a French headword for a word typed in Chinese included
   * — where CC-CEDICT below can only ever do English and Chinese. Asked
   * before CC-CEDICT for those two as well: its English side is a reversed
   * Chinese→English index, and for everyday words the hand-written entry is
   * the better card.
   */
  const core = findCoreWordIn(
    query,
    candidateLanguages(query, queryLanguage, context),
  );

  if (core) {
    const card =
      core.language === queryLanguage
        ? { source, gloss }
        : cardLanguagesFor(core.language, context);

    if (
      card.source !== card.gloss &&
      hasCoreForm(core.word, card.source) &&
      hasCoreForm(core.word, card.gloss)
    ) {
      return coreWordEntry(core.word, card.source, card.gloss, core.language);
    }
  }

  /*
   * The camera's words again, for English and Chinese (2026-12-29).
   *
   * These two used to go straight on to CC-CEDICT, which "has more to say".
   * It said it about the wrong word: its English side is a Chinese dictionary
   * turned round, so "dog" was 汪星人, "cat" 哈基米 and "cup" 拔火罐, and 貓
   * typed in Chinese was "modem". The built-in dictionary above leaves these
   * things out because this list has them, so nothing after this line can
   * answer them right — and the preview shows this answer beside every
   * lookup, not only when the model is out.
   *
   * In the reader's own languages and English, whatever the guess was: a word
   * as short as "dog" gives none. Not in all seven, where an English "chat"
   * would be taken for a French cat.
   */
  const own = new Set<LanguageCode | null | undefined>([
    queryLanguage,
    context.roles.learning,
    context.roles.support,
    context.roles.native,
    "en",
  ]);

  for (const language of candidateLanguages(query, queryLanguage, context)) {
    const word = own.has(language) ? objectWordIn(query, language) : null;
    if (!word) continue;

    const card =
      language === queryLanguage
        ? { source, gloss }
        : cardLanguagesFor(language, context);

    if (card.source !== card.gloss) {
      return objectWordEntry(word, card.source, card.gloss, language);
    }
  }

  /*
   * With no model, the only text on hand is what the reader typed. When the
   * rule asks for a headword in a language this index cannot produce, saying
   * so is the answer — inventing one is what the whole translationUnavailable
   * flag exists to prevent.
   *
   * The empty side is the language the rule wanted for the headword, because
   * that is the language the reader is actually missing: a French learner who
   * typed "mow" is short a French word, not an English one.
   */
  if (source !== queryLanguage) {
    return unresolvedEntry(query, queryLanguage, source);
  }

  const index = getOfflineIndex();

  if (source === "zh-TW") {
    const tuple = index.chinese[query];

    // The index's other side is English and only English. Glossing Chinese
    // into Italian is not something it can do, and saying so is the answer.
    return tuple && gloss === "en"
      ? entryFromTuple(tuple, source, gloss)
      : unresolvedEntry(query, source, gloss);
  }

  if (source !== "en") {
    // Spanish, French, Italian past the built-in dictionary above: CC-CEDICT
    // does not know them, and lookupOffline asks the basic service next.
    return unresolvedEntry(query, source, gloss);
  }

  const tuple = index.english[normalizeLookupText(query)];

  return (
    (await lookupEnglish(query, tuple, gloss)) ??
    unresolvedEntry(query, source, gloss)
  );
}
