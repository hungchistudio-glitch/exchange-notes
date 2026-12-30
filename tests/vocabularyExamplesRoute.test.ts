import { beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   A sentence for a word that was kept without one
   (Chi, 2026-12-30: AI 有空時，替沒有例句的字補上例句)

   Nobody watches this happen, so what it must not do is held here: ask the
   model when there is nothing to ask for or no room to spare, give a word
   its neighbour's sentence, or write over anything of the reader's.
   ========================================================= */

type Row = Record<string, unknown> & {
  id: string;
  user_id: string;
  texts: Record<string, string>;
  examples: Record<string, string>;
};

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  refund: vi.fn(async () => undefined),
  consume: vi.fn(async () => true),
  backgroundAllowed: vi.fn(async () => true),
  user: { id: "reader-1" } as { id: string } | null,
  readFails: false,
  rows: [] as Row[],
}));

vi.mock("@/lib/ai/modelHealth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/modelHealth")>()),
  backgroundAllowed: mocks.backgroundAllowed,
}));

/* A table small enough to read here: it finds, and it writes only where every filter still holds. */
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: mocks.user } }) },
    from: () => ({
      select: () => {
        let owner = "";
        const read = {
          eq: (_: string, value: string) => { owner = value; return read; },
          in: async (_: string, ids: string[]) =>
            mocks.readFails
              ? { data: null, error: new Error("the database is away") }
              : { data: structuredClone(mocks.rows.filter((row) => row.user_id === owner && ids.includes(row.id))), error: null },
        };
        return read;
      },
      update: (patch: Partial<Row>) => {
        const filters: Record<string, string> = {};
        const write = {
          eq: (column: string, value: string) => { filters[column] = value; return write; },
          select: async () => {
            const row = mocks.rows.find(({ id, user_id }) => id === filters.id && user_id === filters.user_id);
            const unchanged = row && JSON.stringify(row.texts) === filters.texts && JSON.stringify(row.examples) === filters.examples;
            if (!unchanged) return { data: [], error: null };
            Object.assign(row, patch);
            return { data: [{ id: row.id }], error: null };
          },
        };
        return write;
      },
    }),
  }),
}));

vi.mock("@/lib/ai/dailyQuota", () => ({
  consumeDailyQuota: mocks.consume,
  refundDailyQuota: mocks.refund,
}));

vi.mock("@google/genai", () => ({
  /* A class, because the route calls `new GoogleGenAI(...)`. */
  GoogleGenAI: class {
    models = { generateContent: mocks.create };
  },
}));

import { POST } from "@/app/api/vocabulary/examples/route";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const row = (n: number, english: string, chinese: string, over: Partial<Row> = {}): Row => ({
  id: id(n),
  user_id: "reader-1",
  word: english,
  word_language: "en",
  translation_language: "zh-TW",
  part_of_speech: "noun",
  texts: { en: english, "zh-TW": chinese },
  examples: {},
  example_sentence: null,
  translated_example: null,
  ...over,
});

const answers = (words: Record<string, Record<string, unknown>>) =>
  mocks.create.mockResolvedValue({ text: JSON.stringify(words) });

const ask = (ids: unknown) =>
  POST(new Request("https://example.test/api/vocabulary/examples", { method: "POST", body: JSON.stringify({ ids }) }));

const prompt = () => JSON.stringify(mocks.create.mock.calls[0]?.[0]);
const nothing = { updated: [], unanswered: [] };

beforeEach(() => {
  process.env.GEMINI_API_KEY = "test-key";
  mocks.create.mockReset();
  mocks.consume.mockReset().mockResolvedValue(true);
  mocks.refund.mockClear();
  mocks.backgroundAllowed.mockReset().mockResolvedValue(true);
  mocks.user = { id: "reader-1" };
  mocks.readFails = false;
  mocks.rows = [row(1, "lamp", "檯燈"), row(2, "kettle", "熱水壺")];
});

