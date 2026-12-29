import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   Whoever was met on the landing page is in the reader's first egg: said
   once, by whichever gets there first (Chi, 2026-12-25; the tour's word
   cards since 2026-12-28), and never of an egg that is full or opened.
   ========================================================= */

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));

const { default: LandingPetNote } = await import("@/components/stay/LandingPetNote");
const { tellFamily } = await import("@/lib/shop/family");
const { cameHome, saidWhoCameHome } = await import("@/lib/landing/metPet");
const { resetSpeakingForTests } = await import("@/lib/home/speaking");
const { setLaunching } = await import("@/lib/launchState");

const account = (words: number | null, needed = 3) =>
  ({ companions: {}, friends: [], egg: words === null ? null : { id: "egg-1", words, needed }, formsSeen: {} }) as never;
const over = vi.fn();
const show = () => render(<LandingPetNote id="hatch-parrot" left={3} onOver={over} />);
const note = () => document.querySelector("[data-yumi-note='landing-pet']");

beforeEach(() => {
  window.localStorage.clear();
  resetSpeakingForTests();
  setLaunching(false);
  over.mockReset();
  cameHome(null);
  cameHome("hatch-parrot");
});
afterEach(() => vi.useRealTimers());

describe("the note about whoever came home", () => {
  it("says who is waiting, and how many words the egg wants now", async () => {
    act(() => tellFamily(account(1)));
    show();
    await waitFor(() => expect(note()).not.toBeNull(), { timeout: 4_000 });
    expect(note()).toHaveTextContent(/parrot/i);
    expect(note()).toHaveTextContent(/\b2\b/);
    expect(over).not.toHaveBeenCalled();
  });

  it("has nothing to add once the word cards have said it", async () => {
    act(() => tellFamily(account(0)));
    saidWhoCameHome();
    show();
    await waitFor(() => expect(over).toHaveBeenCalledTimes(1), { timeout: 4_000 });
    expect(note()).toBeNull();
  });

  it.each([["full", 3, 3], ["a later one", 0, 9]] as const)("is not said of an egg that is %s", async (_, words, needed) => {
    act(() => tellFamily(account(words, needed)));
    vi.useFakeTimers();
    show();
    await act(async () => { await vi.advanceTimersByTimeAsync(4_000); });
    expect(note()).toBeNull();
    expect(screen.queryByText(/parrot/i)).toBeNull();
  });

  it("goes when the egg opens under it", async () => {
    act(() => tellFamily(account(2)));
    show();
    await waitFor(() => expect(note()).not.toBeNull(), { timeout: 4_000 });
    act(() => tellFamily(account(null)));
    await waitFor(() => expect(over).toHaveBeenCalled());
    expect(note()).toBeNull();
  });
});
