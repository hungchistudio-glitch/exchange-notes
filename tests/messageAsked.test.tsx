import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import DecodeSlot from "@/components/messages/DecodeSlot";
import ReplyCoachPanel from "@/components/messages/ReplyCoachPanel";
import useMessageReadings from "@/hooks/messages/useMessageReadings";
import type { LanguageCode, ProfileLanguagePair } from "@/lib/languages";
import { agreeToAsk, agreedToAsk, forgetAskFirstForTests } from "@/lib/messages/askFirst";
import { askOffer, requestMessageAnalysis, type MessageAnalysis } from "@/lib/messages/decode";
import { readMigration } from "./readMigration";

/*
 * Yumi reads a friend's message when its reader asks what it means, and not
 * before (Chi, 2026-12-29: 聊天的 AI 分析改成按了才做，第一次按會說明內容送去哪).
 */

const analysis = (messageId: number, over: Partial<MessageAnalysis> = {}): MessageAnalysis => ({
  messageId,
  status: "ready",
  meaning: "晚點見！",
  tone: null,
  toneConfidence: null,
  phrases: [],
  ...over,
});

const ask = vi.fn();
function respond(status: number, body: unknown) {
  ask.mockResolvedValue({ ok: status < 300, status, json: async () => body });
}

/** What the reader's own table holds. */
let stored: Array<Record<string, unknown>> = [];
const supabase = {
  from: (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      order: () => query,
      in: () => query,
      then: (resolve: (value: unknown) => unknown) =>
        resolve({ data: table === "message_language_analysis" ? stored : [], error: null }),
    };
    return query;
  },
} as never;

const EN_ZH = ["en", "zh-TW"] as const;
const theirs = (id: number) => ({ id, sender_id: "friend" });
const messages = [theirs(1), theirs(2), theirs(3)];

function room(pair: ProfileLanguagePair = EN_ZH) {
  return renderHook(
    (props: { pair: ProfileLanguagePair }) =>
      useMessageReadings({ supabase, userId: "reader", ready: true, messages, pair: props.pair }),
    { initialProps: { pair } },
  );
}

beforeEach(() => {
  stored = [];
  ask.mockReset();
  window.localStorage.clear();
  forgetAskFirstForTests();
  vi.stubGlobal("fetch", ask);
});
afterEach(() => vi.unstubAllGlobals());

describe("a conversation opened", () => {
  it("sends nothing anywhere until a message is asked about", async () => {
    const view = room();
    await act(async () => {});

    expect(ask).not.toHaveBeenCalled();
    expect(view.result.current.stageOf(3)).toBeNull();
  });

  it("still has what was read before", async () => {
    stored = [{ message_id: 2, status: "ready", meaning: "之前讀過的", tone: null, tone_confidence: null }];
    const view = room();
    await waitFor(() => expect(view.result.current.readings.get(2)?.meaning).toBe("之前讀過的"));

    act(() => view.result.current.open(2));
    expect(view.result.current.stageOf(2)).toMatchObject({ kind: "ready" });
    expect(ask).not.toHaveBeenCalled();
  });
});

