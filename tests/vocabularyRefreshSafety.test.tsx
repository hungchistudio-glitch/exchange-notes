import { useLayoutEffect } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VocabularyItem } from "@/lib/types/app";
import type { PendingMutation } from "@/lib/offline/vocabulary";
import { applyLanguageFill } from "@/lib/vocabulary/applyLanguageFill";

const state = vi.hoisted(() => ({
  fetch: vi.fn(), mirror: vi.fn(), flush: vi.fn(),
  pending: [] as PendingMutation[], local: [] as VocabularyItem[],
  auth: null as null | ((event: string, session?: { user: { id: string } }) => void),
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({
  auth: {
    getSession: async () => ({ data: { session: { user: { id: "reader" } } } }),
    onAuthStateChange: (cb: typeof state.auth) => { state.auth = cb; return { data: { subscription: { unsubscribe: vi.fn() } } }; },
  },
  from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { learning_language: "en" } }) }) }) }),
}) }));
vi.mock("@/lib/vocabulary/repository", () => ({ getCurrentUser: async () => ({ user: { id: "reader" } }), fetchVocabulary: state.fetch }));
vi.mock("@/lib/offline/vocabulary", async original => ({
  ...await original<typeof import("@/lib/offline/vocabulary")>(),
  readMirror: async () => state.local, readOutbox: async () => state.pending,
  writeMirror: state.mirror, forgetMirror: vi.fn(),
}));
vi.mock("@/lib/offline/sync", () => ({ flushOutbox: state.flush }));
vi.mock("@/lib/offline/forgetDevice", () => ({ forgetDeviceCopies: vi.fn() }));
vi.mock("@/hooks/useVocabularyLanguageFill", () => ({ useVocabularyLanguageFill: () => ({ filling: false }) }));
import { VocabularyProvider, useVocabulary } from "@/contexts/VocabularyContext";
import { reportNetworkFailure, reportNetworkSuccess, reportSlowNetwork, WEAK_SIGNAL_HOLD_MS } from "@/hooks/useOnline";
let library: ReturnType<typeof useVocabulary>;
function View() {
  const current = useVocabulary();
  useLayoutEffect(() => { library = current; }, [current]);
  return <div>{current.loading ? "loading" : current.items.map(item => item.word).join(",")}</div>;
}
const word = (id: string) => ({ id, word: id, user_id: "reader", texts: { en: id }, examples: {}, created_at: "2026-10-01" }) as VocabularyItem;
beforeEach(() => { vi.clearAllMocks(); state.pending = []; state.local = []; state.fetch.mockResolvedValue([word("apple")]); state.flush.mockImplementation(async () => ({ sent: 0, remaining: state.pending.length })); });

describe("library refresh safety", () => {
  it("overlays offline inserts, edits and deletes on a successful server read", async () => {
    state.fetch.mockResolvedValue([word("apple"), word("pear")]);
    state.pending = [
      { kind: "insert", at: "", item: word("banana") },
      { kind: "delete", at: "", itemId: "pear" },
      { kind: "fields", at: "", itemId: "apple", fields: { word: "edited" } as never },
    ];
    render(<VocabularyProvider><View /></VocabularyProvider>);
    await waitFor(() => expect(library.loading).toBe(false));
    expect(library.items.map(item => item.word).sort()).toEqual(["banana", "edited"]);
  });
  it("does not reload the library for a token refresh or same-account sign-in", async () => {
    render(<VocabularyProvider><View /></VocabularyProvider>);
    await screen.findByText("apple");
    act(() => { state.auth!("TOKEN_REFRESHED", { user: { id: "reader" } }); state.auth!("SIGNED_IN", { user: { id: "reader" } }); });
    expect(state.fetch).toHaveBeenCalledOnce();
    expect(library.loading).toBe(false);
  });
  it("keeps the device's words on screen when the session found at start-up is announced", async () => {
    // A weak signal: the server has not answered yet.
    let finish!: (rows: VocabularyItem[]) => void;
    state.fetch.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    state.local = [word("kept")];
    render(<VocabularyProvider><View /></VocabularyProvider>);
    await screen.findByText("kept");

    // supabase-js announces the stored session as SIGNED_IN while the first
    // load is still asking. It used to empty the list and fetch it all again.
    act(() => { state.auth!("SIGNED_IN", { user: { id: "reader" } }); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });

    expect(screen.getByText("kept")).toBeTruthy();
    expect(state.fetch).toHaveBeenCalledOnce();
    await act(async () => { finish([word("apple")]); });
    expect(library.items.map(item => item.word)).toEqual(["apple"]);
  });
  it("still reloads for a different account signing in", async () => {
    render(<VocabularyProvider><View /></VocabularyProvider>);
    await screen.findByText("apple");
    state.fetch.mockResolvedValue([word("other")]);
    act(() => { state.auth!("SIGNED_IN", { user: { id: "someone-else" } }); });
    await waitFor(() => expect(state.fetch).toHaveBeenCalledTimes(2));
  });
  it("keeps a delete made while a background refresh is in flight", async () => {
    render(<VocabularyProvider><View /></VocabularyProvider>);
    await screen.findByText("apple");
    let finish!: (rows: VocabularyItem[]) => void;
    state.fetch.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    let refreshing!: Promise<void>;
    act(() => { refreshing = library.refresh(); });
    await waitFor(() => expect(state.fetch).toHaveBeenCalledTimes(2));
    act(() => library.removeItem("apple"));
    await act(async () => { finish([word("apple")]); await refreshing; });
    expect(library.items).toEqual([]);
  });
  it("rejects a response that arrives after sign-out", async () => {
    let finish!: (rows: VocabularyItem[]) => void;
    state.fetch.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    render(<VocabularyProvider><View /></VocabularyProvider>);
    await waitFor(() => expect(state.fetch).toHaveBeenCalledOnce());
    act(() => state.auth!("SIGNED_OUT"));
    await act(async () => { finish([word("apple")]); });
    expect(library.items).toEqual([]);
    expect(state.mirror).not.toHaveBeenCalled();
  });
});

