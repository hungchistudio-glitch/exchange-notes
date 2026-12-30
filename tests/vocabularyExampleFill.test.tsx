import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useVocabularyExampleFill } from "@/hooks/useVocabularyExampleFill";
import type { VocabularyItem } from "@/lib/types/app";
import type { LanguageFill } from "@/lib/vocabulary/applyLanguageFill";

/* =========================================================
   When a device asks for the examples that are missing
   (Chi, 2026-12-30: AI 有空時，替沒有例句的字補上例句)

   The models' day is shared by every reader, so what this guards is mostly
   what is not sent: nothing for a library that has everything, a few
   requests at a time, and none again for hours.
   ========================================================= */

const word = (n: number, over: Partial<VocabularyItem> = {}) =>
  ({
    id: `word-${n}`,
    word: `lamp ${n}`,
    word_language: "en",
    translation_language: "zh-TW",
    texts: { en: `lamp ${n}`, "zh-TW": "檯燈" },
    examples: {},
    example_sentence: null,
    translated_example: null,
    ...over,
  }) as VocabularyItem;

const words = (count: number) => Array.from({ length: count }, (_, n) => word(n + 1));
const complete = word(99, { examples: { en: "The lamp is on.", "zh-TW": "檯燈開著。" } });

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

type Answer = { updated: LanguageFill[]; unanswered: string[]; later?: boolean };

const sent: string[][] = [];
let reply: (ids: string[]) => Answer | number | Promise<Answer>;
let visible: DocumentVisibilityState;

const filled = (id: string): LanguageFill => ({
  id,
  texts: { en: "lamp", "zh-TW": "檯燈" },
  examples: { en: "The lamp is on.", "zh-TW": "檯燈開著。" },
});

const pass = (ms: number) => act(async () => {
  await vi.advanceTimersByTimeAsync(ms);
  // What the hook asks with is fetched on demand: here by the time this has come too.
  await import("@/lib/vocabulary/askForExamples");
  await vi.advanceTimersByTimeAsync(0);
});

const show = (state: DocumentVisibilityState) => {
  visible = state;
  document.dispatchEvent(new Event("visibilitychange"));
};

function open(items: VocabularyItem[], ready = true) {
  const onFilled = vi.fn();
  const hook = renderHook((props: { items: VocabularyItem[]; ready: boolean }) => useVocabularyExampleFill({ ...props, onFilled }), {
    initialProps: { items, ready },
  });
  return { ...hook, onFilled };
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-30T09:00:00Z") });
  window.localStorage.clear();
  sent.length = 0;
  visible = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visible);
  reply = (ids) => ({ updated: ids.map(filled), unanswered: [] });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    expect(url).toBe("/api/vocabulary/examples");
    const { ids } = JSON.parse(String(init.body)) as { ids: string[] };
    sent.push(ids);
    const answer = await reply(ids);
    return typeof answer === "number"
      ? new Response("{}", { status: answer })
      : new Response(JSON.stringify(answer), { status: 200 });
  });
});

afterEach(() => {
  document.documentElement.removeAttribute("data-ai-off");
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a library with nothing missing", () => {
  it("asks for nothing, however long it is open", async () => {
    open([complete, word(98, { examples: { en: "", "zh-TW": "" } })]);
    await pass(DAY);
    show("visible");
    await pass(DAY);

    expect(sent).toEqual([]);
  });
});

describe("a library with words that have no example", () => {
  it("lets the page arrive first, then asks only for those, and hands over what came", async () => {
    const { onFilled } = open([complete, word(1), word(2)]);

    await pass(9_000);
    expect(sent).toEqual([]);

    await pass(1_000);
    expect(sent).toEqual([["word-1", "word-2"]]);
    expect(onFilled).toHaveBeenCalledWith([filled("word-1"), filled("word-2")]);
  });

  it("asks ten at a time, the newest first, and three times at most", async () => {
    open(words(47));
    await pass(HOUR);

    expect(sent.map((ids) => ids.length)).toEqual([10, 10, 10]);
    expect(sent.flat()).toEqual(words(30).map(({ id }) => id));
  });

  it("asks once for the lot, whatever is added to the library meanwhile", async () => {
    const { rerender } = open([word(1)]);
    await pass(10_000);
    for (let n = 2; n < 6; n += 1) rerender({ items: words(n), ready: true });
    await pass(HOUR);

    expect(sent).toEqual([["word-1"]]);
  });

  it("waits for the library, and for the languages that are being filled in", async () => {
    const { rerender } = open([word(1)], false);
    await pass(HOUR);
    expect(sent).toEqual([]);

    rerender({ items: [word(1)], ready: true });
    await pass(5_000);
    rerender({ items: [word(1)], ready: false });
    await pass(HOUR);
    expect(sent).toEqual([]);

    rerender({ items: [word(1)], ready: true });
    await pass(10_000);
    expect(sent).toHaveLength(1);
  });
});

