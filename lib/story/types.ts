import type { LanguageCode } from "@/lib/languages";

/** Where a word stands in the story: which sentence, and from where to where in it. */
export type StoryPlace = { sentence: number; start: number; end: number };

/** One of the day's words in it. `id` is the reader's own word. */
export type StoryWord = { id: string; term: string; meaning: string; at: StoryPlace[] };

export type StorySentence = { text: string; meaning: string };

/** The day's short story (public.daily_stories). */
export type DailyStory = {
  day: string;
  language: LanguageCode;
  meaningLanguage: LanguageCode;
  title: string;
  titleMeaning: string;
  sentences: StorySentence[];
  words: StoryWord[];
  createdAt: string;
  readAt: string | null;
};

/** Fewer than this is a sentence, not a story; more than that is a list. */
export const FEWEST_WORDS = 3;
export const MOST_WORDS = 6;
