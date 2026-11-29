import { describe, expect, it } from "vitest";

import { cleanReviewWords, type ReviewWord } from "@/lib/review/getTodaysReview";
import { parseReviewScope, scopeParam, scopedReviewCount, scopedReviewWords } from "@/lib/review/scope";

/* =========================================================
   A review of one collection or one kind (Word Yumi's 複習此分類,
   2026-11-28). The scope comes from the query string: it is parsed
   strictly, and a scope that does not hold reviews nothing, never the
   whole library. The card's count and the page's queue agree.
   ========================================================= */

const COLLECTION = "7d4f8a2e-3b1c-4d5e-9f60-1a2b3c4d5e6f";

const row = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  word: `word-${id}`,
  translation: `palabra-${id}`,
  word_language: "en",
  translation_language: "zh-TW",
  category: "objects",
  status: "learning",
  created_at: "2026-11-01T00:00:00Z",
  ...over,
});

describe("parsing a scope", () => {
  it("reads a collection and a kind", () => {
    expect(parseReviewScope(`collection:${COLLECTION}`)).toEqual({ kind: "collection", id: COLLECTION });
    expect(parseReviewScope(`collection:${COLLECTION.toUpperCase()}`)).toEqual({ kind: "collection", id: COLLECTION });
    for (const category of ["people", "objects", "actions", "other"] as const) {
      expect(parseReviewScope(`category:${category}`)).toEqual({ kind: "category", category });
    }
  });

  it("refuses anything else", () => {
    for (const value of [
      null,
      undefined,
      "",
      "collection:",
      "collection:not-a-uuid",
      `collection:${COLLECTION}:extra`,
      "category:weak",
      "category:Objects",
      "weak",
      "all",
      `folder:${COLLECTION}`,
    ]) {
      expect(parseReviewScope(value)).toBeNull();
    }
  });

  it("writes back what it reads", () => {
    for (const value of [`collection:${COLLECTION}`, "category:people"]) {
      expect(scopeParam(parseReviewScope(value)!)).toBe(value);
    }
  });
});

describe("the words a scope reviews", () => {
  const rows = [
    row("a"),
    row("b", { category: "people" }),
    row("c", { category: undefined }),
    row("d", { word_language: "ja", category: "objects" }),
    row("e", { translation: "" }),
    row("f", { category: "objects" }),
    row("g", { category: "legacy-kind" }),
  ];
  const words: ReviewWord[] = cleanReviewWords(rows as Parameters<typeof cleanReviewWords>[0]);

  it("takes a kind, with no kind (or one the app does not know) counted as other", () => {
    expect(scopedReviewWords(words, { kind: "category", category: "objects" }, null, null).map((word) => word.id)).toEqual(["a", "d", "f"]);
    expect(scopedReviewWords(words, { kind: "category", category: "other" }, null, null).map((word) => word.id)).toEqual(["c", "g"]);
  });

  it("keeps to the language asked for", () => {
    expect(scopedReviewWords(words, { kind: "category", category: "objects" }, null, "en").map((word) => word.id)).toEqual(["a", "f"]);
    expect(scopedReviewWords(words, { kind: "category", category: "objects" }, null, "ja").map((word) => word.id)).toEqual(["d"]);
  });

  it("takes a collection's members only, and nothing for an empty or unknown one", () => {
    const scope = { kind: "collection", id: COLLECTION } as const;
    expect(scopedReviewWords(words, scope, new Set(["b", "f", "zzz"]), null).map((word) => word.id)).toEqual(["b", "f"]);
    expect(scopedReviewWords(words, scope, new Set(), null)).toEqual([]);
    expect(scopedReviewWords(words, scope, null, null)).toEqual([]);
  });

  it("never counts a word the review cannot ask (no translation)", () => {
    expect(scopedReviewCount(rows, { kind: "category", category: "objects" }, null, null)).toBe(3);
    expect(scopedReviewWords(words, { kind: "category", category: "objects" }, null, null).some((word) => word.id === "e")).toBe(false);
  });

  it("counts on the card what the page will queue", () => {
    const scope = { kind: "collection", id: COLLECTION } as const;
    const members = new Set(["a", "b", "d", "e"]);
    for (const language of [null, "en", "ja"] as const) {
      expect(scopedReviewCount(rows, scope, members, language)).toBe(scopedReviewWords(words, scope, members, language).length);
    }
  });
});
