import { beforeEach, describe, expect, it, vi } from "vitest";

import { STORES, clearStore } from "@/lib/offline/db";
import { applyPending, queueMutation, readMirror, readOutbox, writeMirror } from "@/lib/offline/vocabulary";
import { nextReview } from "@/lib/review/schedule";
import { resetFirstAnswersForTests } from "@/lib/review/today";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   A card answered with no signal (Chi, 2026-12-29: 沒訊號也能複習)

   The review page opened without a signal and had no words, and an answer
   nobody heard was refused. Now it is kept with the time it was given, its
   new place worked out here, and sent when there is one; and since a request
   given up on may land after all, an answer carries an id the database
   counts once (supabase/tests/late_reviews.sql).
   ========================================================= */

type Reply = { data: unknown; error: { code?: string; message?: string } | null; status: number };
const server = vi.hoisted(() => ({ asked: [] as [string, Record<string, unknown>][], answer: null as unknown }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user: { id: "user-1" } } } }) },
    rpc: (name: string, given: Record<string, unknown>) => {
      server.asked.push([name, given]);
      return (server.answer as (name: string, given: Record<string, unknown>) => Promise<Reply>)(name, given);
    },
  }),
}));

const SAVED = { status: "learning", next_review_at: "2026-12-30T08:00:00.000Z", last_reviewed_at: "2026-12-29T08:00:00.000Z", review_interval: 1, review_ease: 2.5, review_count: 1, correct_count: 1, review_repetitions: 1, review_lapses: 0, retention_score: 76, last_review_grade: "good" };
const heard = async (): Promise<Reply> => ({ data: { ...SAVED, energy: 3 }, error: null, status: 200 });
/** What supabase-js answers for a request that never got there. */
const lost = async (): Promise<Reply> => ({ data: null, error: { message: "TypeError: Failed to fetch", code: "" }, status: 0 });
const WORD = { id: "word-1", review_ease: 2.5, review_repetitions: 2, review_interval: 6, review_count: 2, correct_count: 2, review_lapses: 0, last_reviewed_at: "2026-12-20T08:00:00.000Z", next_review_at: "2026-12-26T08:00:00.000Z" };
const online = (value: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);

let save: typeof import("@/lib/review/saveReviewResult");
let sync: typeof import("@/lib/offline/sync");
beforeEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  await clearStore(STORES.outbox);
  resetFirstAnswersForTests();
  window.localStorage.clear();
  server.asked = [];
  server.answer = heard;
  // The signal's own state (hooks/useOnline.ts) starts afresh with the module.
  vi.resetModules();
  save = await import("@/lib/review/saveReviewResult");
  sync = await import("@/lib/offline/sync");
});