describe("one 'not now' is enough", () => {
  it.each([
    ["the models have no room to spare", { updated: [], unanswered: [], later: true }],
    ["the server fails", 500],
  ])("when %s", async (_, answer) => {
    reply = () => answer as Answer | number;
    open(words(30));
    await pass(2 * HOUR);

    expect(sent).toHaveLength(1);
  });

  it("when there is no signal", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    const { onFilled } = open(words(30));
    await pass(2 * HOUR);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(onFilled).not.toHaveBeenCalled();
  });

  it("when what it asks with cannot be fetched either, and it asks another time", async () => {
    const gone = vi.fn(() => { throw new Error("Failed to load chunk"); });
    vi.doMock("@/lib/vocabulary/askForExamples", () => ({ get askForExamples() { return gone(); } }));
    try {
      open([word(1)]);
      await pass(2 * HOUR);
      expect(gone).toHaveBeenCalledTimes(1);
    } finally {
      vi.doUnmock("@/lib/vocabulary/askForExamples");
    }

    show("hidden");
    await pass(2 * HOUR);
    show("visible");
    await pass(10_000);
    expect(sent).toEqual([["word-1"]]);
  });
});

describe("an app that is left open", () => {
  it("asks again on coming back to it, after three hours and not before", async () => {
    reply = () => ({ updated: [], unanswered: [], later: true });
    open([word(1)]);
    await pass(10_000);
    expect(sent).toHaveLength(1);

    show("hidden");
    await pass(2 * HOUR);
    show("visible");
    await pass(HOUR / 2);
    expect(sent).toHaveLength(1);

    show("hidden");
    await pass(HOUR);
    show("visible");
    await pass(10_000);
    expect(sent).toHaveLength(2);
  });

  it("asks for nothing while nobody is looking at it", async () => {
    visible = "hidden";
    open([word(1)]);
    await pass(DAY);
    expect(sent).toEqual([]);

    show("visible");
    await pass(5_000);
    show("hidden");
    await pass(DAY);
    expect(sent).toEqual([]);
  });

  it("stops asking once it is closed, and still shows what was already written", async () => {
    let answer: (value: Answer) => void = () => undefined;
    reply = () => new Promise((resolve) => { answer = resolve; });
    const { onFilled, unmount } = open(words(30));
    await pass(10_000);

    unmount();
    answer({ updated: [filled("word-1")], unanswered: ["word-2"] });
    await pass(HOUR);

    expect(sent).toHaveLength(1);
    expect(onFilled).toHaveBeenCalledWith([filled("word-1")]);
    // The device may be somebody else's by now.
    expect(window.localStorage.getItem("exchange-notes:examples-asked")).toBeNull();
  });
});

describe("a word the model had no sentence for", () => {
  it("lets the others go before it for a week", async () => {
    reply = (ids) => ({ updated: [], unanswered: ids });
    const first = open([word(1), word(2)]);
    await pass(10_000);
    first.unmount();

    const second = open([word(1), word(2), word(3)]);
    await pass(10_000);
    second.unmount();
    expect(sent).toEqual([["word-1", "word-2"], ["word-3"]]);

    await pass(8 * DAY);
    open([word(1), word(2), word(3)]);
    await pass(10_000);
    expect(sent[2]).toEqual(["word-1", "word-2", "word-3"]);
  });

  it("is only asked about again where the device cannot keep a note of it", async () => {
    window.localStorage.setItem("exchange-notes:examples-asked", "not json");
    open([word(1)]);
    await pass(10_000);

    expect(sent).toEqual([["word-1"]]);
  });
});

describe("where the AI may not be offered", () => {
  it("nothing is asked", async () => {
    document.documentElement.setAttribute("data-ai-off", "region");
    open(words(3));
    await pass(DAY);

    expect(sent).toEqual([]);
  });
});
