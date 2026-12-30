import { beforeEach, describe, expect, it, vi } from "vitest";

import { isOnline, reportNetworkFailure } from "@/hooks/useOnline";
import { STORES, clearStore } from "@/lib/offline/db";
import {
  draftVocabularyItem,
  queueMutation,
  readOutbox,
} from "@/lib/offline/vocabulary";

/* =========================================================
   Telling the server what happened while it was away

   Two kinds of failure, and treating them the same is how a queue either
   loses a reader's work or never drains. A request that never reached
   anyone is fine and will go through later. A request the server actively
   refused will be refused identically forever.
   ========================================================= */

const server = vi.hoisted(() => ({
  calls: 0,
  answer: null as { code?: string; message?: string } | null,
  throwNetwork: false,
  signedIn: true,
  payloads: [] as unknown[],
  asked: [] as [string, Record<string, unknown>][],
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => {
    const result = (payload?: unknown) => {
      server.calls += 1;
      server.payloads.push(payload);
      if (server.throwNetwork) throw new TypeError("Failed to fetch");
      return Promise.resolve({ error: server.answer });
    };

    const chain = {
      insert: result,
      update: () => ({ eq: result }),
      delete: () => ({ eq: result }),
    };

    return {
      auth: { getSession: async () => ({ data: { session: server.signedIn ? { user: { id: "user-1" } } : null } }) },
      from: () => chain,
      rpc: (name: string, given: Record<string, unknown>) => {
        server.asked.push([name, given]);
        return result(given);
      },
    };
  },
}));

const { flushOutbox } = await import("@/lib/offline/sync");

