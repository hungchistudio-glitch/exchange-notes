import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { doneSpeaking, resetSpeakingForTests, startSpeaking } from "@/lib/home/speaking";
import { eggMomentOf, resetEggMomentForTests, takePointing } from "@/lib/shop/eggMoment";
import { familyForPreview } from "@/lib/shop/family";

/* 達到可以打開時的提示 (Chi, 2026-12-20: 最後一個字飛進蛋裡 · 最後 3 個字才倒數).
   The word that fills the egg flies into it and the note says so once it has
   knocked; the two before it are counted down. The full egg's note keeps the
   turn-taking of the note it replaced: never during the tour or a page's tip,
   after a note already up, and its key leads home. */

const page = vi.hoisted(() => ({ path: "/vocabulary", push: vi.fn(), coach: 99, tip: null as string | null }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path, useRouter: () => ({ push: page.push }) }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/lib/home/tutorialCoach", async original => ({
  ...(await original<typeof import("@/lib/home/tutorialCoach")>()),
  COACH_FINISHED: 99,
  getCoachStep: () => page.coach,
  getShownTip: () => page.tip,
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/sound/interfaceSounds", () => ({ interfaceSounds: { knock: vi.fn(), egg: vi.fn() } }));

const egg = (words: number, needed = 9) => ({ id: "egg-1", words, needed });
const note = () => document.querySelector<HTMLElement>("[data-family-note=egg]");
/** In steps, so React renders between timers (a note's leaving starts a timer of its own). */
async function pass(ms: number) {
  for (let done = 0; done < ms; done += 100) await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(100, ms - done)); });
}
/** The light leaves at 480 ms, lands 680 ms later; a full egg says so 1,040 ms after that. */
const SAID = 480 + 680 + 1_040;

async function mount() {
  vi.useFakeTimers({ now: 0 });
  const { default: EggMoment } = await import("@/components/family/EggMoment");
  return render(<EggMoment />);
}
/** A word kept: the shop's database answers with the egg further on. */
const keep = (words: number, needed = 9) => act(() => { familyForPreview({ companions: {}, egg: egg(words, needed) }); });

beforeEach(() => {
  window.localStorage.clear();
  resetSpeakingForTests();
  resetEggMomentForTests();
  Object.assign(page, { path: "/vocabulary", coach: 99, tip: null });
  page.push.mockReset();
  familyForPreview({ companions: {}, egg: egg(5) });
});
afterEach(() => { vi.useRealTimers(); });

describe("what is a moment", () => {
  it("counts down the last two words and says the one that fills it", () => {
    expect(eggMomentOf(egg(6), egg(7))).toMatchObject({ kind: "near", from: 6 });
    expect(eggMomentOf(egg(7), egg(8))).toMatchObject({ kind: "near", from: 7 });
    expect(eggMomentOf(egg(8), egg(9))).toMatchObject({ kind: "ready", from: 8 });
    expect(eggMomentOf(egg(5), egg(6))).toBeNull();
  });

  it("is only something seen happening here", () => {
    // The app opened on a full egg, or filled elsewhere and first heard of now.
    expect(eggMomentOf(null, egg(9))).toBeNull();
    expect(eggMomentOf(egg(9), egg(9))).toBeNull();
    // Another egg, fewer words, or one already full.
    expect(eggMomentOf({ ...egg(8), id: "egg-0" }, egg(9))).toBeNull();
    expect(eggMomentOf(egg(8), egg(7))).toBeNull();
    expect(eggMomentOf({ ...egg(9), needed: 9 }, { ...egg(10), needed: 9 })).toBeNull();
  });
});

