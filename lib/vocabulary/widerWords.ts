import "server-only";

import type { LanguageCode } from "@/lib/languages";
import { LexiconIndex, normalizeTyped, type CoreWord } from "@/lib/vocabulary/lexiconIndex";
import {
  AS_A_VERB_SOURCE,
  SEVERAL_MEANINGS_SOURCE,
  WIDER_CHINESE_SOURCE,
  WIDER_WORDS_SOURCE,
} from "@/lib/vocabulary/widerWordsData";

/* =========================================================
   The wider English–Chinese dictionary: looking a word up

   Asked after the seven-language dictionary and the camera's words, and
   before CC-CEDICT, for the two languages it has (Chi, 2026-12-29: 手寫約
   5,000 個字). The data, and how it was written, are in widerWordsData.ts.

   Laid out on the first lookup that comes this far and kept: most requests
   to this server never look a word up at all.
   ========================================================= */

type Kind = Pick<CoreWord, "partOfSpeech" | "category">;

/** One of the things an English word means, in Chinese. */
export type Sense = Kind & { chinese: string };

/** An English word, written as it is written, and what it means, most everyday first. */
export type Meanings = { english: string; senses: readonly Sense[] };

const KINDS: Readonly<Record<string, Kind>> = {
  n: { partOfSpeech: "noun", category: "other" },
  t: { partOfSpeech: "noun", category: "objects" },
  h: { partOfSpeech: "noun", category: "people" },
  l: { partOfSpeech: "noun", category: "other" },
  v: { partOfSpeech: "verb", category: "actions" },
  a: { partOfSpeech: "adjective", category: "other" },
  o: { partOfSpeech: "other", category: "other" },
  p: { partOfSpeech: "phrase", category: "other" },
};

/** No other language is written here, and every word says so with the same empty list. */
const NONE: readonly string[] = [];

function wordOf(kind: Kind, english: string, chinese: readonly string[]): CoreWord {
  return {
    ...kind,
    forms: { en: [english], "zh-TW": chinese, es: NONE, fr: NONE, it: NONE, ja: NONE, ko: NONE },
  };
}

const linesOf = (source: string) => source.trim().split("\n");

function layOut() {
  const index = new LexiconIndex();
  const leadsTo = new LexiconIndex();
  const several = new Map<string, Meanings>();
  const asAVerb = new Map<string, Meanings>();

  const rows = linesOf(WIDER_WORDS_SOURCE).map((line) => {
    const [english, code, chinese] = line.split("|");
    return wordOf(KINDS[code], english, chinese.split(";"));
  });
  const settled = linesOf(WIDER_CHINESE_SOURCE).map((line) => {
    const [chinese, code, english] = line.split("|");
    return wordOf(KINDS[code], english, [chinese]);
  });
  const senses = linesOf(SEVERAL_MEANINGS_SOURCE).flatMap((line) => {
    const [english, ...meanings] = line.split("|");
    const all = meanings.map((meaning) => {
      const [code, chinese] = meaning.split(" ");
      return { ...KINDS[code], chinese };
    });
    several.set(normalizeTyped(english), { english, senses: all });
    return all.map((sense) => wordOf(sense, english, [sense.chinese]));
  });
  const verbs = linesOf(AS_A_VERB_SOURCE).map((line) => {
    const [english, chinese] = line.split("|");
    asAVerb.set(normalizeTyped(english), { english, senses: [{ ...KINDS.v, chinese }] });
    return wordOf(KINDS.v, english, [chinese]);
  });

  // English: its own line, then what only the Chinese side names (悠遊卡, EasyCard).
  for (const word of [...rows, ...settled]) index.claim(word.forms.en[0], "en", word);

  /*
   * Chinese: where a line says it leads, then the English that has it first,
   * then the English that has it at all, and last the other meanings of words
   * that are in every dictionary for their first one (酷 is "cool").
   */
  for (const word of settled) {
    leadsTo.claim(word.forms["zh-TW"][0], "zh-TW", word);
    index.claim(word.forms["zh-TW"][0], "zh-TW", word);
  }
  for (const word of rows) index.claim(word.forms["zh-TW"][0], "zh-TW", word);
  for (const word of rows) {
    for (const form of word.forms["zh-TW"].slice(1)) index.claim(form, "zh-TW", word);
  }
  for (const word of [...senses, ...verbs]) index.claim(word.forms["zh-TW"][0], "zh-TW", word);

  return { index, leadsTo, several, asAVerb };
}

let laidOut: ReturnType<typeof layOut> | null = null;
const lists = () => (laidOut ??= layOut());

/** The line this text names, in English or in Chinese; of the kind asked for, where one is. */
export function findWiderWord(
  text: string,
  language: LanguageCode,
  only?: CoreWord["partOfSpeech"],
): CoreWord | null {
  return lists().index.find(text, language, only);
}

/**
 * The English a Chinese word was told to lead to, where the first line to
 * have it would lead somewhere else. Asked before any other dictionary: some
 * of them belong to one that has the Chinese under a different word (餐廳 is
 * a dining room there before it is a restaurant).
 */
export function findSettledChinese(text: string): CoreWord | null {
  return lists().leadsTo.find(text, "zh-TW");
}

/**
 * What an English word means where one Chinese word will not do: a word that
 * is several everyday words ("orange" 柳橙, 橘色), whichever dictionary has it,
 * or, for a form only a verb takes, what a noun means as a verb ("emailed").
 * Null for every other word, whose own entry says it all.
 */
export function chineseSenses(
  english: string,
  only?: CoreWord["partOfSpeech"],
): Meanings | null {
  const { several, asAVerb } = lists();
  const key = normalizeTyped(english);

  const word = several.get(key);
  const senses = word?.senses.filter(({ partOfSpeech }) => !only || partOfSpeech === only);
  if (word && senses?.length) return { english: word.english, senses };

  return (only === "verb" && asAVerb.get(key)) || null;
}
