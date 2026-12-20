import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetSpeakingForTests } from "@/lib/home/speaking";
import { familyForPreview } from "@/lib/shop/family";
import { wearForPreview } from "@/lib/shop/wornOutfit";
import { makeArmillary } from "@/lib/yumi3d/evolution/armillary";
import { glyph, glyphPath, seedsOf } from "@/lib/yumi3d/evolution/glyphs";
import { makeScripture } from "@/lib/yumi3d/evolution/scripture";
import { evolutionSeconds, momentAt } from "@/lib/yumi3d/evolution/timeline";

/* 科技神話感 (Chi, 2026-12-19): the capsule's seal ring, stamp and
   constellation (A, B), the film's armillary and old script (C, E), and the
   gate and registry card it comes home through (F). */

vi.mock("next/navigation", () => ({ usePathname: () => "/vocabulary", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/hooks/useReducedMotion", () => ({ default: () => false }));
vi.mock("@/lib/home/tutorialCoach", async original => ({ ...(await original<typeof import("@/lib/home/tutorialCoach")>()), COACH_FINISHED: 99, getCoachStep: () => 99 }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

afterEach(() => { vi.useRealTimers(); });

describe("the old script", () => {
  it("draws the same glyph for the same seed, inside its box", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      expect(glyphPath(seed)).toBe(glyphPath(seed));
      const strokes = glyph(seed);
      expect(strokes.length).toBeGreaterThan(0);
      for (const stroke of strokes) for (const v of stroke) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(10); }
    }
  });

  it("is a script, not one sign repeated", () => {
    expect(new Set(Array.from({ length: 64 }, (_, seed) => glyphPath(seed))).size).toBeGreaterThan(56);
  });

  it("gives every character of a name a seed, the same each time", () => {
    expect(seedsOf("花角小鹿", 1)).toEqual(seedsOf("花角小鹿", 1));
    expect(seedsOf("花角小鹿", 1)).toHaveLength(4);
    expect(seedsOf("花角小鹿", 1)).not.toEqual(seedsOf("花角小鹿", 2));
  });
});

describe("the capsule: seals and stars", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetSpeakingForTests();
    wearForPreview({ neck: "pal-fox" });
    familyForPreview({ companions: { "pal-fox": { since: Date.now(), words: 40 } }, seen: { "pal-fox": { stage: 1, day: 1 } } });
  });

  it("stamps it cleared, rings it with three seals, and walks its stars to the next form", async () => {
    vi.useFakeTimers();
    const { default: EvolutionCapsule } = await import("@/components/family/EvolutionCapsule");
    render(<EvolutionCapsule />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1_300); });
    const big = document.querySelector("[data-evolution-capsule=big]")!;
    expect(big.textContent).toContain("Cleared to evolve");
    // Its ring in two halves, back and front, the seals on each.
    expect([...big.querySelectorAll("[data-half]")].map(ring => ring.getAttribute("data-half"))).toEqual(["back", "front"]);
    for (const ring of big.querySelectorAll("[data-half]")) expect(ring.querySelectorAll("svg:last-child > g")).toHaveLength(3);
    // From the second form (1) to the third (2): two stars walked, the next lit, two ahead.
    expect([...big.querySelectorAll("i[data-state]")].map(star => star.getAttribute("data-state"))).toEqual(["walked", "walked", "next", "ahead", "ahead"]);
    expect([...big.querySelectorAll("line[data-state]")].map(line => line.getAttribute("data-state"))).toEqual(["walked", "next", "ahead", "ahead"]);
  });
});

describe("the armillary", () => {
  it("is out of sight until the element gathers, locks once, and is gone as the form comes out", () => {
    const rings = makeArmillary(0.5, "#ff8a3d", true, false);
    const seconds = evolutionSeconds(2);
    let locks = 0;
    const seen: boolean[] = [];
    for (let t = 0; t <= seconds; t += 1 / 60) {
      const m = momentAt(t, 2);
      if (rings.update(m, t)) locks += 1;
      if (m.gather === 0) expect(rings.group.visible).toBe(false);
      if (m.form >= 0.5) expect(rings.group.visible).toBe(false);
      seen.push(rings.group.visible);
    }
    expect(locks).toBe(1);
    expect(seen).toContain(true);
    rings.dispose();
  });

  it("puts its light up as it locks, and its mirror copy follows it", () => {
    const rings = makeArmillary(0.5, "#5ad1ff", false, true);
    const copy = rings.group.clone();
    let t = 0;
    while (momentAt(t, 3).churn < 0.95) t += 1 / 60;
    rings.update(momentAt(t, 3), t);
    rings.copyTo(copy);
    expect(rings.pillar.visible).toBe(true);
    expect(copy.visible).toBe(true);
    expect(copy.children[0].quaternion.equals(rings.group.children[0].quaternion)).toBe(true);
    rings.dispose();
  });
});

describe("the script that orbits the cocoon", () => {
  it("is left out where there is no canvas to draw its glyphs on", () => {
    // jsdom has no 2D canvas: the film plays without it rather than failing.
    expect(() => makeScripture("pal-fox", 2, 0.5, "#ff8a3d", true, false)).not.toThrow();
  });
});

describe("the gate and the registry card", () => {
  const head = { x: 200, y: 420, hx: 200, hy: 410, r: 14 };
  const scene = () => ({ mouthOf: () => head }) as never;

  async function arrive() {
    vi.useFakeTimers();
    const { default: EvolutionArrival } = await import("@/components/family/EvolutionArrival");
    const onLanded = vi.fn(), onGone = vi.fn();
    render(<EvolutionArrival id="pal-fox" to={2} scene={scene} onLanded={onLanded} onGone={onGone} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    return { onLanded, onGone };
  }

  it("opens over its head, lands it, then prints its entry", async () => {
    const { onLanded } = await arrive();
    expect(document.querySelector("section[aria-label]")).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1_100); });
    expect(onLanded).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    const card = document.querySelector("section[aria-label='New form registered']")!;
    expect(card).not.toBeNull();
    expect(card.textContent).toContain("Form 3 of 5");
    expect(card.querySelector("li[data-state=new]")?.textContent).toBe("III");
    expect([...card.querySelectorAll("li[data-state=walked]")].map(li => li.textContent)).toEqual(["I", "II"]);
    // Its new shape is the shadow made ahead for that form.
    expect(card.innerHTML).toContain("/pet-shadows/pal-fox-2.webp");
  });

  it("goes by itself, but not while it is pointed at", async () => {
    const { onGone } = await arrive();
    await act(async () => { await vi.advanceTimersByTimeAsync(1_400); });
    const card = document.querySelector("section[aria-label]")!;
    fireEvent.pointerEnter(card);
    await act(async () => { await vi.advanceTimersByTimeAsync(12_000); });
    expect(onGone).not.toHaveBeenCalled();
    fireEvent.pointerLeave(card);
    // Four seconds more, then the way out.
    await act(async () => { await vi.advanceTimersByTimeAsync(4_100); });
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expect(onGone).toHaveBeenCalledTimes(1);
  });

  it("closes from its key", async () => {
    const { onGone } = await arrive();
    await act(async () => { await vi.advanceTimersByTimeAsync(1_400); });
    fireEvent.click(document.querySelector("section[aria-label] button")!);
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expect(onGone).toHaveBeenCalledTimes(1);
  });
});
