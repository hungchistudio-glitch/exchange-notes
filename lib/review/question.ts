import { getLanguage, type LanguageCode } from "@/lib/languages";
import type { VocabularyItem } from "@/lib/types/app";
import { buildKnownWords, knownRanges, type TextRange } from "@/lib/vocabulary/knownWords";
import type { ReviewGrade } from "@/types/vocabulary";

import type { ReviewWord } from "./getTodaysReview";
import { askedPart, chanceOf, shuffled, spellingOf, type Spelling } from "./spelling";

/* =========================================================
   The ways a card asks its word (Chi, 2026-12-31: 複習換花樣，不再每次都是
   翻牌：聽音選字、用膠囊拼字、例句填空。用你存字時就有的例句，不需要 AI)

     flip    the meaning, then the word, as it always was
     listen  the word said, and which of four meanings it has
     spell   the meaning, and the word out of letter capsules
     blank   the word's own example with the word gone, out of capsules

   Made here out of what the reader saved, with nothing asked of a server, so
   every way works with no signal. A word that cannot be asked the way chosen
   is asked the nearest way that works, and the card says why.

   However it is asked, the card then turns over to the same answer and the
   same four keys (components/review/ReviewKeys.tsx), so the schedule, the
   pay and the outbox know nothing of any of this. What the asking adds is
   which of the four the answer looks like (`gradeOf`): marked, never pressed.
   ========================================================= */

export const REVIEW_WAYS = ["flip", "listen", "spell", "blank"] as const;
export type ReviewWay = (typeof REVIEW_WAYS)[number];

export type Choice = { id: string; text: string; right: boolean };
/** A stretch of the sentence, or the gap the word was in. */
export type SentencePart = { text: string; gap: boolean };

export type Question =
  | { way: "flip" }
  | { way: "listen"; choices: Choice[] }
  | { way: "spell"; spelling: Spelling }
  | { way: "blank"; spelling: Spelling; sentence: SentencePart[] };

/** Why a card is not asked the way chosen. */
export type Instead = "fewWords" | "noVoice" | "noExample" | "tooLong";

export type Answered = "first" | "later" | "wrong" | "shown";

/** The grade an answer looks like: right at once, right in the end, or not known. */
export const gradeOf = (answered: Answered): ReviewGrade => (answered === "first" ? "good" : answered === "later" ? "hard" : "again");

const CHOICES = 4;
const plain = (text: string) => text.normalize("NFKC").toLocaleLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();

/** The word's meaning among three others of the reader's own, as near to it in kind and length as there are. */
export function choicesFor(word: ReviewWord, library: readonly ReviewWord[], seed: string): Choice[] | null {
  const chance = chanceOf(`${seed}:choices`);
  const meaning = plain(word.translation);
  const seen = new Set([meaning]);
  const others = library
    .filter((other) => {
      if (other.id === word.id || other.termLanguage !== word.termLanguage || other.translationLanguage !== word.translationLanguage) return false;
      if (plain(other.term) === plain(word.term)) return false;
      const text = plain(other.translation);
      /* One meaning inside another would make both right. */
      if (!text || seen.has(text) || text.includes(meaning) || meaning.includes(text)) return false;
      seen.add(text);
      return true;
    })
    .map((other) => ({
      other,
      far: chance() + (other.category === word.category ? 0 : 0.5) + Math.min(1, Math.abs(other.translation.length - word.translation.length) / 12),
    }))
    .sort((a, b) => a.far - b.far)
    .slice(0, CHOICES - 1);
  if (others.length < CHOICES - 1) return null;
  return shuffled(
    [{ id: word.id, text: word.translation, right: true }, ...others.map(({ other }) => ({ id: other.id, text: other.translation, right: false }))],
    chance,
  );
}

