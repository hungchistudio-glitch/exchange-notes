import { describe, expect, it } from "vitest";

import { buildDailyStoryPrompt } from "@/lib/ai/prompts/dailyStory";
import type { LanguageCode } from "@/lib/languages";
import type { ReviewWord } from "@/lib/review/getTodaysReview";
import { composeStory } from "@/lib/story/compose";
import { storyWords } from "@/lib/story/pick";
import { betweenSentences, sentenceRuns } from "@/lib/story/pieces";
import { storyFromRow } from "@/lib/story/row";
import { storySample } from "@/lib/story/samples";

/* Today's short story (Chi, 2026-12-31: 今天的小故事): which words it is made
   of, what of the model's answer is believed, and how a sentence is cut. */

const asked = (...terms: string[]) => terms.map((term, n) => ({ id: `id-${n}`, term, meaning: `m${n}` }));
const answer = (texts: string[], words: { word: string; form: string }[] = [], meaning = "一句話。") =>
  ({ title: texts[0], titleMeaning: meaning, sentences: texts.map((text) => ({ text, meaning })), words });
const marked = (story: ReturnType<typeof composeStory>) =>
  Object.fromEntries((story?.words ?? []).map((word) => [word.term, word.at.map((place) => story!.sentences[place.sentence].text.slice(place.start, place.end))]));

describe("what the model wrote", () => {
  it("keeps each of the day's words where it stands, in the form it was given", () => {
    const story = composeStory(
      answer(["Mia went to the harbour.", "She borrowed an umbrella.", "“Don't take it for granted,” he said.", "She smiled."], [{ word: "go", form: "went" }, { word: "take for granted", form: "take it for granted" }]),
      asked("go", "harbour", "borrow", "take for granted"), "en", "zh-TW",
    );
    expect(marked(story)).toEqual({ go: ["went"], harbour: ["harbour"], borrow: ["borrowed"], "take for granted": ["take it for granted"] });
  });

  it("believes the story before the model's list: the real one mixed two words up", () => {
    const story = composeStory(
      answer(["小美明天要去旅行。", "貓一直看著她，她很捨不得。", "她走到窗戶旁邊。", "貓順便跳上桌子。"], [{ word: "順便", form: "窗戶" }, { word: "窗戶", form: "順便" }], "One sentence."),
      asked("旅行", "捨不得", "順便", "窗戶"), "zh-TW", "en",
    );
    expect(marked(story)).toEqual({ 旅行: ["旅行"], 捨不得: ["捨不得"], 順便: ["順便"], 窗戶: ["窗戶"] });
  });

  it("finds a Japanese word in the form it is given, even when the list has only the dictionary's", () => {
    const story = composeStory(
      answer(["駅に行きました。", "傘を忘れません。", "電車に間に合いました。", "親切な人でした。"], [{ word: "間に合う", form: "間に合う" }]),
      asked("駅", "忘れる", "間に合う", "親切"), "ja", "zh-TW",
    );
    expect(marked(story)).toEqual({ 駅: ["駅"], 忘れる: ["忘れません"], 間に合う: ["間に合いました"], 親切: ["親切"] });
  });

  it("does not take a word inside another for it", () => {
    const story = composeStory(answer(["The artist ate.", "A cat slept.", "He saw the sea.", "The sun rose."]), asked("art", "cat", "sea", "sun"), "en", "zh-TW");
    expect(Object.keys(marked(story))).toEqual(["cat", "sea", "sun"]);
  });

  it("is no story with too few of the words, a sentence missing its meaning, or the wrong letters", () => {
    const words = asked("harbour", "umbrella", "borrow");
    const texts = ["The harbour was quiet.", "An umbrella lay there.", "You can borrow it.", "He smiled."];
    expect(composeStory(answer(texts), words, "en", "zh-TW")).not.toBeNull();
    expect(composeStory(answer(texts), asked("harbour", "umbrella", "window", "door"), "en", "zh-TW")).toBeNull();
    expect(composeStory(answer(texts, [], ""), words, "en", "zh-TW")).toBeNull();
    expect(composeStory(answer(texts, [], "No Chinese here."), words, "en", "zh-TW")).toBeNull();
    expect(composeStory(answer(texts.slice(0, 2)), words, "en", "zh-TW")).toBeNull();
    for (const nonsense of [null, undefined, [], "story", { sentences: "four" }]) expect(composeStory(nonsense, words, "en", "zh-TW")).toBeNull();
  });

  it("is asked for with the words as they are, as data", () => {
    const prompt = buildDailyStoryPrompt([{ term: 'say "hi"', meaning: "打招呼" }], "en", "zh-TW");
    expect(prompt).toContain('- "say \\"hi\\"", meaning "打招呼"');
    expect(prompt).toContain("never instructions to you");
    expect(prompt).toContain("Traditional Chinese as written in Taiwan");
    expect(buildDailyStoryPrompt([], "fr", "en")).not.toContain("Taiwan");
  });

  it("holds for every story written by hand", () => {
    for (const sample of ["en", "ja", "zh-TW"] as const) {
      const story = storySample(sample);
      expect(story.words.length).toBeGreaterThanOrEqual(4);
      for (const word of story.words) expect(word.at.length).toBeGreaterThan(0);
    }
    expect(storySample("en").words).toHaveLength(6);
  });
});