it("does not apply an old translation to a word edited while the answer was in flight", () => {
  const edited = { ...word("apple"), texts: { en: "pear" } };
  const patch = { id: "apple", texts: { en: "apple", fr: "pomme" }, examples: {}, basedOnTexts: { en: "apple" } };
  expect(applyLanguageFill(edited, patch)).toBe(edited);
  expect(applyLanguageFill(word("apple"), patch).texts).toEqual({ en: "apple", fr: "pomme" });
});

/* 2026-12-30: words that were kept without an example are given one. */
it("asks for the examples its words were kept without, and shows them as they come", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const lamp = { ...word("lamp"), word_language: "en", translation_language: "zh-TW", texts: { en: "lamp", "zh-TW": "檯燈" } } as VocabularyItem;
  const examples = { en: "The lamp is on.", "zh-TW": "檯燈開著。" };
  const ask = vi.fn(async () => new Response(JSON.stringify({
    updated: [{ id: "lamp", texts: lamp.texts, examples, basedOnTexts: lamp.texts, basedOnExamples: {} }], unanswered: [],
  })));
  vi.stubGlobal("fetch", ask);
  state.fetch.mockResolvedValue([lamp]);
  try {
    render(<VocabularyProvider><View /></VocabularyProvider>);
    await waitFor(() => expect(library.loading).toBe(false));
    await act(async () => { await vi.advanceTimersByTimeAsync(11_000); });

    // (What it asks with is fetched when it is time to ask.)
    await waitFor(() => expect(library.items[0].examples).toEqual(examples));
    expect(ask).toHaveBeenCalledExactlyOnceWith("/api/vocabulary/examples", expect.objectContaining({ body: JSON.stringify({ ids: ["lamp"] }) }));
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

it("puts a filled example on the word in every place one is read from, and never over the reader's", () => {
  const examples = { en: "An apple a day.", "zh-TW": "一天一顆蘋果。" };
  const patch = {
    id: "apple", texts: { en: "apple" }, examples, basedOnTexts: { en: "apple" }, basedOnExamples: {},
    example_sentence: examples.en, translated_example: examples["zh-TW"],
  };
  expect(applyLanguageFill(word("apple"), patch)).toMatchObject({
    examples, example_sentence: examples.en, translated_example: examples["zh-TW"],
  });

  const written = { ...word("apple"), examples: { en: "Mine." }, example_sentence: "Mine." };
  expect(applyLanguageFill(written, patch)).toBe(written);
  const takenOut = { ...word("apple"), examples: { en: "" } };
  expect(applyLanguageFill(takenOut, patch)).toBe(takenOut);
});

/* Only the browser's own "online" used to send what was kept. A phone on a
   weak signal never lost its bars and never says it (Chi, 2026-12-29). */
describe("what is waiting goes out by itself", () => {
  async function open() {
    render(<VocabularyProvider><View /></VocabularyProvider>);
    await screen.findByText("apple");
    state.flush.mockClear();
    state.fetch.mockClear();
  }

  it("once a request gets through after one that did not, and the library is read again", async () => {
    await open();
    act(() => reportNetworkFailure());
    expect(state.flush).not.toHaveBeenCalled();
    state.flush.mockResolvedValueOnce({ sent: 3, remaining: 0 });
    act(() => reportNetworkSuccess());
    expect(state.flush).toHaveBeenCalledOnce();
    await waitFor(() => expect(state.fetch).toHaveBeenCalledOnce());
  });

  it("once a weak signal has been good again for a while", async () => {
    await open();
    vi.useFakeTimers();
    // A minute ago, so the signal is good again for the tests after this one.
    vi.setSystemTime(Date.now() - 60_000);
    act(() => reportSlowNetwork());
    act(() => reportNetworkSuccess());
    expect(state.flush).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(WEAK_SIGNAL_HOLD_MS); });
    expect(state.flush).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it("when the browser says it is online, once, and reads nothing where nothing was sent", async () => {
    await open();
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(state.flush).toHaveBeenCalledOnce();
    expect(state.fetch).not.toHaveBeenCalled();
  });
});
