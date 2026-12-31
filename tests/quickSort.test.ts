import { beforeEach, describe, expect, it, vi } from "vitest";

import { STORES, clearStore } from "@/lib/offline/db";
import { applyPending, queueMutation, readMirror, readOutbox, writeMirror } from "@/lib/offline/vocabulary";
import { buildReviewAnalytics } from "@/lib/review/analytics";
import { reviewWordsOf } from "@/lib/review/getTodaysReview";
import { isUnsorted, leftToSort, nextDay, putAside, sortedAs, sortedReplies, sortedRow, toSort, withSorts } from "@/lib/review/quickSort";
import { metToday, resetFirstAnswersForTests, todaysCards } from "@/lib/review/today";
import type { SortedAs, VocabularyItem } from "@/lib/types/app";
import { NEW_LIGHT, wordLight } from "@/lib/vocabulary/wordLight";

/* =========================================================
   Quick sort (Chi, 2026-12-31): known, to learn, or for later

   The rule itself is the database's (supabase/tests/quick_sort.sql), and
   tests/databaseChecks.test.ts asks both copies about the same words. Here:
   what the rest of the app makes of a sorted word, and how one is sent.
   ========================================================= */

type Reply = { data: unknown; error: { code?: string; message?: string } | null };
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

const NOW = new Date(2026, 11, 31, 21, 15).getTime();
const DAY = 86_400_000;
const midnight = new Date(2027, 0, 1).getTime();
const ago = (days: number) => new Date(NOW - days * DAY).toISOString();

const word = (id: string, over: Partial<VocabularyItem> = {}): VocabularyItem =>
  ({
    id, user_id: "user-1", word: id, translation: "字", definition: null, example_sentence: null, translated_example: null, part_of_speech: null, pronunciation: null, source_type: "manual",
    status: "new", next_review_at: ago(3), created_at: ago(3), updated_at: ago(3), last_reviewed_at: null, review_count: 0, correct_count: 0, review_interval: 0, review_ease: 2.5, review_repetitions: 0,
    ...over,
  }) as VocabularyItem;
const asked = (id: string, over: Partial<VocabularyItem> = {}) =>
  word(id, { status: "learning", review_count: 2, correct_count: 2, last_reviewed_at: ago(5), next_review_at: ago(1), review_interval: 4, review_repetitions: 2, ...over });
const sorted = (id: string, as: SortedAs, at = NOW, over: Partial<VocabularyItem> = {}) => sortedRow(word(id, over), as, at);
const online = (value: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);

beforeEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  await clearStore(STORES.outbox);
  resetFirstAnswersForTests();
  window.localStorage.clear();
  server.asked = [];
  server.answer = async (_name: string, given: { p_sorts?: { id: string; as: string | null }[] }) => ({
    data: given.p_sorts?.map(({ id, as }) => ({ id, sorted_as: as, next_review_at: "2027-02-03T16:00:00+00:00", review_count: 0 })) ?? {},
    error: null,
  });
});

describe("the cards to sort", () => {
  it("are the words never asked and never sorted, the newest kept first", () => {
    const rows = [word("old", { created_at: ago(90) }), word("new", { created_at: ago(1) }), asked("asked"), sorted("known", "known"), sorted("learn", "learn"), sorted("later", "later"), word("back", { sorted_at: ago(1) })];
    expect(toSort(rows).map((row) => row.id)).toEqual(["new", "back", "old"]);
    expect(rows.filter(isUnsorted)).toHaveLength(3);
  });

  it("knows the ones put aside, first the ones put aside longest ago; an answer since says more", () => {
    const rows = [sorted("second", "later", NOW - DAY), sorted("first", "later", NOW - 3 * DAY), { ...sorted("asked since", "later"), review_count: 1 }, sorted("known", "known")];
    expect(putAside(rows).map((row) => row.id)).toEqual(["first", "second"]);
    expect(sortedAs(rows[2])).toBeNull();
    expect(sortedAs(rows[3])).toBe("known");
  });

  it("are counted for the library: none is still something while there are some put aside", () => {
    expect(leftToSort([word("a"), word("b"), asked("c"), sorted("d", "later")])).toBe(2);
    expect(leftToSort([asked("c"), sorted("d", "later")])).toBe(0);
    expect(leftToSort([asked("c"), sorted("d", "known")])).toBeNull();
    expect(leftToSort([])).toBeNull();
  });
});

