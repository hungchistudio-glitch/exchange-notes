import { beforeEach, describe, expect, it, vi } from "vitest";

/* The day's story is written once (app/api/story; Chi, 2026-12-31: 每天一篇，
   用 AI 免費額度): what it must not do is ask the model when there is one, or
   take a try away for an answer nobody could read. */

const ids = ["a", "b", "c", "d"].map((letter) => `${letter.repeat(8)}-0000-4000-8000-000000000000`);
const terms = ["harbour", "umbrella", "borrow", "journey"];
const mocks = vi.hoisted(() => ({
  user: { id: "reader-1" } as { id: string } | null,
  written: [] as unknown[],
  rows: [] as Record<string, unknown>[],
  off: false,
  ask: vi.fn(),
  consume: vi.fn(async () => true),
  refund: vi.fn(async () => undefined),
  keep: vi.fn(),
}));
vi.mock("@google/genai", () => ({ GoogleGenAI: class {} }));
vi.mock("@/lib/ai/askText", () => ({ askText: mocks.ask }));
vi.mock("@/lib/ai/dailyQuota", () => ({ consumeDailyQuota: mocks.consume, refundDailyQuota: mocks.refund }));
vi.mock("@/lib/ai/region", () => ({ aiOffHere: async () => mocks.off }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ rpc: mocks.keep }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: mocks.user } }) },
    rpc: async () => ({ data: mocks.written, error: null }),
    from: () => ({
      select: () => ({ eq: (_: string, owner: string) => ({ in: async (_id: string, wanted: string[]) => ({ data: mocks.rows.filter((row) => row.user_id === owner && wanted.includes(row.id as string)), error: null }) }) }),
    }),
  }),
}));

import { POST } from "@/app/api/story/route";

const TEXTS = ["Mia stood at the harbour.", "She had no umbrella.", "“You can borrow mine,” he said.", "It was a long journey home."];
const good = { text: JSON.stringify({ title: "Rain", titleMeaning: "雨", sentences: TEXTS.map((text) => ({ text, meaning: "一句話。" })), words: [] }), model: "m" };
const row = (story: Record<string, unknown>) => ({ day: "2026-12-31", language: "en", meaning_language: "zh-TW", title: story.p_title, title_meaning: story.p_title_meaning, sentences: story.p_sentences, words: story.p_words, created_at: "2026-12-31T08:00:00Z", read_at: null });
const post = async (body: unknown = { ids }) => {
  const response = await POST(new Request("http://localhost/api/story", { method: "POST", body: JSON.stringify(body) }));
  return { status: response.status, body: await response.json() };
};

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "a-key-for-the-test");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  Object.assign(mocks, { user: { id: "reader-1" }, written: [], off: false });
  mocks.rows = terms.map((word, n) => ({ id: ids[n], user_id: "reader-1", word, translation: "中文", word_language: "en", translation_language: "zh-TW", texts: {} }));
  mocks.ask.mockReset().mockResolvedValue(good);
  mocks.consume.mockClear().mockResolvedValue(true);
  mocks.refund.mockClear();
  mocks.keep.mockReset().mockImplementation(async (_name: string, story: Record<string, unknown>) => ({ data: [row(story)], error: null }));
});

describe("the day's story", () => {
  it("is written out of the reader's own words, kept, and given back", async () => {
    const { status, body } = await post();
    expect(status).toBe(200);
    expect(body.story.words.map((word: { term: string }) => word.term)).toEqual(terms);
    expect(mocks.keep).toHaveBeenCalledWith("keep_daily_story", expect.objectContaining({ p_user_id: "reader-1", p_language: "en", p_meaning_language: "zh-TW" }));
    expect(mocks.consume).toHaveBeenCalledTimes(1);
    expect(mocks.refund).not.toHaveBeenCalled();
    // Thought through: answered at once, the real model's sentences were wrong.
    expect(mocks.ask.mock.calls[0][1]).toMatchObject({ thinking: "HIGH" });
  });

  it("is not written twice", async () => {
    mocks.written = [row({ p_title: "Written", p_title_meaning: "", p_sentences: [{ text: "One.", meaning: "一。" }], p_words: [] })];
    const { body } = await post();
    expect(body.story.title).toBe("Written");
    expect(mocks.ask).not.toHaveBeenCalled();
    expect(mocks.consume).not.toHaveBeenCalled();
  });

  it("is asked for once more when the answer is no story, and costs nothing when neither is", async () => {
    mocks.ask.mockResolvedValueOnce({ text: "{\"title\":", model: "m" }).mockResolvedValueOnce(good);
    expect((await post()).status).toBe(200);
    expect(mocks.ask).toHaveBeenCalledTimes(2);

    mocks.ask.mockReset().mockResolvedValue({ text: "{}", model: "m" });
    expect(await post()).toEqual({ status: 503, body: { error: "busy" } });
    expect(mocks.ask).toHaveBeenCalledTimes(2);
    expect(mocks.refund).toHaveBeenCalledTimes(1);

    mocks.ask.mockReset().mockResolvedValue({ text: null, quotaResetsAt: null });
    expect((await post()).body.error).toBe("busy");
    expect(mocks.ask).toHaveBeenCalledTimes(1);
  });

  it("gives the try back when it could not be kept", async () => {
    mocks.keep.mockResolvedValue({ data: null, error: new Error("the database is away") });
    expect((await post()).status).toBe(500);
    expect(mocks.refund).toHaveBeenCalledWith("reader-1", "daily_story");
  });

  it("is never made of anybody else's words", async () => {
    mocks.rows.forEach((each) => { each.user_id = "somebody-else"; });
    expect(await post()).toEqual({ status: 400, body: { error: "words" } });
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it("says why there is none, before the model is asked", async () => {
    expect((await post({ ids: ids.slice(0, 2) })).body.error).toBe("words");
    expect((await post({ ids: ["not-an-id", 4, null, "x"] })).body.error).toBe("words");
    expect((await post(null)).body.error).toBe("words");
    mocks.consume.mockResolvedValueOnce(false);
    expect(await post()).toEqual({ status: 429, body: { error: "limit" } });
    mocks.off = true;
    expect(await post()).toEqual({ status: 403, body: { error: "region" } });
    mocks.user = null;
    expect((await post()).status).toBe(401);
    expect(mocks.ask).not.toHaveBeenCalled();
  });
});
