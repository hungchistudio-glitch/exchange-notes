import { tidyChinese } from "@/lib/chinese/tidyChinese";
import { LANGUAGES, getLanguage, type LanguageCode, type WritingScript } from "@/lib/languages";
import { STORY_SENTENCES, type WordForStory } from "@/lib/ai/prompts/dailyStory";
import { lemmaCandidates } from "@/lib/lexicon/inflection";
import type { VocabularyItem } from "@/lib/types/app";
import { buildKnownWords, knownRanges } from "@/lib/vocabulary/knownWords";

import { FEWEST_WORDS, type StoryPlace, type StorySentence, type StoryWord } from "./types";

/* =========================================================
   What the model wrote, made into a story the app can show

   Nothing in it is taken on trust. Each sentence is in its own language's
   letters, and each of the day's words is found in it: by the word itself
   first, in any form the news would know it by, and only then by the form the
   model says it used. In that order since the real model said 窗戶 was where
   順便 stood. A word that is not there is no part of the story: reading it
   would not have been reading that word. Too few of them, and there is no
   story.
   ========================================================= */

const LETTERS: Record<WritingScript, RegExp> = {
  latin: /\p{Script=Latin}/u,
  han: /\p{Script=Han}/u,
  kana: /[\p{Script=Hiragana}\p{Script=Katakana}]/u,
  hangul: /\p{Script=Hangul}/u,
};

/** One line as it is kept, or null where it is not in its language's letters. */
function line(value: unknown, language: LanguageCode, most = 280): string | null {
  if (typeof value !== "string") return null;
  const cleaned = tidyChinese(value, language).normalize("NFC").replace(/[*_`#]+/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned || cleaned.length > most) return null;
  return LANGUAGES[language].scripts.some((script) => LETTERS[script].test(cleaned)) ? cleaned : null;
}

const joined = (language: LanguageCode) => language === "zh-TW" || language === "ja" || language === "ko";

/** Every place `form` stands in `text` as a word of its own. */
function placesOf(form: string, text: string, language: LanguageCode): { start: number; end: number }[] {
  const source = text.toLocaleLowerCase(), wanted = form.normalize("NFC").trim().toLocaleLowerCase();
  if (!wanted || source.length !== text.length) return [];
  const places = [];
  for (let at = source.indexOf(wanted); at >= 0; at = source.indexOf(wanted, at + wanted.length)) {
    const end = at + wanted.length;
    if (!joined(language) && (/[\p{L}\p{N}]/u.test(source[at - 1] ?? "") || /[\p{L}\p{N}]/u.test(source[end] ?? ""))) continue;
    places.push({ start: at, end });
  }
  return places;
}

/** A Japanese word of several parts in the form it is given: 間に合いました for 間に合う. */
function japaneseForms(term: string, text: string): { start: number; end: number }[] {
  const stem = term.replace(/[\p{Script=Hiragana}]+$/u, "");
  if (stem === term || !stem) return [];
  return placesOf(stem, text, "ja").flatMap(({ start }) => {
    for (let end = Math.min(text.length, start + term.length + 6); end > start + stem.length; end -= 1) {
      if (lemmaCandidates(text.slice(start, end), "ja").some((lemma) => lemma === term)) return [{ start, end }];
    }
    return [];
  });
}

export type ComposedStory = { title: string; titleMeaning: string; sentences: StorySentence[]; words: StoryWord[] };

export function composeStory(
  answer: unknown,
  asked: readonly (WordForStory & { id: string })[],
  language: LanguageCode,
  meaningLanguage: LanguageCode,
): ComposedStory | null {
  const { title, titleMeaning, sentences, words } = (answer ?? {}) as Record<string, unknown>;
  const said = (Array.isArray(sentences) ? sentences : []).map((each) => {
    const one = (each ?? {}) as Record<string, unknown>;
    return { text: line(one.text, language), meaning: line(one.meaning, meaningLanguage) };
  });
  if (said.length < STORY_SENTENCES.fewest - 1 || said.length > STORY_SENTENCES.most + 2) return null;
  // A hole in it is no story, and half a translation is none.
  if (said.some((each) => !each.text || !each.meaning)) return null;
  const story = said as StorySentence[];

  const forms = new Map<string, string>();
  for (const each of Array.isArray(words) ? words : []) {
    const { word, form } = (each ?? {}) as Record<string, unknown>;
    if (typeof word === "string" && typeof form === "string") forms.set(tidyChinese(word, language).trim(), tidyChinese(form, language));
  }

  /* The longest first: "take" inside "take for granted" is not that word. */
  const taken: StoryPlace[] = [];
  const clear = (sentence: number, { start, end }: { start: number; end: number }) =>
    !taken.some((place) => place.sentence === sentence && place.start < end && start < place.end);
  const tag = getLanguage(language).speechTag;
  const found = new Map<string, StoryPlace[]>();
  const look = (word: (typeof asked)[number], ...ways: ((text: string) => { start: number; end: number }[])[]) => {
    if (found.has(word.id)) return;
    const at = story.flatMap(({ text }, sentence) => {
      for (const way of ways) {
        const free = way(text).filter((place) => clear(sentence, place));
        if (free.length) return free.map(({ start, end }) => ({ sentence, start, end }));
      }
      return [];
    });
    if (!at.length) return;
    found.set(word.id, at);
    taken.push(...at);
  };
  const longest = [...asked].sort((a, b) => b.term.length - a.term.length);
  for (const word of longest) {
    const known = buildKnownWords([{ texts: { [language]: word.term }, word: word.term, word_language: language } as unknown as VocabularyItem]);
    look(word, (text) => placesOf(word.term, text, language), (text) => knownRanges(text, tag, known), (text) => (language === "ja" ? japaneseForms(word.term, text) : []));
  }
  for (const word of longest) look(word, (text) => placesOf(forms.get(word.term) ?? "", text, language));
  const kept = asked.flatMap(({ id, term, meaning }) => (found.has(id) ? [{ id, term, meaning, at: found.get(id)! }] : []));
  // Most of them, or it is a story about something else.
  if (kept.length < Math.max(FEWEST_WORDS, Math.ceil(asked.length * 0.6))) return null;

  const named = line(title, language, 90);
  return {
    title: named ?? story[0].text.slice(0, 60),
    titleMeaning: (named && line(titleMeaning, meaningLanguage, 90)) ?? "",
    sentences: story,
    words: kept,
  };
}