describe("a sorted word", () => {
  it("known is checked at the start of the thirtieth day, one step short of mastered", () => {
    const row = sorted("w", "known");
    expect(nextDay(NOW)).toBe(midnight);
    expect(Date.parse(row.next_review_at!)).toBe(midnight + 29 * DAY);
    expect(row).toMatchObject({ sorted_as: "known", status: "learning", review_count: 0, review_repetitions: 4 });
    expect(Date.parse(row.last_reviewed_at!)).toBe(NOW);
  });

  it("to learn comes out the next day and is still new; for later does not come out", () => {
    expect(sorted("w", "learn")).toMatchObject({ status: "new", last_reviewed_at: null, next_review_at: new Date(midnight).toISOString() });
    expect(Date.parse(sorted("w", "later").next_review_at!)).toBeGreaterThan(NOW + 9 * 365 * DAY);
  });

  it("taken back is as it was; the latest word on it stands; an asked one is left alone", () => {
    const was = word("w");
    for (const as of ["known", "learn", "later"] as const) {
      expect(sortedRow(sortedRow(was, as, NOW - 5_000), null, NOW)).toEqual({ ...was, next_review_at: was.created_at, sorted_as: null, sorted_at: new Date(NOW).toISOString() });
    }
    const known = sorted("w", "known");
    expect(sortedRow(known, "later", NOW - 1)).toBe(known);
    const reviewed = asked("w");
    expect(sortedRow(reviewed, "known", NOW)).toBe(reviewed);
  });
});

describe("what the day makes of them", () => {
  const TOMORROW = midnight + 8 * 3_600_000;

  it("asks those to be learned from the next day, the first sorted first, before the newest kept", () => {
    const rows = [word("newest", { created_at: ago(0.1), next_review_at: ago(0.1) }), word("older"), sorted("b", "learn", NOW - 1_000), sorted("a", "learn", NOW - 9_000), sorted("known", "known"), sorted("later", "later"), asked("due")];
    expect(todaysCards(rows, NOW).cards.map((row) => row.id)).toEqual(["due", "newest", "older"]);
    expect(todaysCards(rows, TOMORROW).cards.map((row) => row.id)).toEqual(["due", "a", "b", "newest", "older"]);
    expect(todaysCards(rows, midnight + 29 * DAY + 1).cards.map((row) => row.id)).toEqual(["due", "known", "a", "b", "newest", "older"]);
  });

  it("does not take the check of a known word for one of the ten new words, nor sorting one for an answer", () => {
    const checked = { ...sorted("known", "known", NOW - 30 * DAY), review_count: 1, last_reviewed_at: new Date(NOW).toISOString() };
    expect(metToday([checked], NOW)).toBe(0);
    expect(metToday([{ ...checked, sorted_as: "learn" }], NOW)).toBe(1);

    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    const many = Array.from({ length: 300 }, (_, at) => sorted(`known-${at}`, "known"));
    expect(buildReviewAnalytics(many).clearedToday).toBe(0);
    expect(buildReviewAnalytics([...many, asked("answered", { last_reviewed_at: ago(0.01), next_review_at: new Date(NOW + DAY).toISOString() })]).clearedToday).toBe(1);
  });

  it("tells the review page what was said of each, until it is asked", () => {
    const of = (row: VocabularyItem) => reviewWordsOf([row], NOW).all[0]?.sorted;
    expect(of(sorted("w", "later"))).toBe("later");
    expect(of({ ...sorted("w", "later"), review_count: 1 })).toBeNull();
    expect(of(sorted("w", "known"))).toBe("known");
    expect(of(word("w"))).toBeNull();
  });

  it("puts what was sorted on the page into the library, and leaves the library alone once it is there", () => {
    const rows = [word("a"), word("b")];
    const sorts = new Map([["a", { as: "known" as const, at: NOW }]]);
    const once = withSorts(rows, sorts);
    expect(once.map((row) => row.sorted_as)).toEqual(["known", undefined]);
    expect(once[1]).toBe(rows[1]);
    expect(withSorts(once, sorts)).toBe(once);
    // The database's answer to that very sort, its check on another day, is not put back.
    const answered = [{ ...once[0], next_review_at: "2027-02-05T16:00:00+00:00" }, once[1]];
    expect(withSorts(answered, sorts)).toBe(answered);
  });

  it("shines nearly as a word known, until its check says more", () => {
    const known = sorted("w", "known");
    expect(wordLight(known, NOW)).toBeGreaterThan(0.85);
    expect(wordLight(known, NOW)).toBeLessThan(1);
    expect(wordLight(known, NOW + 29 * DAY)).toBeLessThan(wordLight(known, NOW + 10 * DAY));
    expect(wordLight({ ...known, review_count: 1, last_review_grade: "again" }, NOW)).toBeLessThan(NEW_LIGHT);
    expect(wordLight(sorted("w", "learn"), NOW)).toBe(NEW_LIGHT);
    expect(wordLight(sorted("w", "later"), NOW)).toBe(NEW_LIGHT);
  });
});