describe("an answer nobody heard", () => {
  it("is kept with when it was given, and its word moves on here", async () => {
    server.answer = lost;
    const before = Date.now();
    const { update, ...paid } = await save.gradeCard(WORD, "good", "round-1");
    const [kept, ...more] = await readOutbox();

    expect(more).toEqual([]);
    expect(kept).toMatchObject({ kind: "review", itemId: "word-1", grade: "good", roundId: "round-1", answerId: server.asked[0][1].p_answer_id });
    expect(Date.parse(kept.at)).toBeGreaterThanOrEqual(before);
    expect(update).toEqual(nextReview(WORD, "good", Date.parse(kept.at)));
    expect(update).toMatchObject({ review_interval: 15, review_count: 3 });
    // What it pays is the database's to say, and it has not been asked.
    expect(paid).toEqual({});
  });

  it("is sent once there is a signal, as the same answer, and let go", async () => {
    server.answer = lost;
    await save.gradeCard(WORD, "good");
    await sync.flushOutbox();
    const [kept] = await readOutbox();
    server.answer = heard;
    expect((await sync.flushOutbox()).sent).toBe(1);
    expect(server.asked.at(-1)).toEqual(["save_review_answer", { p_item_id: "word-1", p_grade: "good", p_answer_id: server.asked[0][1].p_answer_id, p_answered_at: kept.at, p_round_id: null }]);
    expect(await readOutbox()).toEqual([]);
  });

  it("is not waited for longer than five seconds; if the first request lands after all, it is the same answer", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    server.answer = () => new Promise(() => undefined);
    const answered = save.gradeCard(WORD, "again");
    await vi.waitFor(() => expect(server.asked).toHaveLength(1));
    await vi.advanceTimersByTimeAsync(5_000);
    expect((await answered).update.review_repetitions).toBe(0);
    expect(await readOutbox()).toMatchObject([{ kind: "review", grade: "again", answerId: server.asked[0][1].p_answer_id }]);
  });

  it("goes without asking while the phone has no signal, and leaves the queue be", async () => {
    online(false);
    await save.beginReviewRound(["word-1", "word-2"], "round-1");
    await save.gradeCard(WORD, "good", "round-1");
    await save.gradeCard({ id: "word-2" }, "easy", "round-1");
    expect(server.asked).toEqual([]);
    expect((await readOutbox()).map(({ kind }) => kind)).toEqual(["round", "review", "review"]);
  });

  it("goes behind the ones already waiting, so they arrive in the order they were given", async () => {
    await queueMutation({ kind: "review", itemId: "word-0", grade: "good", answerId: "earlier" });
    await save.gradeCard(WORD, "good");
    await vi.waitFor(async () => expect(await readOutbox()).toEqual([]));
    expect(server.asked.map(([, given]) => given.p_item_id)).toEqual(["word-0", "word-1"]);
  });

  it("goes behind the word itself, when that was kept with no signal too", async () => {
    server.answer = lost;
    await queueMutation({ kind: "status", itemId: "word-1", status: "learning" });
    await save.gradeCard(WORD, "good");
    expect(server.asked).toEqual([]);
    expect((await readOutbox()).map(({ kind }) => kind)).toEqual(["status", "review"]);
  });

  it("is kept from a database in trouble as well", async () => {
    server.answer = async () => ({ data: null, error: { code: "57014", message: "canceling statement due to statement timeout" }, status: 500 });
    await save.gradeCard(WORD, "good");
    expect(await readOutbox()).toHaveLength(1);
  });

  it("counts a word met for the first time towards the day's new ones", async () => {
    server.answer = lost;
    await save.gradeCard({ id: "new-word" }, "good");
    expect(window.localStorage.getItem("exchange-notes:first-answers")).toContain("new-word");
  });
});

describe("an answer the database refused", () => {
  it("is said to be, and never kept", async () => {
    server.answer = async () => ({ data: null, error: { code: "P0002", message: "Vocabulary item not found." }, status: 500 });
    await expect(save.gradeCard(WORD, "good")).rejects.toMatchObject({ code: "P0002" });
    expect(await readOutbox()).toEqual([]);
  });
});

/* The copy was written only as the library was read, so a round done on the
   platform was dealt again in the tunnel. */
describe("the phone's own copy", () => {
  const row = { ...WORD, word: "bonjour" } as unknown as VocabularyItem;
  beforeEach(() => writeMirror([row], "user-1"));

  it("learns where a word went as soon as the database has said so", async () => {
    await save.gradeCard(WORD, "good");
    await vi.waitFor(async () => expect((await readMirror("user-1"))[0]).toMatchObject({ word: "bonjour", ...SAVED }));
    // What it paid is no part of the word.
    expect((await readMirror("user-1"))[0]).not.toHaveProperty("energy");
  });

  it("learns it from an answer that waited, before that leaves the queue", async () => {
    server.answer = lost;
    await save.gradeCard(WORD, "good");
    expect((await readMirror("user-1"))[0]).toEqual(row);
    await sync.flushOutbox();
    server.answer = heard;
    await sync.flushOutbox();
    expect(await readOutbox()).toEqual([]);
    expect((await readMirror("user-1"))[0]).toMatchObject({ word: "bonjour", ...SAVED });
  });
});

describe("the words on the phone, with what is waiting laid over them", () => {
  const row = { ...WORD, created_at: "2026-12-01T00:00:00.000Z" } as unknown as VocabularyItem;
  const answer = { id: 1, kind: "review" as const, at: "2026-12-29T08:00:00.000Z", itemId: "word-1", grade: "good" as const, answerId: "a" };

  it("have the answer's new place", () => {
    const [item] = applyPending([row], [answer]);
    expect(item).toMatchObject({ review_interval: 15, review_count: 3, last_reviewed_at: answer.at, next_review_at: "2027-01-13T08:00:00.000Z", last_review_grade: "good" });
  });

  it("are not moved twice by an answer the database has counted already", () => {
    const counted = { ...row, review_count: 3, review_interval: 15, last_reviewed_at: answer.at } as VocabularyItem;
    expect(applyPending([counted], [answer])).toEqual([counted]);
  });

  it("leave a round, and an answer to a word that is not here, alone", () => {
    expect(applyPending([row], [{ id: 1, kind: "round", at: answer.at, roundId: "r", itemIds: ["word-1"] }, { ...answer, itemId: "other" }])).toEqual([row]);
  });
});
