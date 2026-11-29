import { describe, expect, it } from "vitest";

import type { VocabularyItem } from "@/lib/types/app";
import { reviewChanges, SNAPSHOT_LIMIT, snapshotOf } from "@/lib/vocabulary/wordYumiReturn";

/* =========================================================
   Word Yumi's status wave (Chi, 2026-11-29: 複習回來的狀態波): back from a
   review, what it changed turns over and what it only reviewed pulses.
   Nothing is guessed from the review page; only the library, read again.
   ========================================================= */

const word = (id: string, status: VocabularyItem["status"], lastReviewed: string | null = null) =>
  ({ id, status, last_reviewed_at: lastReviewed }) as unknown as VocabularyItem;

describe("the note taken on the way to a review", () => {
  it("keeps each word's status and last review", () => {
    const snapshot = snapshotOf([word("a", "new"), word("b", "learning", "2026-11-28T08:00:00Z")], null);
    expect(snapshot).toEqual({ a: ["new", null], b: ["learning", "2026-11-28T08:00:00Z"] });
  });

  it("can keep only some words, and never more than its limit", () => {
    expect(Object.keys(snapshotOf([word("a", "new"), word("b", "new")], new Set(["b"])))).toEqual(["b"]);
    const many = Array.from({ length: SNAPSHOT_LIMIT + 50 }, (_, i) => word(`w${i}`, "new"));
    expect(Object.keys(snapshotOf(many, null))).toHaveLength(SNAPSHOT_LIMIT);
  });
});

describe("what the review changed", () => {
  const before = snapshotOf(
    [word("moved", "new"), word("again", "learning", "2026-11-27T08:00:00Z"), word("untouched", "mastered", "2026-11-01T08:00:00Z")],
    null,
  );

  it("turns over a word whose status moved, from what it was", () => {
    const after = [word("moved", "learning", "2026-11-29T08:00:00Z")];
    expect(reviewChanges(before, after)).toEqual({ changed: [{ id: "moved", from: "new" }], reviewed: [] });
  });

  it("pulses a word reviewed without moving, and leaves an untouched one alone", () => {
    const after = [word("again", "learning", "2026-11-29T08:00:00Z"), word("untouched", "mastered", "2026-11-01T08:00:00Z")];
    expect(reviewChanges(before, after)).toEqual({ changed: [], reviewed: ["again"] });
  });

  it("knows nothing of words it did not note", () => {
    expect(reviewChanges(before, [word("new-word", "new", "2026-11-29T08:00:00Z")])).toEqual({ changed: [], reviewed: [] });
  });
});