describe("a word kept without an example", () => {
  it("is given one in each of its languages, and says so to the device that asked", async () => {
    answers({ w1: { en: "I left the lamp on all night.", "zh-TW": "我讓檯燈亮了一整晚。" } });

    const response = await ask([id(1)]);
    const written = {
      examples: { en: "I left the lamp on all night.", "zh-TW": "我讓檯燈亮了一整晚。" },
      example_sentence: "I left the lamp on all night.",
      translated_example: "我讓檯燈亮了一整晚。",
    };

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      updated: [{ id: id(1), texts: mocks.rows[0].texts, ...written, basedOnTexts: mocks.rows[0].texts, basedOnExamples: {} }],
      unanswered: [],
    });
    expect(mocks.rows[0]).toMatchObject(written);
    expect(mocks.refund).not.toHaveBeenCalled();
  });

  it("is told to the model by the meaning and the part of speech it was kept with", async () => {
    mocks.rows = [row(1, "bank", "河岸")];
    answers({});

    await ask([id(1)]);

    expect(prompt()).toContain("河岸");
    expect(prompt()).toContain("Word w1 (noun)");
  });

  it("is not called an 'other', which names no part of speech", async () => {
    mocks.rows = [row(1, "lamp", "檯燈", { part_of_speech: "other" })];
    answers({});

    await ask([id(1)]);

    expect(prompt()).toContain("Word w1, wanted in");
    expect(prompt()).not.toContain("(other)");
  });

  it("gets its own sentence when the model skips the word before it", async () => {
    answers({ w2: { en: "The kettle is boiling.", "zh-TW": "熱水壺的水滾了。" } });

    const answer = await (await ask([id(1), id(2)])).json();

    expect(mocks.rows[0].examples).toEqual({});
    expect(mocks.rows[1].examples).toEqual({ en: "The kettle is boiling.", "zh-TW": "熱水壺的水滾了。" });
    expect(answer.unanswered).toEqual([id(1)]);
  });

  it("gets nothing under a label nobody asked for", async () => {
    answers({ w9: { en: "The kettle is boiling.", "zh-TW": "熱水壺的水滾了。" } });

    expect(await (await ask([id(1), id(2)])).json()).toEqual({ updated: [], unanswered: [id(1), id(2)] });
  });

  it("is asked for in its own languages only, whatever the words beside it are in", async () => {
    mocks.rows = [
      row(1, "avocat", "酪梨", { word_language: "fr", texts: { fr: "avocat", "zh-TW": "酪梨", it: "avocado" }, examples: { it: "" } }),
      row(2, "carta", "menu", { word_language: "es", translation_language: "en", texts: { es: "carta", en: "menu" } }),
    ];
    answers({});

    await ask([id(1), id(2)]);

    const { properties, required } = mocks.create.mock.calls[0][0].config.responseSchema;
    expect(required).toEqual(["w1", "w2"]);
    // Not in Italian either: its reader took that sentence out.
    expect(properties.w1.required).toEqual(["meaning", "zh-TW", "fr"]);
    expect(properties.w2.required).toEqual(["meaning", "en", "es"]);
  });

  it.each([
    ["half an answer", { en: "I left the lamp on all night." }],
    ["an empty side", { en: "I left the lamp on all night.", "zh-TW": "" }],
    ["a side in the wrong language", { en: "I left the lamp on all night.", "zh-TW": "I left the lamp on." }],
    ["a side that is no text", { en: "I left the lamp on all night.", "zh-TW": 3 }],
    ["a side that is about something else", { en: "I left the lamp on all night.", "zh-TW": "我讓電燈亮了一整晚。" }],
    ["a sentence without its word", { en: "I left the light on all night.", "zh-TW": "我讓檯燈亮了一整晚。" }],
  ])("is left as it was by %s", async (_, examples) => {
    answers({ w1: examples });

    expect(await (await ask([id(1)])).json()).toEqual({ updated: [], unanswered: [id(1)] });
    expect(mocks.rows[0].examples).toEqual({});
    // It gave the reader nothing, so it is not one of their day's.
    expect(mocks.refund).toHaveBeenCalledTimes(1);
  });

  /* The check for the word itself says yes to Japanese, written in kanji or in kana. */
  it("is not given an English sentence in the place of its Japanese one", async () => {
    mocks.rows = [row(1, "ランプ", "檯燈", { word_language: "ja", texts: { ja: "ランプ", "zh-TW": "檯燈" } })];
    answers({ w1: { ja: "I left the lamp on all night.", "zh-TW": "我讓檯燈亮了一整晚。" } });

    expect(await (await ask([id(1)])).json()).toEqual({ updated: [], unanswered: [id(1)] });
  });

  it("is written in Traditional characters whatever the model wrote", async () => {
    answers({ w1: { en: "I left the lamp on.", "zh-TW": "我让台灯亮了一整晚。" } });

    await ask([id(1)]);

    expect(mocks.rows[0].examples["zh-TW"]).toMatch(/^我讓[檯台]燈亮了一整晚。$/);
  });

  it("does not wait for a third language, and takes it when it comes", async () => {
    const three = { en: "lamp", "zh-TW": "檯燈", fr: "lampe" };
    mocks.rows = [row(1, "lamp", "檯燈", { texts: three }), row(2, "lamp", "檯燈", { texts: three })];
    const both = { en: "I left the lamp on.", "zh-TW": "我讓檯燈亮著。" };
    answers({ w1: both, w2: { ...both, fr: "J’ai laissé la lampe allumée." } });

    await ask([id(1), id(2)]);

    expect(mocks.rows[0].examples).toEqual(both);
    expect(mocks.rows[1].examples).toEqual({ ...both, fr: "J’ai laissé la lampe allumée." });
  });

  it("keeps the sentence it has in a third language, which the model is shown and never rewrites", async () => {
    mocks.rows = [row(1, "lamp", "檯燈", { texts: { en: "lamp", "zh-TW": "檯燈", fr: "lampe" }, examples: { fr: "La lampe est cassée." } })];
    answers({ w1: { en: "The lamp is broken.", "zh-TW": "檯燈壞了。", fr: "J’ai cassé la lampe." } });

    await ask([id(1)]);

    expect(prompt()).toContain("La lampe est cassée.");
    expect(mocks.rows[0].examples).toEqual({ en: "The lamp is broken.", "zh-TW": "檯燈壞了。", fr: "La lampe est cassée." });
  });
});

