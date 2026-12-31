import type { VocabularyItem, VocabularyStatus } from "@/lib/types/app";

/* =========================================================
   What a review changed, for Word Yumi's status wave (Chi, 2026-11-29:
   複習回來的狀態波)

   When the reader leaves Word Yumi for a review, it notes how each word of
   that group stood: its status and when it was last reviewed. Back from the
   review, with the library read again, the words whose status moved turn
   over to their new one, in a wave from her eye, and the ones reviewed
   without moving pulse once. Nothing is guessed: a word counts as reviewed
   only if its last review time changed, and as changed only if its status
   did.
   ========================================================= */

/** How each word stood: its status, and when it was last reviewed. */
export type StatusSnapshot = Record<string, [VocabularyStatus, string | null]>;

/** The most words a snapshot keeps: every one that can be on her (MAX_TILES, lib/vocabulary/wordSculpture.ts). */
export const SNAPSHOT_LIMIT = 2_000;

export function snapshotOf(items: readonly VocabularyItem[], ids: ReadonlySet<string> | null): StatusSnapshot {
  const snapshot: StatusSnapshot = {};
  let kept = 0;
  for (const item of items) {
    if (ids && !ids.has(item.id)) continue;
    if (kept >= SNAPSHOT_LIMIT) break;
    snapshot[item.id] = [item.status, item.last_reviewed_at ?? null];
    kept += 1;
  }
  return snapshot;
}

export type ReviewChanges = {
  /** Words whose status moved, and what it was. */
  changed: Array<{ id: string; from: VocabularyStatus }>;
  /** Words reviewed whose status stayed. */
  reviewed: string[];
};

export function reviewChanges(snapshot: StatusSnapshot, items: readonly VocabularyItem[]): ReviewChanges {
  const changed: ReviewChanges["changed"] = [];
  const reviewed: string[] = [];
  for (const item of items) {
    const before = snapshot[item.id];
    if (!before) continue;
    const [status, lastReviewed] = before;
    if (item.status !== status) changed.push({ id: item.id, from: status });
    else if ((item.last_reviewed_at ?? null) !== lastReviewed) reviewed.push(item.id);
  }
  return { changed, reviewed };
}
