import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PlaySpokenOptions } from "@/lib/spokenWords";

/* =========================================================
   Word Yumi's listen tour, heard (2026-12-31): it read the same eighty words
   every time, and stopped when the phone locked its screen.
   ========================================================= */

const speaker = vi.hoisted(() => ({ said: [] as PlaySpokenOptions[], stop: vi.fn() }));
vi.mock("@/lib/spokenWords", () => ({ playSpoken: (options: PlaySpokenOptions) => speaker.said.push(options), stopSpoken: speaker.stop }));
vi.mock("@/lib/speech", () => ({ unlockSpeech: vi.fn() }));

import useListenTour from "@/hooks/useListenTour";

const WORDS = ["a", "b", "c", "d", "e"];
const now = () => speaker.said.at(-1)!;
const words = () => now().parts!.map(({ text }) => text);
const saying = () => words()[0];
/** The word is said to its end, and the breath after it goes by. */
const heard = () => act(() => { now().onStart?.(); now().onEnd?.(); vi.advanceTimersByTime(700); });
const listen = () => renderHook(() => useListenTour({ owner: "reader", say: (id) => [{ text: id, lang: "en-US" }, { text: `what ${id} is`, lang: "zh-TW" }] }));

const lock = { asked: 0, held: 0 };
beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  speaker.said.length = 0;
  Object.assign(lock, { asked: 0, held: 0 });
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => {
    lock.asked += 1;
    lock.held += 1;
    return { release: async () => { lock.held -= 1; } };
  } } });
});
afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, "wakeLock");
});

describe("the listen tour", () => {
  it("says each word and what it means, then the next, and goes on another time from where it stopped", () => {
    const { result } = listen();
    act(() => result.current.start(WORDS, WORDS));
    expect(words()).toEqual(["a", "what a is"]);
    heard();
    heard();
    expect(saying()).toBe("c");
    act(() => result.current.stop());
    expect(result.current.tour).toBeNull();
    // "c" was begun, not heard.
    act(() => result.current.start(WORDS, WORDS));
    expect(saying()).toBe("c");
    heard(); heard(); heard();
    expect(result.current.tour).toBeNull();
    act(() => result.current.start(WORDS, WORDS));
    expect(saying()).toBe("a");
  });

  it("keeps the screen awake while it goes, and only then", async () => {
    const { result } = listen();
    const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
    await act(async () => result.current.start(WORDS, WORDS));
    await settle();
    expect(lock.held).toBe(1);
    // The phone takes it back while the app is away.
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    await settle();
    expect(lock).toEqual({ asked: 2, held: 1 });
    await act(async () => result.current.toggle());
    await settle();
    expect(lock.held).toBe(0);
    await act(async () => result.current.toggle());
    await settle();
    expect(lock.held).toBe(1);
    await act(async () => result.current.stop());
    await settle();
    expect(lock.held).toBe(0);
  });

  it("waits when another speaker's key is pressed, and says that word again when it goes on", () => {
    const { result } = listen();
    act(() => result.current.start(WORDS, WORDS));
    heard();
    act(() => { now().onStart?.(); now().onCancel?.(); });
    expect(result.current.tour).toMatchObject({ index: 1, paused: true });
    const said = speaker.said.length;
    act(() => result.current.toggle());
    expect(speaker.said).toHaveLength(said + 1);
    expect(saying()).toBe("b");
  });

  it("does not leaf through them all on a device that says nothing", () => {
    const { result } = listen();
    act(() => result.current.start(WORDS, WORDS));
    const silent = () => act(() => { now().onError?.(); vi.advanceTimersByTime(700); });
    silent();
    silent();
    expect(result.current.tour).toMatchObject({ index: 2, paused: false });
    silent();
    expect(result.current.tour).toMatchObject({ index: 2, paused: true });
    // One that could not be said among others that were is passed over.
    act(() => result.current.toggle());
    heard();
    silent();
    expect(result.current.tour).toMatchObject({ index: 4, paused: false });
  });
});