describe("flushOutbox", () => {
  beforeEach(async () => {
    await clearStore(STORES.outbox);
    server.calls = 0;
    server.answer = null;
    server.throwNetwork = false;
    server.signedIn = true;
    server.payloads = [];
    server.asked = [];
  });

  it("sends what was saved with no connection, and forgets it once taken", async () => {
    await queueMutation({ kind: "delete", itemId: "a" });
    await queueMutation({ kind: "status", itemId: "b", status: "mastered" });

    const result = await flushOutbox();

    expect(result.sent).toBe(2);
    expect(await readOutbox()).toHaveLength(0);
  });

  it("gives a legacy offline insert a first review date when replayed", async () => {
    const item = draftVocabularyItem({
      user_id: "user-1",
      created_at: "2026-09-01T12:00:00.000Z",
      next_review_at: null,
    });

    await queueMutation({ kind: "insert", item });
    await flushOutbox();

    expect(server.payloads[0]).toMatchObject({
      next_review_at: "2026-09-01T12:00:00.000Z",
    });
  });

  it("keeps everything when there is still no connection", async () => {
    await queueMutation({ kind: "delete", itemId: "a" });
    server.throwNetwork = true;

    const result = await flushOutbox();

    // Nothing was delivered and nothing is lost. It goes next time.
    expect(result.sent).toBe(0);
    expect(result.remaining).toBe(1);
    expect(await readOutbox()).toHaveLength(1);
  });

  it("stops at the first entry it cannot deliver, rather than skipping it", async () => {
    await queueMutation({ kind: "status", itemId: "a", status: "learning" });
    await queueMutation({ kind: "status", itemId: "a", status: "mastered" });

    server.throwNetwork = true;

    await flushOutbox();

    // The queue is ordered because the changes were. Sending the second
    // edit before the first is how a reader ends up with a value they
    // never chose.
    expect(await readOutbox()).toHaveLength(2);
  });

  it("drops a change the server refused, instead of retrying it forever", async () => {
    await queueMutation({ kind: "delete", itemId: "a" });
    // A check constraint will fail identically in an hour.
    server.answer = { code: "23514", message: "violates check constraint" };

    const result = await flushOutbox();

    expect(result.dropped).toBe(1);
    expect(await readOutbox()).toHaveLength(0);
  });

  it("treats an already-present row as delivered", async () => {
    await queueMutation({ kind: "delete", itemId: "a" });
    // A duplicate key means the word arrived — from another device, or
    // from a retry whose response was lost. That is success, not failure.
    server.answer = { code: "23505", message: "duplicate key" };

    await flushOutbox();

    expect(await readOutbox()).toHaveLength(0);
  });

  it("leaves a server error it does not recognise for another attempt", async () => {
    await queueMutation({ kind: "delete", itemId: "a" });
    server.answer = { code: "57014", message: "statement timeout" };

    const result = await flushOutbox();

    // A timeout is the server being busy, not the server saying no.
    expect(result.dropped).toBe(0);
    expect(await readOutbox()).toHaveLength(1);
  });

  it("does nothing, cheaply, when there is nothing to send", async () => {
    const result = await flushOutbox();

    expect(result).toEqual({ sent: 0, dropped: 0, remaining: 0 });
    expect(server.calls).toBe(0);
  });

  it("opens a round, then sends its answers with the time each was given", async () => {
    await queueMutation({ kind: "round", roundId: "round-1", itemIds: ["a", "b"] });
    await queueMutation({ kind: "review", itemId: "a", grade: "good", answerId: "answer-1", roundId: "round-1" }, "2026-12-29T08:00:00.000Z");
    await queueMutation({ kind: "review", itemId: "c", grade: "again", answerId: "answer-2" }, "2026-12-29T08:01:00.000Z");

    expect((await flushOutbox()).sent).toBe(3);
    expect(server.asked).toEqual([
      ["begin_yumi_review_round", { p_round_id: "round-1", p_item_ids: ["a", "b"] }],
      ["save_review_answer", { p_item_id: "a", p_grade: "good", p_answer_id: "answer-1", p_answered_at: "2026-12-29T08:00:00.000Z", p_round_id: "round-1" }],
      ["save_review_answer", { p_item_id: "c", p_grade: "again", p_answer_id: "answer-2", p_answered_at: "2026-12-29T08:01:00.000Z", p_round_id: null }],
    ]);
  });

  it("lets go of an answer to a word that was deleted meanwhile", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await queueMutation({ kind: "review", itemId: "gone", grade: "good", answerId: "answer-1" });
    server.answer = { code: "P0002", message: "Vocabulary item not found." };

    expect((await flushOutbox()).dropped).toBe(1);
    expect(await readOutbox()).toHaveLength(0);
    quiet.mockRestore();
  });

  /* The token failed to refresh and the next request got through: asked as
     nobody, the database refuses every change with 42501, which is dropped. */
  it("does not take a request that never got there for the server's answer", async () => {
    await queueMutation({ kind: "delete", itemId: "a" });
    reportNetworkFailure();
    // What supabase-js 2 answers for it: no exception, and an error without a code.
    server.answer = { code: "", message: "TypeError: Failed to fetch" };

    expect(await flushOutbox()).toEqual({ sent: 0, dropped: 0, remaining: 1 });
    expect(isOnline()).toBe(false);

    server.answer = null;
    expect((await flushOutbox()).sent).toBe(1);
    expect(isOnline()).toBe(true);
  });

  it("tries again by itself while something is waiting, and stops once nothing is", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    // On its own: the tests before this one have left a try of theirs waiting.
    vi.resetModules();
    const { flushOutbox, TRY_AGAIN_MS } = await import("@/lib/offline/sync");
    try {
      await queueMutation({ kind: "delete", itemId: "a" });
      server.throwNetwork = true;
      await flushOutbox();
      expect(server.calls).toBe(1);

      server.throwNetwork = false;
      await vi.advanceTimersByTimeAsync(TRY_AGAIN_MS);
      await vi.waitFor(async () => expect(await readOutbox()).toEqual([]));
      expect(server.calls).toBe(2);

      await vi.advanceTimersByTimeAsync(TRY_AGAIN_MS * 3);
      expect(server.calls).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("sends nothing as nobody, and keeps it all", async () => {
    await queueMutation({ kind: "delete", itemId: "a" });
    server.signedIn = false;
    server.answer = { code: "42501", message: "permission denied" };

    expect(await flushOutbox()).toEqual({ sent: 0, dropped: 0, remaining: 1 });
    expect(server.calls).toBe(0);
    expect(await readOutbox()).toHaveLength(1);
  });
});