describe("the first press", () => {
  it("says where the words go, and sends them only after a yes", async () => {
    respond(200, { analysis: analysis(3) });
    const view = room();
    await act(async () => {});

    act(() => view.result.current.open(3));
    expect(view.result.current.stageOf(3)).toEqual({ kind: "explain" });
    expect(ask).not.toHaveBeenCalled();

    await act(async () => view.result.current.agree());
    expect(ask).toHaveBeenCalledTimes(1);
    expect(JSON.parse(ask.mock.calls[0][1].body)).toEqual({ messageId: 3 });
    expect(view.result.current.stageOf(3)).toMatchObject({ kind: "ready", analysis: { meaning: "晚點見！" } });
  });

  it("is said again after a not-now, and never again after a yes", async () => {
    respond(200, { analysis: analysis(1) });
    const view = room();
    await act(async () => {});

    act(() => view.result.current.open(1));
    act(() => view.result.current.close());
    act(() => view.result.current.open(1));
    expect(view.result.current.stageOf(1)).toEqual({ kind: "explain" });

    await act(async () => view.result.current.agree());
    respond(200, { analysis: analysis(2) });
    await act(async () => view.result.current.open(2));
    expect(view.result.current.stageOf(2)).toMatchObject({ kind: "ready" });
  });

  it("is remembered for that account only, and without storage until the app is closed", () => {
    agreeToAsk("reader");
    expect(agreedToAsk("reader")).toBe(true);
    expect(agreedToAsk("someone-else")).toBe(false);

    forgetAskFirstForTests();
    expect(agreedToAsk("reader")).toBe(true);

    window.localStorage.clear();
    const broken = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("private"); });
    agreeToAsk("reader");
    expect(agreedToAsk("reader")).toBe(true);
    broken.mockRestore();
  });

  it("explains in the Reply Coach too, when that is what is pressed first", async () => {
    respond(200, { suggestions: [{ direction: "casual", text: "See you!", gloss: "再見！" }] });
    render(<ReplyCoachPanel userId="reader" conversationId="c" messageId={3} onInsert={() => {}} onClose={() => {}} />);
    await act(async () => {});
    expect(screen.getByText("Before Yumi reads this")).toBeInTheDocument();
    expect(ask).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "OK, read it" }));
    expect(await screen.findByText("See you!")).toBeInTheDocument();
    expect(agreedToAsk("reader")).toBe(true);
  });

  /* It opens under the last key of a card at the foot of the screen, and its
     replies stood behind the field one writes in (2026-12-29). */
  it("brings each thing the Reply Coach says into view", async () => {
    const seen: string[] = [];
    Element.prototype.scrollIntoView = function (this: Element) { seen.push(this.textContent ?? ""); };
    try {
      respond(200, { suggestions: [{ direction: "casual", text: "See you!", gloss: "再見！" }] });
      render(<ReplyCoachPanel userId="reader" conversationId="c" messageId={3} onInsert={() => {}} onClose={() => {}} />);
      fireEvent.click(screen.getByRole("button", { name: "OK, read it" }));
      await screen.findByText("See you!");
      // Brought there a moment after it is drawn.
      await waitFor(() => expect(seen.at(-1)).toContain("See you!"));
      expect(seen[0]).toContain("Before Yumi reads this");
    } finally {
      Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    }
  });
});

describe("an answer", () => {
  beforeEach(() => agreeToAsk("reader"));

  it("is asked for once however often the key is pressed", async () => {
    let answer: (value: unknown) => void = () => {};
    ask.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    const view = room();
    await act(async () => {});

    act(() => view.result.current.toggle(3));
    expect(view.result.current.stageOf(3)).toEqual({ kind: "reading" });
    act(() => view.result.current.toggle(3));
    expect(view.result.current.stageOf(3)).toBeNull();
    act(() => view.result.current.toggle(3));
    expect(ask).toHaveBeenCalledTimes(1);

    await act(async () => answer({ ok: true, status: 200, json: async () => ({ analysis: analysis(3) }) }));
    expect(view.result.current.stageOf(3)).toMatchObject({ kind: "ready" });
  });

  it("that could not be had says so, and until when if the allowance is spent", async () => {
    respond(500, { error: "no" });
    const view = room();
    await act(async () => view.result.current.open(3));
    expect(view.result.current.stageOf(3)).toEqual({ kind: "failed", until: null });

    const until = Date.now() + 3_600_000;
    respond(503, { error: "resting", until });
    await act(async () => view.result.current.open(3));
    expect(view.result.current.stageOf(3)).toEqual({ kind: "failed", until });
  });

  it("does not open over the message pressed after it, nor for another language", async () => {
    const answers: Array<(value: unknown) => void> = [];
    ask.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
    const view = room();
    await act(async () => {});

    act(() => view.result.current.open(1));
    act(() => view.result.current.open(2));
    await act(async () => answers[0]({ ok: false, status: 500, json: async () => ({}) }));
    expect(view.result.current.stageOf(1)).toBeNull();
    expect(view.result.current.stageOf(2)).toEqual({ kind: "reading" });

    view.rerender({ pair: ["fr", "zh-TW"] });
    await act(async () => answers[1]({ ok: true, status: 200, json: async () => ({ analysis: analysis(2) }) }));
    expect(view.result.current.stageOf(2)).toBeNull();
    expect(view.result.current.readings.size).toBe(0);
  });

  it("with nothing in it is no answer", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    respond(200, { analysis: analysis(1, { status: "skipped", meaning: null }) });
    await expect(requestMessageAnalysis(1)).resolves.toEqual({ kind: "failed", until: null });
    ask.mockRejectedValue(new TypeError("offline"));
    await expect(requestMessageAnalysis(1)).resolves.toEqual({ kind: "failed", until: null });
  });
});