describe("what belongs to the reader", () => {
  it("is not written over when they changed the word while the model was thinking", async () => {
    mocks.create.mockImplementation(async () => {
      mocks.rows[0].examples = { en: "My own sentence." };
      return { text: JSON.stringify({ w1: { en: "I left the lamp on.", "zh-TW": "我讓檯燈亮著。" } }) };
    });

    // Not "unanswered": nothing was wrong with it, so it is not set aside for a week.
    expect(await (await ask([id(1)])).json()).toEqual(nothing);
    expect(mocks.rows[0].examples).toEqual({ en: "My own sentence." });
  });

  it("is nobody else's to ask about", async () => {
    mocks.rows = [row(1, "lamp", "檯燈", { user_id: "reader-2" })];

    expect(await (await ask([id(1)])).json()).toEqual(nothing);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe("the model is not asked", () => {
  it.each([
    ["for a word that has an example", row(1, "lamp", "檯燈", { examples: { en: "The lamp is on.", "zh-TW": "檯燈開著。" } })],
    ["for one whose reader took it out", row(1, "lamp", "檯燈", { examples: { en: "", "zh-TW": "" } })],
    ["for one without its meaning yet", row(1, "lamp", "")],
  ])("%s", async (_, only) => {
    mocks.rows = [only];

    expect(await (await ask([id(1)])).json()).toEqual(nothing);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.consume).not.toHaveBeenCalled();
  });

  it.each([["nothing", undefined], ["what is no list", "w1"], ["what is no id", ["1", 7, null, "'; drop"]]])(
    "for %s",
    async (_, ids) => {
      expect(await (await ask(ids)).json()).toEqual(nothing);
      expect(mocks.create).not.toHaveBeenCalled();
    },
  );

  it("while the models have no room to spare", async () => {
    mocks.backgroundAllowed.mockResolvedValue(false);

    expect(await (await ask([id(1)])).json()).toEqual({ ...nothing, later: true });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.consume).not.toHaveBeenCalled();
  });

  it("once the day's allowance is spent", async () => {
    mocks.consume.mockResolvedValue(false);

    expect(await (await ask([id(1)])).json()).toEqual({ ...nothing, later: true });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.refund).not.toHaveBeenCalled();
  });

  it("for more than ten words at a time, however many are sent", async () => {
    mocks.rows = Array.from({ length: 14 }, (_, n) => row(n + 1, `word${n + 1}`, `字${n + 1}`));
    answers({});

    await ask(mocks.rows.map((each) => each.id));

    expect(prompt()).toContain("Word w10");
    expect(prompt()).not.toContain("Word w11");
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("by someone who is not signed in", async () => {
    mocks.user = null;

    expect((await ask([id(1)])).status).toBe(401);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe("when it does not work out", () => {
  it("a model that fails is a 'not now', and costs the reader nothing", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.create.mockRejectedValue(new Error("overloaded"));

    const response = await ask([id(1)]);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ...nothing, later: true });
    expect(mocks.refund).toHaveBeenCalledTimes(1);
    expect(mocks.rows[0].examples).toEqual({});
    quiet.mockRestore();
  });

  it("so is an answer that cannot be read", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.create.mockResolvedValue({ text: "I am sorry, but" });

    expect(await (await ask([id(1)])).json()).toEqual({ ...nothing, later: true });
    quiet.mockRestore();
  });

  it.each(["null", "[]", '{ "w1": null }', '{ "w1": "The lamp is on." }'])("an answer of another shape writes nothing: %s", async (said) => {
    mocks.create.mockResolvedValue({ text: said });

    const response = await ask([id(1)]);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ updated: [], unanswered: [id(1)] });
    expect(mocks.rows[0].examples).toEqual({});
  });

  it("a library that could not be read is a fault, and says so", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.readFails = true;

    expect((await ask([id(1)])).status).toBe(500);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.refund).not.toHaveBeenCalled();
    quiet.mockRestore();
  });
});