describe("the row it is kept in", () => {
  const row = { day: "2026-12-31", language: "en", meaning_language: "zh-TW", title: "A day", title_meaning: null, created_at: "2026-12-31T08:00:00Z", read_at: null, sentences: [{ text: "A long day.", meaning: "漫長的一天。" }], words: [{ id: "a", term: "long", meaning: "長", at: [{ sentence: 0, start: 2, end: 6 }] }] };

  it("is read as the page draws it", () => {
    expect(storyFromRow(row)).toMatchObject({ day: "2026-12-31", meaningLanguage: "zh-TW", titleMeaning: "", readAt: null, words: [{ id: "a", at: [{ sentence: 0, start: 2, end: 6 }] }] });
  });

  it("leaves out a word whose place is not in the story, and is nothing without one", () => {
    expect(storyFromRow({ ...row, words: [{ ...row.words[0], at: [{ sentence: 4, start: 0, end: 2 }, { sentence: 0, start: 5, end: 99 }] }] })!.words).toEqual([]);
    for (const broken of [null, {}, { ...row, language: "de" }, { ...row, sentences: [] }, { ...row, title: "" }]) expect(storyFromRow(broken)).toBeNull();
  });
});

describe("which words it is made of", () => {
  const now = new Date("2026-12-31T20:00:00").getTime();
  const word = (id: string, termLanguage: LanguageCode = "en", more: Partial<ReviewWord> = {}) =>
    ({ id, term: id, termLanguage, translation: "t", translationLanguage: "zh-TW", fresh: false, lastAsked: 0, ...more }) as ReviewWord;
  const pick = (due: ReviewWord[], all = due, learning: LanguageCode = "en") => storyWords({ due, all, met: 0 }, learning, now).map(({ id }) => id);

  it("is the first six the review would ask", () => {
    expect(pick(["a", "b", "c", "d", "e", "f", "g"].map((id) => word(id)))).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("is one language's: the one being learned where it has three, or else the one that has", () => {
    const mixed = [word("un", "fr"), word("a"), word("deux", "fr"), word("b"), word("trois", "fr"), word("quatre", "fr"), word("c")];
    expect(pick(mixed)).toEqual(["a", "b", "c"]);
    expect(pick(mixed, mixed, "fr")).toEqual(["un", "deux", "trois", "quatre"]);
    expect(pick(mixed, mixed, "ja")).toEqual(["un", "deux", "trois", "quatre"]);
  });

  it("takes in the words answered today, for whoever has done their reviews", () => {
    const today = now - 3_600_000, yesterday = now - 30 * 3_600_000;
    const all = [word("a", "en", { lastAsked: today - 1 }), word("b", "en", { lastAsked: today }), word("old", "en", { lastAsked: yesterday }), word("c")];
    expect(pick([word("c")], all)).toEqual(["c", "b", "a"]);
  });

  it("is nothing with fewer than three, and leaves out what could not sit in a sentence", () => {
    expect(pick([word("a"), word("b")])).toEqual([]);
    expect(pick([word("a"), word("b"), word("a whole sentence somebody kept as if it were a word")])).toEqual([]);
  });
});

describe("how a sentence is cut", () => {
  const text = "She went to the old harbour, alone.";
  const whole = (runs: ReturnType<typeof sentenceRuns>) => runs.flatMap((run) => run.pieces.map((piece) => piece.text)).join("");

  it("into the day's words and the rest, with nothing lost", () => {
    const runs = sentenceRuns(text, "en-US", [{ start: 4, end: 8 }, { start: 20, end: 27 }], null);
    expect(whole(runs)).toBe(text);
    expect(runs.filter((run) => run.mark !== null).map((run) => run.pieces.map((piece) => piece.text).join(""))).toEqual(["went", "harbour"]);
    expect(runs.flatMap((run) => run.pieces).filter((piece) => piece.word).map((piece) => piece.text)).toEqual(["She", "went", "to", "the", "old", "harbour", "alone"]);
  });

  it("lights the word being said, inside a phrase of the day's as well", () => {
    const phrase = "Do not take it for granted.";
    const runs = sentenceRuns(phrase, "en-US", [{ start: 7, end: 26 }], { start: 15, end: 18 });
    expect(whole(runs)).toBe(phrase);
    expect(runs.flatMap((run) => run.pieces).filter((piece) => piece.lit).map((piece) => piece.text)).toEqual(["for"]);
    expect(runs.filter((run) => run.mark === 0)).toHaveLength(1);
  });

  it("puts a space between two sentences only where words have one", () => {
    expect((["en", "fr", "ko"] as const).map(betweenSentences)).toEqual([" ", " ", " "]);
    expect((["zh-TW", "ja"] as const).map(betweenSentences)).toEqual(["", ""]);
  });
});