describe("the word that fills it", () => {
  it("names the word in flight, then says it can be opened once it has knocked", async () => {
    familyForPreview({ companions: {}, egg: egg(8) });
    await mount();
    keep(9);
    await pass(300);
    expect(note()?.dataset.moment).toBe("ready");
    expect(note()?.textContent).toMatch(/last word/i);
    expect(screen.queryByRole("button", { name: /open/i })).toBeNull();
    await pass(SAID);
    expect(note()?.dataset.said).toBe("true");
    expect(screen.getByRole("status").textContent).toMatch(/ready to open/i);
  });

  it("waits for the tour to be over", async () => {
    familyForPreview({ companions: {}, egg: egg(8) });
    page.coach = 1;
    await mount();
    keep(9);
    await pass(5_000);
    expect(note()).toBeNull();
    page.coach = 99;
    await pass(500);
    expect(note()).not.toBeNull();
  });

  it("waits for a page's tip to be put away", async () => {
    familyForPreview({ companions: {}, egg: egg(8) });
    page.tip = "meet";
    await mount();
    keep(9);
    await pass(5_000);
    expect(note()).toBeNull();
    page.tip = null;
    await pass(500);
    expect(note()).not.toBeNull();
  });

  it("comes after a note already being said", async () => {
    familyForPreview({ companions: {}, egg: egg(8) });
    startSpeaking("family-note");
    await mount();
    keep(9);
    await pass(4_000);
    expect(note()).toBeNull();
    act(() => doneSpeaking("family-note"));
    await pass(500);
    expect(note()).not.toBeNull();
  });

  it("leads home from elsewhere, where the egg is pointed at on arrival", async () => {
    familyForPreview({ companions: {}, egg: egg(8) });
    await mount();
    keep(9);
    await pass(300 + SAID);
    fireEvent.click(screen.getByRole("button", { name: /open at home/i }));
    expect(page.push).toHaveBeenCalledExactlyOnceWith("/home");
    expect(takePointing()).toBe(true);
    expect(takePointing()).toBe(false);
  });

  it("points at the egg beside her on the home itself", async () => {
    page.path = "/home";
    familyForPreview({ companions: {}, egg: egg(8) });
    await mount();
    keep(9);
    await pass(300 + SAID);
    expect(screen.getByRole("status").textContent).toMatch(/beside Yumi/i);
    fireEvent.click(screen.getByRole("button", { name: /^open it$/i }));
    expect(page.push).not.toHaveBeenCalled();
    expect(takePointing()).toBe(true);
  });

  it("is said once: it goes by itself and does not come back", async () => {
    familyForPreview({ companions: {}, egg: egg(8) });
    await mount();
    keep(9);
    await pass(300 + SAID + 9_000 + 400);
    expect(note()).toBeNull();
    keep(9);
    await pass(2_000);
    expect(note()).toBeNull();
  });

  it("goes when the egg is opened meanwhile", async () => {
    familyForPreview({ companions: {}, egg: egg(8) });
    await mount();
    keep(9);
    await pass(300 + SAID);
    act(() => { familyForPreview({ companions: {}, egg: null }); });
    await pass(400);
    expect(note()).toBeNull();
  });
});

describe("the countdown", () => {
  it("says how many words are left at once, and goes in about three seconds", async () => {
    familyForPreview({ companions: {}, egg: egg(6) });
    await mount();
    keep(7);
    await pass(300);
    expect(note()?.dataset.moment).toBe("near");
    expect(note()?.textContent).toMatch(/2 words to go/i);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    await pass(3_400);
    expect(note()).toBeNull();
  });

  it("is let go if it cannot be shown soon after the word", async () => {
    familyForPreview({ companions: {}, egg: egg(7) });
    page.coach = 1;
    await mount();
    keep(8);
    await pass(7_000);
    page.coach = 99;
    await pass(2_000);
    expect(note()).toBeNull();
  });

  it("may come over a sheet, which the full egg's note may not", async () => {
    familyForPreview({ companions: {}, egg: egg(7) });
    const sheet = document.createElement("div");
    sheet.setAttribute("aria-modal", "true");
    document.body.append(sheet);
    try {
      await mount();
      keep(8);
      await pass(300);
      expect(note()?.dataset.moment).toBe("near");
      expect(note()?.hasAttribute("data-over-sheets")).toBe(true);
      await pass(4_000);
      keep(9);
      await pass(4_000);
      expect(note()).toBeNull();
    } finally {
      sheet.remove();
    }
  });
});
