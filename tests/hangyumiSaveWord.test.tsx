import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { HangyumiReview } from "@/lib/hangyumi/rules";
import type { SaveWord } from "@/lib/hangyumi/service";
import { metToday, resetFirstAnswersForTests } from "@/lib/review/today";

/* =========================================================
   Keeping a Hangyumi word (components/hangyumi/HangyumiPage)

   Through the one door every save uses, glossed in the reader's own
   language by the app's cached word translation, or by the round's clue
   when no translation can be had; a word already kept is not an error.

   And the other way round (Chi, 2026-12-28): a word of the library's own,
   played, was reviewed, and the library's row says so at once.
   ========================================================= */

const calls = vi.hoisted(() => ({
  create: vi.fn(),
  saveWord: null as SaveWord | null,
  onReviewed: null as ((review: HangyumiReview) => void) | null,
  library: null as { items: unknown[]; updateItem: (item: unknown) => void } | null,
}));

vi.mock("@/contexts/LearningLanguageContext", () => ({
  useLearningLanguageContext: () => ({ learningLanguage: "fr", nativeLanguage: "zh-TW" }),
}));
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => calls.library }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { getUser: async () => ({ data: { user: { id: "reader" } } }) } }),
}));
vi.mock("@/lib/vocabulary/createEntry", async () => {
  class DuplicateVocabularyError extends Error {}
  return { DuplicateVocabularyError, createVocabularyEntry: calls.create };
});
vi.mock("@/components/hangyumi/HangyumiGame", () => ({
  default: ({ saveWord, onReviewed }: { saveWord: SaveWord; onReviewed: (review: HangyumiReview) => void }) => {
    calls.saveWord = saveWord;
    calls.onReviewed = onReviewed;
    return null;
  },
}));

const word = { answer: "éphémère", language: "fr" as const, partOfSpeech: "adj" as const, hint: "lasting a very short time", hintLanguage: "en" as const };

async function mount() {
  const { default: HangyumiPage } = await import("@/components/hangyumi/HangyumiPage");
  render(<HangyumiPage />);
  return calls.saveWord!;
}

afterEach(() => {
  calls.create.mockReset();
  calls.library = null;
  vi.unstubAllGlobals();
});

describe("keeping a Hangyumi word", () => {
  it("glosses it in the reader's own language", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ texts: { "éphémère": "短暫的" }, unavailable: [] }))));
    const save = await mount();
    await act(async () => expect(await save(word)).toBe("saved"));
    expect(fetch).toHaveBeenCalledWith("/api/text-translate", expect.objectContaining({
      body: JSON.stringify({ texts: ["éphémère"], from: "fr", to: "zh-TW" }),
    }));
    expect(calls.create).toHaveBeenCalledWith(expect.objectContaining({
      userId: "reader", term: "éphémère", translation: "短暫的", partOfSpeech: "adj",
      language: { pair: ["fr", "zh-TW"], stated: { term: "fr", translation: "zh-TW" } },
    }));
  });

  it("falls back to the clue, in the clue's language, when no translation comes", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ texts: {}, unavailable: ["éphémère"], quotaExhausted: true }))));
    const save = await mount();
    await act(async () => expect(await save(word)).toBe("saved"));
    expect(calls.create).toHaveBeenCalledWith(expect.objectContaining({
      translation: "lasting a very short time",
      language: { pair: ["fr", "en"], stated: { term: "fr", translation: "en" } },
    }));
  });

  it("keeps a 成語 as a phrase, which the vocabulary knows", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ texts: { "畫蛇添足": "to overdo it" } }))));
    const save = await mount();
    await act(async () => expect(await save({ ...word, answer: "畫蛇添足", language: "zh-TW", partOfSpeech: "idiom" })).toBe("saved"));
    expect(calls.create).toHaveBeenCalledWith(expect.objectContaining({ term: "畫蛇添足", partOfSpeech: "phrase" }));
  });

  it("calls a word already kept a duplicate, not a failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const { DuplicateVocabularyError } = await import("@/lib/vocabulary/createEntry");
    calls.create.mockRejectedValueOnce(new DuplicateVocabularyError({} as never));
    const save = await mount();
    await act(async () => expect(await save(word)).toBe("duplicate"));
  });
});

describe("a word of the library's own, played", () => {
  const now = new Date();
  const review = (review_count: number): HangyumiReview => ({
    itemId: "kept", energy: 3,
    schedule: {
      status: "learning", next_review_at: new Date(now.getTime() + 86_400_000).toISOString(), last_reviewed_at: now.toISOString(),
      review_interval: 1, review_ease: 2.5, review_count, correct_count: 1, review_repetitions: 1, review_lapses: 0, retention_score: 100,
    },
  });

  it("has its new place in the schedule at once, and the rest of its row as it was", async () => {
    const updateItem = vi.fn();
    calls.library = { items: [{ id: "other" }, { id: "kept", word: "éphémère", favorite: true, review_count: 1 }], updateItem };
    await mount();
    act(() => calls.onReviewed!(review(2)));
    expect(updateItem).toHaveBeenCalledExactlyOnceWith({ id: "kept", word: "éphémère", favorite: true, ...review(2).schedule });
  });

  it("met for the first time, takes one of the day's new places, even if it is answered again today", async () => {
    window.localStorage.clear();
    resetFirstAnswersForTests();
    calls.library = { items: [], updateItem: vi.fn() };
    await mount();
    act(() => calls.onReviewed!(review(1)));
    expect(calls.library.updateItem).not.toHaveBeenCalled();
    expect(metToday([{ id: "kept", ...review(2).schedule }], now.getTime())).toBe(1);
  });

  it("changes nothing where there is no library", async () => {
    await mount();
    expect(() => act(() => calls.onReviewed!(review(2)))).not.toThrow();
  });
});
