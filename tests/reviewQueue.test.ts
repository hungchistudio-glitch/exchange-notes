import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const supabaseState = vi.hoisted(() => ({
  client: null as unknown,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => supabaseState.client,
}));

import { getTodaysReview } from "@/lib/review/getTodaysReview";

// A device nobody has signed in to, unless a test says otherwise: a
// session read remembers its account (lib/supabase/deviceUser.ts).
beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("today's review queue", () => {
  it("includes legacy NULL schedules and due dates in chronological order", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-10T15:00:00.000Z"));

    const range = vi.fn().mockResolvedValue({
      data: [
        {
          id: "word-1",
          word: "bonjour",
          translation: "hello",
          word_language: "fr",
          translation_language: "en",
          texts: { fr: "bonjour", en: "hello" },
          examples: {},
        },
      ],
      error: null,
    });
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      or: vi.fn(),
      order: vi.fn(),
      range,
    };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.or.mockReturnValue(query);
    query.order.mockReturnValue(query);

    supabaseState.client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }),
      },
      from: vi.fn(() => query),
    };

    await expect(getTodaysReview()).resolves.toHaveLength(1);
    expect(query.or).toHaveBeenCalledWith(
      "next_review_at.is.null,next_review_at.lte.2026-09-10T15:00:00.000Z",
    );
    expect(query.order).toHaveBeenCalledWith("next_review_at", {
      ascending: true,
      nullsFirst: true,
    });
  });

  it("does not query vocabulary without an authenticated reader", async () => {
    const from = vi.fn();
    supabaseState.client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
      from,
    };

    await expect(getTodaysReview()).resolves.toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });

  it("calls a missing session on a device with an account offline, not empty", async () => {
    // An expired token with no signal: review must not say there are no words.
    window.localStorage.setItem("exchange-notes:device-user", "user-1");
    const from = vi.fn();
    supabaseState.client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
      from,
    };

    await expect(getTodaysReview()).rejects.toBeInstanceOf(TypeError);
    expect(from).not.toHaveBeenCalled();
  });
});

/* One read for what is due and the library together (2026-09-28): what is
   due is worked out locally, in the order lib/review/today.ts asks it. */
describe("the review screen's single read", () => {
  /** A database that answers at most 1,000 rows to a request, as Supabase does. */
  function library(rows: Record<string, unknown>[]) {
    const asked: [number, number][] = [];
    const query = {
      select: vi.fn(() => query),
      eq: vi.fn(() => query),
      order: vi.fn(() => query),
      range: vi.fn(async (from: number, to: number) => {
        asked.push([from, to]);
        return { data: rows.slice(from, Math.min(to + 1, from + 1_000)), error: null };
      }),
    };
    supabaseState.client = {
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "reader-1" } } }) },
      from: vi.fn(() => query),
    };
    return asked;
  }

  it("reads a library past the database's row limit whole", async () => {
    const asked = library(
      Array.from({ length: 1_234 }, (_, at) => ({ id: `w${at}`, word: `w${at}`, translation: "t", review_count: 0 })),
    );
    const { getReviewWords } = await import("@/lib/review/getTodaysReview");
    const { due, all, met } = await getReviewWords();
    expect(all).toHaveLength(1_234);
    expect(due.some((word) => word.id === "w1233")).toBe(true);
    expect(met).toBe(0);
    expect(asked).toEqual([[0, 499], [500, 999], [1_000, 1_499]]);
  });

  it("derives what is due from the library: to review, longest waiting first, then new words, newest kept first", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-10T15:00:00.000Z"));

    const row = (id: string, next: string | null, answered = 0, created = "2026-09-01T00:00:00.000Z") => ({
      id,
      word: id,
      translation: `${id}-t`,
      word_language: "fr",
      translation_language: "en",
      texts: { fr: id, en: `${id}-t` },
      examples: {},
      next_review_at: next,
      created_at: created,
      review_count: answered,
      last_reviewed_at: answered ? "2026-09-08T00:00:00.000Z" : null,
    });

    const asked = library([
      row("later", "2026-09-12T00:00:00.000Z", 2),
      row("new-old", "2026-09-02T00:00:00.000Z", 0, "2026-09-02T00:00:00.000Z"),
      row("due-late", "2026-09-10T14:00:00.000Z", 1),
      row("unscheduled", null, 3),
      row("new-late", "2026-09-10T00:00:00.000Z", 0, "2026-09-10T00:00:00.000Z"),
      row("due-early", "2026-09-09T00:00:00.000Z", 1),
    ]);

    const { getReviewWords } = await import("@/lib/review/getTodaysReview");
    const { due, all } = await getReviewWords();

    expect(due.map((word) => word.id)).toEqual(["unscheduled", "due-early", "due-late", "new-late", "new-old"]);
    expect(due.map((word) => word.fresh)).toEqual([false, false, false, true, true]);
    expect(all).toHaveLength(6);
    expect(asked).toHaveLength(1);
  });
});