/** Every place the word stands in its sentence, as written there. */
function placesOf(term: string, sentence: string, language: LanguageCode): TextRange[] {
  const eastAsian = language === "zh-TW" || language === "ja" || language === "ko";
  const source = sentence.toLocaleLowerCase();
  const wanted = term.toLocaleLowerCase();
  const places: TextRange[] = [];
  /* As it was saved, first; an apostrophe is a word's edge (l'école). */
  if (source.length === sentence.length) {
    for (let at = source.indexOf(wanted); at >= 0; at = source.indexOf(wanted, at + wanted.length)) {
      const before = source[at - 1] ?? "", after = source[at + wanted.length] ?? "";
      if (!eastAsian && (/[\p{L}\p{N}]/u.test(before) || /[\p{L}\p{N}]/u.test(after))) continue;
      places.push({ start: at, end: at + wanted.length });
    }
  }
  if (places.length) return places;
  /* Then in another form: "journeys", 食べました, 도서관에서. */
  const known = buildKnownWords([{ texts: { [language]: term }, word: term, word_language: language } as unknown as VocabularyItem]);
  return knownRanges(sentence, getLanguage(language).speechTag, known);
}

/* The stand-in a phrase is saved with: "get the hang of something" is never said so. */
const ANYTHING = /(?:^|\s)(?:something|someone|somebody|sth|sb|qqch|qqn|quelque chose|quelqu[’']un|algo|alguien|qualcosa|qualcuno|[~〜～…]+|\.{3})\.?(?=\s|$)/giu;
const withoutStandIn = (term: string) => term.replace(ANYTHING, " ").replace(/^[~〜～…\s]+|[~〜～…\s]+$/gu, "").replace(/\s+/g, " ");

/** The word's example with the word taken out, and what goes in the gap; null when it is not in it as itself. */
export function sentenceOf(word: ReviewWord): { sentence: SentencePart[]; missing: string } | null {
  const text = word.termExample?.normalize("NFC").trim();
  const term = askedPart(word.term).normalize("NFC");
  if (!text || !term) return null;
  let places = placesOf(term, text, word.termLanguage);
  const said = withoutStandIn(term);
  if (!places.length && said && said !== term) places = placesOf(said, text, word.termLanguage);
  if (!places.length) return null;
  const written = text.slice(places[0].start, places[0].end);
  /* Standing alone it is no sentence, and the gap would be all there is. */
  if (plain(text) === plain(written)) return null;
  const same = places.filter((place) => plain(text.slice(place.start, place.end)) === plain(written));
  const sentence: SentencePart[] = [];
  let at = 0;
  for (const { start, end } of same) {
    if (start > at) sentence.push({ text: text.slice(at, start), gap: false });
    sentence.push({ text: text.slice(start, end), gap: true });
    at = end;
  }
  if (at < text.length) sentence.push({ text: text.slice(at), gap: false });
  /* A capital only because it opens the sentence would give the first letter away. */
  const opens = term.charAt(0) === term.charAt(0).toLocaleLowerCase() && written.slice(1) === written.slice(1).toLocaleLowerCase();
  return { sentence, missing: opens ? written.charAt(0).toLocaleLowerCase() + written.slice(1) : written };
}

export type Asking = { question: Question; instead?: Instead };

/** The card's question: the way chosen, or the nearest one its word can be asked. */
export function questionFor(word: ReviewWord, way: ReviewWay, library: readonly ReviewWord[], canHear: boolean, round = ""): Asking {
  const flip = (instead?: Instead): Asking => ({ question: { way: "flip" }, instead });
  if (way === "flip") return flip();
  const seed = `${round}:${word.id}`;

  if (way === "listen") {
    if (!canHear) return flip("noVoice");
    const choices = choicesFor(word, library, seed);
    return choices ? { question: { way: "listen", choices } } : flip("fewWords");
  }

  const others = library
    .filter((other) => other.id !== word.id && other.termLanguage === word.termLanguage)
    .map((other) => askedPart(other.term));
  const spell = (instead?: Instead): Asking => {
    const spelling = spellingOf(askedPart(word.term), word.termLanguage, others, seed);
    return spelling ? { question: { way: "spell", spelling }, instead } : flip(instead ?? "tooLong");
  };
  if (way === "spell") return spell();

  const found = sentenceOf(word);
  if (!found) return spell("noExample");
  const spelling = spellingOf(found.missing, word.termLanguage, others, seed);
  return spelling ? { question: { way: "blank", spelling, sentence: found.sentence } } : flip("tooLong");
}