describe("which messages offer it", () => {
  const offer = (body: string, learning: LanguageCode, own: LanguageCode) => askOffer(body, [learning, own]);

  it("not the ones in the reader's own language, where the writing tells", () => {
    expect(offer("我覺得不錯，明天見", "en", "zh-TW")).toBe("none");
    expect(offer("我覺得 no way 欸", "en", "zh-TW")).toBe("words");
    expect(offer("sounds great, see you there", "ja", "en")).toBe("none");
    expect(offer("明日ね！", "ja", "zh-TW")).toBe("words");
    expect(offer("今天天氣很好我們去公園", "ja", "zh-TW")).toBe("none");
    expect(offer("乾杯", "ja", "zh-TW")).toBe("words");
    expect(offer("今日はとても楽しかった", "zh-TW", "ja")).toBe("none");
    expect(offer("今天天氣很好我們去公園", "zh-TW", "ja")).toBe("words");
    expect(offer("진짜 재밌었어", "ko", "en")).toBe("words");
  });

  it("by the key alone where only the spelling could tell", () => {
    expect(offer("I think that we should go there with your friends", "fr", "en")).toBe("key");
    expect(offer("On se voit demain, avec les autres ?", "fr", "en")).toBe("words");
  });

  it("short ones too, but not cards, pictures of faces or a lone letter", () => {
    expect(offer("lmk", "en", "zh-TW")).toBe("words");
    expect(offer("😂😂", "en", "zh-TW")).toBe("none");
    expect(offer("⟧word⟧{}", "en", "zh-TW")).toBe("none");
    expect(offer("5!", "en", "zh-TW")).toBe("none");
  });
});

describe("what stands under the message", () => {
  const props = {
    offered: true,
    conversationId: "c",
    userId: "reader",
    speechLanguage: "en-US" as const,
    isSaved: () => false,
    savingPhraseId: null,
    onOpen: () => {},
    onAgree: () => {},
    onClose: () => {},
    onSavePhrase: () => {},
    onInsertReply: () => {},
  };

  it("asks in words only under the newest", () => {
    const { rerender, container } = render(<DecodeSlot {...props} stage={null} />);
    expect(screen.getByRole("button", { name: "What did this mean?" })).toBeInTheDocument();
    rerender(<DecodeSlot {...props} stage={null} offered={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("answers with the whole message first, then the phrases, marking one already kept", async () => {
    const phrase = { id: "p", phrase: "see you around", phraseType: "expression" as const, meaning: "改天見", expanded: null };
    render(
      <DecodeSlot
        {...props}
        isSaved={(it) => it.phrase === "see you around"}
        stage={{ kind: "ready", analysis: analysis(3, { phrases: [phrase] }) }}
      />,
    );
    const card = await screen.findByRole("article");
    expect(card.querySelector("[data-decode-meaning]")).toHaveTextContent("What it says" + "晚點見！");
    expect(within(card).getByRole("button", { name: "Saved" })).toBeDisabled();
  });

  it("does not ask why these words when there are none", async () => {
    render(<DecodeSlot {...props} stage={{ kind: "ready", analysis: analysis(3) }} />);
    await screen.findByText("晚點見！");
    expect(screen.queryByRole("button", { name: "Why this?" })).toBeNull();
  });

  it("offers to try again, unless the allowance is spent", async () => {
    const { rerender } = render(<DecodeSlot {...props} stage={{ kind: "failed", until: null }} />);
    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    rerender(<DecodeSlot {...props} stage={{ kind: "failed", until: new Date(2026, 11, 30, 15, 0).getTime() }} />);
    expect(await screen.findByText(/She can read again from Wed 3:00/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });
});

it("keeps the meaning in a column that is new and may be empty", () => {
  const sql = readMigration("message_meaning");
  expect(sql).toMatch(/add column if not exists meaning text\s+check \(meaning is null or/);
});
