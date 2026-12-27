import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* A lookup the AI keeps waiting shows the dictionary's answer at about eight
   seconds, and the AI's takes its place (Chi, 2026-12-27). */

vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ pair: ["fr", "zh-TW"] }) }));
vi.mock("@/contexts/LearningLanguageContext", () => ({ useLearningLanguageContext: () => ({ nativeLanguage: "zh-TW" }) }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "traditional-chinese" }));

import useLexiconSearch from "@/hooks/lexicon/useLexiconSearch";

const dictionary = {
  term: "chaise", translation: "椅子", partOfSpeech: "noun", termExample: "", translationExample: "",
  confidence: "medium", category: "objects", termLanguage: "fr", translationLanguage: "zh-TW", kind: "word",
};
const full = { ...dictionary, termExample: "La chaise est en bois.", translationExample: "這張椅子是木頭做的。", confidence: "high" };

type Answer = (value: unknown) => void;
let answer: Answer;
let fail: (error: unknown) => void;
let asked: { url: string; body: Record<string, unknown> }[];
let early: unknown;

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  window.sessionStorage.clear();
  asked = [];
  early = dictionary;
  vi.stubGlobal("fetch", vi.fn((url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    asked.push({ url, body });
    if (url.endsWith("/preview")) {
      return Promise.resolve({ ok: Boolean(body.full), json: async () => early });
    }
    return new Promise((resolve, reject) => {
      answer = (value) => resolve({ ok: true, json: async () => value });
      fail = reject;
    });
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const early7 = () => asked.filter(({ url, body }) => url.endsWith("/preview") && body.full === true).length;

describe("a slow lookup", () => {
  it("shows the dictionary's answer, then the AI's in its place", async () => {
    const { result } = renderHook(() => useLexiconSearch({ items: [] }));
    act(() => result.current.submit("chaise", "type"));
    await pass(6_500);
    expect(result.current.status).toBe("searching");
    await pass(1_000);
    expect(result.current.status).toBe("ready");
    expect(result.current.result).toMatchObject({ early: true, degraded: false });
    expect(result.current.result?.entry).toMatchObject({ term: "chaise", translation: "椅子", termExample: "" });

    await act(async () => { answer(full); await vi.advanceTimersByTimeAsync(0); });
    expect(result.current.result?.early).toBeUndefined();
    expect(result.current.result?.entry?.termExample).toBe("La chaise est en bois.");
    expect(result.current.status).toBe("ready");
  });

  it("asks for nothing extra when the AI is in time", async () => {
    const { result } = renderHook(() => useLexiconSearch({ items: [] }));
    act(() => result.current.submit("chaise", "type"));
    await pass(2_000);
    await act(async () => { answer(full); await vi.advanceTimersByTimeAsync(0); });
    await pass(20_000);
    expect(early7()).toBe(0);
    expect(result.current.result?.early).toBeUndefined();
  });

  it("goes on waiting when the dictionary has no meaning for it", async () => {
    early = { ...dictionary, term: "zorgle", translation: "", translationUnavailable: true, termLanguage: "zh-TW" };
    const { result } = renderHook(() => useLexiconSearch({ items: [] }));
    act(() => result.current.submit("zorgle", "type"));
    await pass(7_200);
    expect(early7()).toBe(1);
    expect(result.current.status).toBe("searching");
  });

  it("keeps the dictionary's answer when the AI never comes", async () => {
    const { result } = renderHook(() => useLexiconSearch({ items: [] }));
    act(() => result.current.submit("chaise", "type"));
    await pass(7_500);
    await act(async () => { fail(new TypeError("network")); await vi.advanceTimersByTimeAsync(0); });
    expect(result.current.status).toBe("ready");
    expect(result.current.result).toMatchObject({ degraded: true, entry: { translation: "椅子", basicTranslation: true } });
    expect(result.current.result?.early).toBeUndefined();
  });

  it("never puts an old answer over a newer question", async () => {
    const { result } = renderHook(() => useLexiconSearch({ items: [] }));
    act(() => result.current.submit("chaise", "type"));
    await pass(7_500);
    act(() => result.current.setQuery("table"));
    expect(result.current.status).toBe("typing");
    await act(async () => { answer(full); await vi.advanceTimersByTimeAsync(0); });
    expect(result.current.status).toBe("typing");
  });
});
