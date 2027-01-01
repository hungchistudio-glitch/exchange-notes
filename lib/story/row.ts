import { isLanguageCode } from "@/lib/languages";

import type { DailyStory, StoryPlace, StorySentence, StoryWord } from "./types";

const text = (value: unknown) => (typeof value === "string" ? value : "");
const list = (value: unknown) => (Array.isArray(value) ? value : []) as Record<string, unknown>[];

/** A row of public.daily_stories, or null for one that cannot be shown. */
export function storyFromRow(row: unknown): DailyStory | null {
  if (!row || typeof row !== "object") return null;
  const { day, language, meaning_language, title, title_meaning, sentences, words, created_at, read_at } = row as Record<string, unknown>;
  if (!isLanguageCode(language) || !isLanguageCode(meaning_language) || !text(title) || !text(day)) return null;
  const said: StorySentence[] = list(sentences).map((each) => ({ text: text(each.text), meaning: text(each.meaning) })).filter((each) => each.text);
  if (said.length === 0) return null;
  const kept: StoryWord[] = list(words).flatMap((each) => {
    const at: StoryPlace[] = list(each.at)
      .map((place) => ({ sentence: Number(place.sentence), start: Number(place.start), end: Number(place.end) }))
      .filter(({ sentence, start, end }) => said[sentence] !== undefined && start >= 0 && end > start && end <= said[sentence].text.length);
    return text(each.id) && at.length ? [{ id: text(each.id), term: text(each.term), meaning: text(each.meaning), at }] : [];
  });
  return {
    day: text(day), language, meaningLanguage: meaning_language, title: text(title), titleMeaning: text(title_meaning),
    sentences: said, words: kept, createdAt: text(created_at), readAt: text(read_at) || null,
  };
}
