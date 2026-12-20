import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetSpeakingForTests } from "@/lib/home/speaking";
import { familyForPreview } from "@/lib/shop/family";
import { wearForPreview } from "@/lib/shop/wornOutfit";

/* The capsule in Japanese and Chinese (2026-12-19 check): its lines break
   between phrases, never 「タップする／と」 or a last line of 「ます。」 alone,
   and nothing puts a half-width space after a full-width 「！」. */

const page = vi.hoisted(() => ({ language: "japanese" }));
vi.mock("next/navigation", () => ({ usePathname: () => "/vocabulary", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => page.language }));
vi.mock("@/hooks/useReducedMotion", () => ({ default: () => false }));
vi.mock("@/lib/home/tutorialCoach", async original => ({ ...(await original<typeof import("@/lib/home/tutorialCoach")>()), COACH_FINISHED: 99, getCoachStep: () => 99 }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

beforeEach(() => {
  window.localStorage.clear();
  resetSpeakingForTests();
  wearForPreview({ neck: "pal-fox" });
  familyForPreview({ companions: { "pal-fox": { since: Date.now(), words: 40 } }, seen: { "pal-fox": { stage: 1, day: 1 } } });
});
afterEach(() => { vi.useRealTimers(); });

async function capsule() {
  vi.useFakeTimers();
  const { default: EvolutionCapsule } = await import("@/components/family/EvolutionCapsule");
  render(<EvolutionCapsule />);
  await act(async () => { await vi.advanceTimersByTimeAsync(1_300); });
}

describe("the capsule in Japanese and Chinese", () => {
  it.each(["japanese", "traditional-chinese"])("breaks its lines between phrases (%s)", async language => {
    page.language = language;
    await capsule();
    const words = document.querySelector("[data-evolution-capsule=big] [role=status]")!;
    const phrased = words.querySelectorAll(".phrased");
    expect(phrased.length).toBeGreaterThanOrEqual(2);
    for (const run of phrased) expect(run.querySelector("wbr")).not.toBeNull();
  });

  it("splits 「タップすると、進化が始まります。」 at its phrases only", async () => {
    page.language = "japanese";
    await capsule();
    const line = [...document.querySelectorAll("[data-evolution-capsule=big] .phrased")].at(-1)!;
    const pieces = line.innerHTML.split("<wbr>");
    expect(pieces.join("")).toBe("ホームに戻ってタップすると、進化が始まります。");
    expect(pieces).toContain("タップすると、");
    expect(pieces.at(-1)).not.toBe("ます。");
  });

  it.each([
    ["japanese", /！ホームで/],
    ["traditional-chinese", /！回首頁/],
    ["english", /evolve! Go home/],
  ])("joins its call to what follows with a space only where the script has one (%s)", async (language, joined) => {
    page.language = language;
    await capsule();
    // Left alone, it shrinks to the small one, whose name is the two said together.
    for (const ms of [10_100, 500]) await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    const key = document.querySelector("[data-evolution-capsule=small] button")!;
    expect(key.getAttribute("aria-label")).toMatch(joined);
  });
});
