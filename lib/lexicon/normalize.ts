import { couldBeJapanese, foldHan, tidyChinese } from "@/lib/chinese/tidyChinese";
import { toTraditional } from "@/lib/chinese/toTraditional";
import type { LanguageCode } from "@/lib/languages";

/* =========================================================
   Two different questions about the same string

   "Is this the word I already have?" and "is this the word I meant?" want
   different amounts of forgiveness, and collapsing them into one normalizer
   is how an app ends up believing that *papa* and *papá* are the same
   Spanish word. They are not: one is a potato and the other is a father.

   So there are two keys here.

   `matchKey` is generous — accents folded away — and is used for *finding*:
   the reader who types "ete" should be shown "été". Nothing is stored under
   it and nothing is deduplicated by it.

   `identityKey` is strict — case-folded and canonically composed, accents
   intact — and is what decides whether a word is already in the library.
   Paired with the language, because "come" is an English verb and an
   Italian conjunction and they are two cards, not one.
   ========================================================= */

/** Composed, trimmed, and with runs of whitespace collapsed; see normalizeQuery for why NFKC. */
const composed = (value: string) => value.normalize("NFKC").trim().replace(/\s+/g, " ");

/**
 * The query as the rest of the app should see it: composed, trimmed, and
 * with runs of whitespace collapsed.
 *
 * NFKC rather than NFC because half of the input to this app arrives from a
 * phone keyboard in a CJK locale, where a full-width Latin letter is an
 * ordinary thing to type by accident. NFKC folds those to their normal
 * forms; NFC leaves "ｍｏｗ" as a word the dictionary has never heard of.
 *
 * Chinese then comes out Traditional, unspaced and with Chinese punctuation
 * (lib/chinese/tidyChinese.ts), whoever wrote it: a keyboard, a browser's
 * recogniser, or the model that transcribed a recording.
 *
 * `reader` is the languages the reader has to do with, where the caller knows
 * them. 学校 is a school in Japan and Simplified on the mainland: from someone
 * who learns or speaks Japanese it is left as it was typed.
 */
export function normalizeQuery(value: string, reader: readonly LanguageCode[] = []): string {
  // Chinese last, because NFKC is what turns its ，？ into ,? in the first place.
  const text = composed(value);
  return tidyChinese(text, typedInJapanese(text, reader) ? "ja" : null);
}

const typedInJapanese = (text: string, reader: readonly LanguageCode[]) =>
  reader.includes("ja") && couldBeJapanese(text) && toTraditional(text) !== text;

/**
 * The same characters rule for text still being typed, which must not lose
 * the space or the comma its writer has only just reached.
 */
export function tidyTyped(text: string, reader: readonly LanguageCode[]): string {
  return typedInJapanese(text, reader) ? text : toTraditional(text);
}

/**
 * For the keys below. 学校 and 學校 are one word to find or to have already,
 * whichever of the two a keyboard, a card or an older row spells it with.
 */
const folded = (value: string) => foldHan(composed(value));

/**
 * Removes the accents of Latin letters (é → e) and nothing else.
 *
 * Not `\p{M}` or `\p{Diacritic}`: in NFD a Japanese が is か plus a combining
 * voiced mark (U+3099), and both properties count that mark, so folding with
 * them made ガラス (glass) and カラス (crow) one word. The combining blocks
 * listed here are the ones Latin, Greek and Cyrillic accents come from; kana
 * marks and Hangul jamo are outside them, so Japanese and Korean come back
 * exactly as they went in.
 */
export function foldLatinAccents(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g, "")
    .normalize("NFC");
}

/**
 * Lower-cased, accent-folded, punctuation-stripped. For matching only.
 *
 * NFD splits a letter from its accent so the combining marks can be removed
 * on their own; the result is re-composed so that what comes out is still a
 * valid string to compare against another matchKey. Han characters have no
 * combining marks to strip and no case to fold, so they pass through this
 * untouched — which is the correct Latin-style-normalization-free treatment
 * for Chinese rather than a special case bolted on.
 */
export function matchKey(value: string): string {
  return folded(value)
    .toLocaleLowerCase("en-US")
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g, "")
    .normalize("NFC")
    .replace(/[‘’]/g, "'")
    .replace(/[^\p{Letter}\p{Number}' ]/gu, "")
    .trim();
}

/**
 * What makes two saved words the same word.
 *
 * Case-folded, because "Mow", "mow" and "MOW" are one word typed three ways.
 * Accents kept, because they are letters. And always carrying the language,
 * because the same spelling in two languages is two words — which is exactly
 * what a duplicate check keyed on the spelling alone gets wrong, and it gets
 * it wrong in the direction that loses data: it refuses to save the second
 * one.
 */
export function identityKey(term: string, language: LanguageCode): string {
  return `${language}:${folded(term)
    .normalize("NFC")
    .toLocaleLowerCase("en-US")}`;
}

/**
 * Whether two strings differ only by accents.
 *
 * The test behind "did you mean été?" — true for ete/été, false for
 * ete/etre. Used to offer a correction, never to apply one.
 */
export function differsOnlyByAccent(left: string, right: string): boolean {
  const a = folded(left).toLocaleLowerCase("en-US");
  const b = folded(right).toLocaleLowerCase("en-US");

  return a !== b && matchKey(a) === matchKey(b) && matchKey(a).length > 0;
}

/**
 * The canonical form to store, given what the reader typed and what the
 * dictionary came back with.
 *
 * The dictionary's spelling wins when the two differ only by accents — the
 * reader typed "ete" because their keyboard makes "été" awkward, not because
 * they meant a different word, and the library should hold the word as the
 * language writes it. Anything more than an accent apart is left alone: a
 * model that answers a different word than the one asked about is a thing to
 * show, not a thing to silently substitute.
 */
export function canonicalTerm(typed: string, fromDictionary: string, language: LanguageCode): string {
  return tidyChinese(composed(fromDictionary) || composed(typed), language);
}
