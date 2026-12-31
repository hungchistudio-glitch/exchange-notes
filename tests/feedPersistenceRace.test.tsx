import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import type { Cookie, PetState } from "@/lib/pet/types";
const saved = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/pet/repository", async original => ({ ...await original<typeof import("@/lib/pet/repository")>(), saveFedProgress: saved }));
import useFeedPersistence from "@/hooks/pet/useFeedPersistence";

it("keeps the second cookie eaten when the first acknowledgement arrives late", async () => {
  const pending: Array<(value: PetState) => void> = [];
  saved.mockImplementation(() => new Promise(resolve => pending.push(resolve)));
  const initial = { user_id: "reader", fed_word_ids: [], total_cookies_fed: 0, last_fed_at: null, last_opened_at: null, created_at: "", updated_at: "" };
  const { result } = renderHook(() => {
    const [state, setState] = useState<PetState | null>(initial);
    return { state, feed: useFeedPersistence(state, setState) };
  });
  await act(async () => result.current.feed({ id: "first" } as Cookie));
  const first = result.current.state!;
  act(() => result.current.feed({ id: "second" } as Cookie));
  await act(async () => pending[0](first));
  expect(result.current.state!.fed_word_ids).toEqual(["first", "second"]);
  expect(saved.mock.calls[1][1].fed_word_ids).toEqual(["first", "second"]);
  await act(async () => pending[1](result.current.state!));
});

/* The capsules are the words that are due, and no longer wait for her row
   (2026-12-30): one can be in her mouth before it has been read. */
it("counts what she was fed before her row was read", async () => {
  saved.mockReset().mockImplementation(async (_, state: PetState) => state);
  const row = { user_id: "reader", fed_word_ids: ["old"], total_cookies_fed: 4, last_fed_at: null, last_opened_at: null, created_at: "", updated_at: "" };
  const { result } = renderHook(() => {
    const [state, setState] = useState<PetState | null>(null);
    return { state, setState, feed: useFeedPersistence(state, setState) };
  });
  act(() => result.current.feed({ id: "early" } as Cookie));
  expect(saved).not.toHaveBeenCalled();
  await act(async () => result.current.setState(row));
  expect(result.current.state!.fed_word_ids).toEqual(["old", "early"]);
  expect(result.current.state!.total_cookies_fed).toBe(5);
  expect(saved).toHaveBeenCalledTimes(1);
});

it("counts one release told twice once, and the same word again when it comes back", async () => {
  vi.useFakeTimers();
  try {
    saved.mockReset().mockImplementation(async (_, state: PetState) => state);
    const row = { user_id: "reader", fed_word_ids: [], total_cookies_fed: 0, last_fed_at: null, last_opened_at: null, created_at: "", updated_at: "" };
    const { result } = renderHook(() => {
      const [state, setState] = useState<PetState | null>(row);
      return { state, feed: useFeedPersistence(state, setState) };
    });
    await act(async () => { result.current.feed({ id: "word" } as Cookie); result.current.feed({ id: "word" } as Cookie); });
    expect(result.current.state!.total_cookies_fed).toBe(1);
    vi.advanceTimersByTime(10 * 60_000);
    await act(async () => result.current.feed({ id: "word" } as Cookie));
    expect(result.current.state!.total_cookies_fed).toBe(2);
    expect(result.current.state!.fed_word_ids).toEqual(["word"]);
  } finally { vi.useRealTimers(); }
});