describe("saving one", () => {
  /* On their own: the line keeps its timers and its one flight in the module. */
  const fresh = async () => {
    vi.resetModules();
    return { ...(await import("@/lib/review/saveSort")), ...(await import("@/lib/offline/sync")) };
  };

  it("is written down first and sent a moment later, those made meanwhile in one request, in order", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { saveSort, SORTS_WAIT_MS } = await fresh();
    await writeMirror([word("a"), word("b")], "user-1");
    expect(await saveSort("a", "known", NOW)).toBe(true);
    expect(await saveSort("b", "learn", NOW + 400)).toBe(true);
    expect(await saveSort("a", null, NOW + 900)).toBe(true);
    expect(server.asked).toEqual([]);
    expect(await readOutbox()).toHaveLength(3);

    await vi.advanceTimersByTimeAsync(SORTS_WAIT_MS);
    vi.useRealTimers();
    await vi.waitFor(async () => expect(await readOutbox()).toEqual([]));
    const tomorrow = new Date(midnight).toISOString();
    expect(server.asked).toEqual([["sort_words", { p_sorts: [
      { id: "a", as: "known", at: new Date(NOW).toISOString(), tomorrow },
      { id: "b", as: "learn", at: new Date(NOW + 400).toISOString(), tomorrow },
      { id: "a", as: null, at: new Date(NOW + 900).toISOString(), tomorrow },
    ] }]]);
    // What the database answered is on the phone before the line lets go of it.
    expect((await readMirror("user-1")).find((row) => row.id === "b")).toMatchObject({ word: "b", sorted_as: "learn", next_review_at: "2027-02-03T16:00:00+00:00" });
  });

  it("shows in the phone's own words until then, and after a reload", async () => {
    online(false);
    const { saveSort, sendSorts } = await fresh();
    await saveSort("a", "known", NOW);
    await saveSort("b", "later", NOW);
    await saveSort("b", null, NOW + 1_000);
    sendSorts();
    expect(server.asked).toEqual([]);
    const [a, b, c] = applyPending([word("a"), word("b"), word("c")], await readOutbox()).sort((x, y) => x.id.localeCompare(y.id));
    expect(a).toEqual(sorted("a", "known"));
    expect(b).toMatchObject({ sorted_as: null, next_review_at: word("b").created_at });
    expect(c).toEqual(word("c"));
  });

  it("goes a hundred at a time, and never past a change of another kind", async () => {
    const { flushOutbox } = await fresh();
    for (let at = 0; at < 120; at += 1) await queueMutation({ kind: "sort", itemId: `w-${at}`, as: "known", tomorrow: ago(0) });
    await queueMutation({ kind: "review", itemId: "w-1", grade: "good", answerId: "answer-1" });
    await queueMutation({ kind: "sort", itemId: "last", as: "learn", tomorrow: ago(0) });
    expect(await flushOutbox()).toEqual({ sent: 122, dropped: 0, remaining: 0 });
    expect(server.asked.map(([name, given]) => [name, (given.p_sorts as unknown[] | undefined)?.length])).toEqual([["sort_words", 100], ["sort_words", 20], ["save_review_answer", undefined], ["sort_words", 1]]);
    expect(await readOutbox()).toEqual([]);
  });

  it("does not have the cookies counted again for words that were only sorted", async () => {
    const counted = vi.fn();
    const { ENERGY_REFRESH_EVENT } = await import("@/lib/shop/energy");
    window.addEventListener(ENERGY_REFRESH_EVENT, counted);
    try {
      const { flushOutbox } = await fresh();
      await queueMutation({ kind: "sort", itemId: "a", as: "known", tomorrow: ago(0) });
      await flushOutbox();
      expect(counted).not.toHaveBeenCalled();
      await queueMutation({ kind: "review", itemId: "a", grade: "good", answerId: "answer-1" });
      await flushOutbox();
      expect(counted).toHaveBeenCalledTimes(1);
      await queueMutation({ kind: "sort", itemId: "b", as: "known", tomorrow: ago(0) });
      await flushOutbox();
      expect(counted).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener(ENERGY_REFRESH_EVENT, counted);
    }
  });

  it("stays, all of them, when the request never got there; and leaves when the database will never take it", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { flushOutbox } = await fresh();
    for (const itemId of ["a", "b", "c"]) await queueMutation({ kind: "sort", itemId, as: "known", tomorrow: ago(0) });
    server.answer = async () => ({ data: null, error: { code: "", message: "TypeError: Failed to fetch" } });
    expect(await flushOutbox()).toEqual({ sent: 0, dropped: 0, remaining: 3 });

    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    server.answer = async () => ({ data: null, error: { code: "22023", message: "Unknown sort." } });
    expect(await flushOutbox()).toEqual({ sent: 0, dropped: 3, remaining: 0 });
    quiet.mockRestore();
  });

  it("is sent at once where the browser gives the app nowhere to keep it, and says so if that fails", async () => {
    vi.resetModules();
    vi.doMock("@/lib/offline/db", async (original) => ({ ...(await original<typeof import("@/lib/offline/db")>()), appendRecord: async () => false }));
    try {
      const { saveSort } = await import("@/lib/review/saveSort");
      expect(await saveSort("a", "known", NOW)).toBe(true);
      expect(server.asked).toEqual([["sort_words", { p_sorts: [{ id: "a", as: "known", at: new Date(NOW).toISOString(), tomorrow: new Date(midnight).toISOString() }] }]]);
      server.answer = async () => ({ data: null, error: { code: "", message: "TypeError: Failed to fetch" } });
      expect(await saveSort("a", "known", NOW)).toBe(false);
      server.answer = async () => { throw new TypeError("Failed to fetch"); };
      expect(await saveSort("a", "known", NOW)).toBe(false);
    } finally {
      vi.doUnmock("@/lib/offline/db");
    }
  });

  it("reads the database's answer, and nothing that is not one", () => {
    expect(sortedReplies([{ id: "a", next_review_at: "2027-02-03T16:00:00+00:00" }, { id: 3 }, null, "x", { id: "b" }])).toEqual([{ id: "a", next_review_at: "2027-02-03T16:00:00+00:00" }]);
    expect(sortedReplies(null)).toEqual([]);
    expect(sortedReplies({ id: "a" })).toEqual([]);
  });
});
