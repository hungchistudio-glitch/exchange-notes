import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import BesideHer from "@/components/family/BesideHer";
import { BESIDE_HER, besideHer, bringBeside, forgetBeside, littleOnes, sendHome, useBesideFor, useBesideHer, withoutResting, type Choice } from "@/lib/shop/besideHer";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { resetEggMomentForTests, takePointing } from "@/lib/shop/eggMoment";
import { familyForPreview } from "@/lib/shop/family";
import { GROWS_AT } from "@/lib/shop/growth";
import { forgetLooked, lookedAtHome } from "@/lib/shop/pawNews";
import { forgetWalks, takeWalk } from "@/lib/shop/walks";
import { wearForPreview } from "@/lib/shop/wornOutfit";

vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "es", supportLanguage: "en" }) }));

/* 身邊最多 3 隻，其他在家 (Chi, 2026-12-17). */

const EIGHT: YumiOutfit = {
  head: "pal-chameleon",
  neck: "pal-fox",
  pin: "pal-hummingbird",
  mouth: "pal-caterpillar",
  charm: "pal-octopus",
  earrings: "pal-jellyfish",
  brow: "pal-snail",
  necklace: "pal-goldfish",
  eyewear: "round-glasses",
};
const NONE: Choice = { brought: [], home: [] };
const flat = () => 0;
const grown = (big: Record<string, number>) => (id: string) => big[id] ?? 0;

describe("who stays beside her", () => {
  it("is three at most, the rest at home, by how far they have grown and then by slot", () => {
    const { beside, resting } = besideHer(EIGHT, NONE, [], grown({ "pal-snail": 4, "pal-goldfish": 3 }));
    expect(beside).toEqual(["pal-snail", "pal-goldfish", "pal-chameleon"]);
    expect(resting).toHaveLength(5);
    expect(new Set([...beside, ...resting])).toEqual(new Set(littleOnes(EIGHT)));
    expect(BESIDE_HER).toBe(3);
  });

  it("puts one waiting to evolve first, then the reader's choice", () => {
    const choice: Choice = { brought: ["pal-octopus", "pal-fox"], home: [] };
    expect(besideHer(EIGHT, choice, ["pal-jellyfish"], flat).beside).toEqual(["pal-jellyfish", "pal-octopus", "pal-fox"]);
  });

  it("leaves one sent home there, and brings nobody in its place", () => {
    const choice: Choice = { brought: ["pal-fox"], home: ["pal-chameleon", "pal-hummingbird", "pal-caterpillar", "pal-octopus", "pal-jellyfish", "pal-snail", "pal-goldfish"] };
    const { beside, resting } = besideHer(EIGHT, choice, [], flat);
    expect(beside).toEqual(["pal-fox"]);
    expect(resting).toHaveLength(7);
  });

  it("never sends home the one waiting to evolve", () => {
    const choice: Choice = { brought: [], home: ["pal-snail"] };
    expect(besideHer(EIGHT, choice, ["pal-snail"], flat).beside[0]).toBe("pal-snail");
  });

  it("takes only the resting ones out of what she wears, and keeps the rest of her outfit", () => {
    const outfit = withoutResting(EIGHT, ["pal-fox", "pal-snail"]);
    expect(outfit.neck).toBeUndefined();
    expect(outfit.brow).toBeUndefined();
    expect(outfit.eyewear).toBe("round-glasses");
    expect(outfit.head).toBe("pal-chameleon");
    expect(withoutResting(EIGHT, [])).toBe(EIGHT);
  });
});

describe("the reader's choice", () => {
  beforeEach(() => {
    window.localStorage.clear();
    forgetBeside();
  });

  const show = () => renderHook(() => useBesideHer());

  it("brings one over and sends the one beside her longest home, never the one waiting", () => {
    wearForPreview(EIGHT);
    familyForPreview({ companions: {} });
    const { result } = show();
    const before = result.current.beside;
    expect(before).toHaveLength(3);
    act(() => { bringBeside("pal-goldfish", before, [before[2]]); });
    expect(result.current.beside[0]).toBe("pal-goldfish");
    expect(result.current.beside).toContain(before[2]);
    expect(result.current.beside).not.toContain(before[1]);
    expect(result.current.resting).toContain(before[1]);
    expect(JSON.parse(window.localStorage.getItem("exchange-notes:yumi-beside") ?? "null").home).toContain(before[1]);
  });

  it("sends one home without bringing another, and dresses her only when who is shown changes", () => {
    wearForPreview(EIGHT);
    familyForPreview({ companions: {} });
    const { result } = show();
    const first = result.current.outfit;
    expect(littleOnes(first)).toHaveLength(3);
    expect(first.eyewear).toBe("round-glasses");
    // A word kept changes the family, not who is shown: the same outfit, so she is not dressed again.
    act(() => { familyForPreview({ companions: { "pal-fox": { since: 0, words: 2 } } }); });
    expect(result.current.outfit).toBe(first);
    act(() => { sendHome(result.current.beside[0], result.current.beside, result.current.resting); });
    expect(result.current.beside).toHaveLength(2);
    expect(littleOnes(result.current.outfit)).toHaveLength(2);
    expect(result.current.resting).toHaveLength(6);
  });

  it("keeps the one waiting to evolve beside her", () => {
    wearForPreview(EIGHT);
    familyForPreview({ companions: { "pal-goldfish": { since: 0, words: GROWS_AT[0] } }, seen: { "pal-goldfish": { stage: 0, day: 0 } } });
    const { result } = show();
    expect(result.current.ripe).toEqual(["pal-goldfish"]);
    expect(result.current.beside[0]).toBe("pal-goldfish");
  });

  it("puts the same three on the shop's stand, and one tried on or picked there first", () => {
    wearForPreview(EIGHT);
    familyForPreview({ companions: {} });
    const home = show();
    const three = home.result.current.beside;
    const stand = renderHook(({ outfit, looking }) => useBesideFor(outfit, EIGHT, looking), {
      initialProps: { outfit: EIGHT, looking: null as string | null },
    });
    expect(stand.result.current.beside).toEqual(three);
    expect(stand.result.current.outfit).toEqual(home.result.current.outfit);
    // A pet tried on that she does not wear yet comes beside her at once.
    const trying: YumiOutfit = { ...EIGHT, necklace: "pal-bat" };
    stand.rerender({ outfit: trying, looking: "pal-bat" });
    expect(stand.result.current.beside[0]).toBe("pal-bat");
    expect(stand.result.current.beside).toHaveLength(BESIDE_HER);
    // One she wears that rests at home, picked in the catalogue, comes too.
    const resting = home.result.current.resting[0];
    stand.rerender({ outfit: EIGHT, looking: resting });
    expect(stand.result.current.beside[0]).toBe(resting);
    // Picking it is not choosing it: the homes keep their three.
    expect(home.result.current.beside).toEqual(three);
  });

  it("asks for nothing with three or fewer", () => {
    wearForPreview({ neck: "pal-fox", head: "pal-chameleon" });
    familyForPreview({ companions: {} });
    const { result } = show();
    expect(result.current.resting).toEqual([]);
    expect(result.current.beside).toHaveLength(2);
  });
});

describe("the paw key", () => {
  beforeEach(() => {
    window.localStorage.clear();
    forgetBeside();
    forgetLooked();
    forgetWalks();
    familyForPreview({ companions: {}, seen: {} });
  });

  it("is a paw with a dot for each seat, lit for each beside her, and no count (Chi, 2026-12-20)", () => {
    render(<BesideHer beside={["pal-fox", "pal-chameleon"]} resting={["pal-snail", "pal-octopus"]} ripe={[]} shown />);
    const key = screen.getByRole("button", { name: /2 with her, 2 at home/ });
    expect(key.textContent).toBe("");
    const dots = key.querySelectorAll("i");
    expect(dots).toHaveLength(BESIDE_HER);
    expect([...dots].map(dot => dot.getAttribute("data-on"))).toEqual(["true", "true", "false"]);
    expect(key.querySelector("[data-kind]")).toBeNull();
  });

  it("lights only for news: one at home ready to evolve, or one come lately and not yet looked at", () => {
    const now = Date.now();
    familyForPreview({
      companions: { "pal-fox": { since: now - 40 * 86_400_000, words: 10 }, "pal-snail": { since: now - 60_000, words: 0 } },
      seen: { "pal-fox": { stage: 1, day: 0 }, "pal-snail": { stage: 0, day: 0 } },
    });
    const { rerender } = render(<BesideHer beside={["pal-fox"]} resting={["pal-snail"]} ripe={[]} shown />);
    const key = screen.getByRole("button", { name: /snail|Snail/ });
    expect(key.querySelector("[data-kind]")?.getAttribute("data-kind")).toBe("new");
    // The fan was opened since it came: nothing more to say.
    act(() => { lookedAtHome(now); });
    rerender(<BesideHer beside={["pal-fox"]} resting={["pal-snail"]} ripe={[]} shown />);
    expect(key.querySelector("[data-kind]")).toBeNull();
    // At home and ready to evolve (it has had nine words and still looks as it did).
    act(() => { familyForPreview({ companions: { "pal-snail": { since: now - 86_400_000, words: GROWS_AT[0] } }, seen: { "pal-snail": { stage: 0, day: 0 } } }); });
    rerender(<BesideHer beside={["pal-fox"]} resting={["pal-snail"]} ripe={[]} shown />);
    expect(key.querySelector("[data-kind]")?.getAttribute("data-kind")).toBe("ripe");
  });

  it("opens the fan: her seats and home, how far each is from its next form, and the one waiting to evolve held", { timeout: 20_000 }, async () => {
    familyForPreview({
      companions: { "pal-chameleon": { since: 0, words: 12 }, "pal-snail": { since: 0, words: 340 } },
      seen: { "pal-chameleon": { stage: 1, day: 0 }, "pal-snail": { stage: 4, day: 0 } },
    });
    render(<BesideHer beside={["pal-fox", "pal-chameleon"]} resting={["pal-snail", "pal-octopus"]} ripe={["pal-fox"]} shown />);
    fireEvent.click(screen.getByRole("button", { name: /at home/ }));
    // The fan is loaded on demand: its first import is slow under a cold transform.
    const fan = await screen.findByRole("dialog", {}, { timeout: 15_000 });
    const pets = fan.querySelectorAll("button[data-pet]");
    expect(pets).toHaveLength(4);
    expect([...pets].map(pet => pet.getAttribute("data-at"))).toEqual(["seat", "seat", "home", "home"]);
    // One empty seat.
    expect(fan.querySelectorAll("[class*='fanSeat']")).toHaveLength(1);
    // The one waiting to evolve cannot be sent home.
    expect(pets[0].getAttribute("aria-disabled")).toBe("true");
    // 12 words, its second form: 21 more to its third (33). 340 words: as grown as it gets. None yet: 9 to go.
    expect(pets[1].textContent).toContain("21 to go");
    expect(pets[2].textContent).toContain("Ultimate");
    expect(pets[3].textContent).toContain("9 to go");
    // The first one has the focus, and the fan's own paw closes it.
    expect(document.activeElement).toBe(pets[0]);
  });

  it("walks the one brought over in and the one whose seat it takes home", { timeout: 20_000 }, async () => {
    const beside = ["pal-fox", "pal-chameleon", "pal-hummingbird"];
    render(<BesideHer beside={beside} resting={["pal-snail"]} ripe={[]} shown />);
    fireEvent.click(screen.getByRole("button", { name: /at home/ }));
    const fan = await screen.findByRole("dialog", {}, { timeout: 15_000 });
    const snail = [...fan.querySelectorAll("button[data-pet]")].find(pet => pet.getAttribute("data-at") === "home")!;
    fireEvent.click(snail);
    expect(takeWalk("pal-snail", "in")).toBe(true);
    // The one beside her longest goes home to make room.
    expect(takeWalk("pal-hummingbird", "out")).toBe(true);
    expect(takeWalk("pal-fox", "out")).toBe(false);
  });

  it("is there whenever she wears a little one, with no count when nobody rests", () => {
    render(<BesideHer beside={["pal-fox"]} resting={[]} ripe={[]} shown />);
    const key = screen.getByRole("button", { name: "Beside Yumi" });
    expect(key.getAttribute("data-place")).toBe("home");
    // On the homes it is lifted out to the screen's corner.
    expect(key.parentElement).toBe(document.body);
    expect(key.textContent).toBe("");
  });

  /* 左下角爪印鍵加一顆會搖的小蛋 (Chi, 2026-12-20): until the egg is opened. */
  it("carries a rocking egg while one can be opened, and says so", () => {
    familyForPreview({ companions: {}, seen: {}, egg: { id: "egg-1", words: 8, needed: 9 } });
    const { rerender } = render(<BesideHer beside={["pal-fox"]} resting={[]} ripe={[]} shown />);
    expect(document.querySelector("[data-paw-egg]")).toBeNull();
    act(() => { familyForPreview({ companions: {}, seen: {}, egg: { id: "egg-1", words: 9, needed: 9 } }); });
    rerender(<BesideHer beside={["pal-fox"]} resting={[]} ripe={[]} shown />);
    expect(document.querySelector("[data-paw-egg]")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Beside Yumi · The egg can be opened" })).toBeTruthy();
    act(() => { familyForPreview({ companions: {}, seen: {}, egg: null }); });
    rerender(<BesideHer beside={["pal-fox"]} resting={[]} ripe={[]} shown />);
    expect(document.querySelector("[data-paw-egg]")).toBeNull();
  });

  it("is there for the first egg before she wears anyone, and a tap points at it instead of opening", () => {
    resetEggMomentForTests();
    familyForPreview({ companions: {}, seen: {}, egg: { id: "egg-1", words: 3, needed: 3 } });
    render(<BesideHer beside={[]} resting={[]} ripe={[]} shown />);
    const key = screen.getByRole("button", { name: /egg can be opened/ });
    expect(key.getAttribute("aria-haspopup")).toBeNull();
    fireEvent.click(key);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(takePointing()).toBe(true);
  });

  it("leads to the egg from the fan's line on the homes", { timeout: 20_000 }, async () => {
    resetEggMomentForTests();
    familyForPreview({ companions: {}, seen: {}, egg: { id: "egg-1", words: 9, needed: 9 } });
    render(<BesideHer beside={["pal-fox"]} resting={["pal-snail"]} ripe={[]} shown />);
    fireEvent.click(screen.getByRole("button", { name: /at home/ }));
    await screen.findByRole("dialog", {}, { timeout: 15_000 });
    fireEvent.click(screen.getByRole("button", { name: /The egg can be opened · Open it/ }));
    expect(takePointing()).toBe(true);
  });

  it("is not there when she wears none, and stays on the stand in the shop", () => {
    const { container, rerender } = render(<BesideHer beside={[]} resting={[]} ripe={[]} shown />);
    expect(document.body.querySelector("[data-place]")).toBeNull();
    rerender(<BesideHer beside={["pal-fox"]} resting={["pal-snail"]} ripe={[]} shown place="stand" />);
    expect(container.querySelector("[data-place='stand']")).not.toBeNull();
    // An egg to open brings the key to the homes only; in the shop it is opened from its shelf.
    act(() => { familyForPreview({ companions: {}, seen: {}, egg: { id: "egg-1", words: 3, needed: 3 } }); });
    rerender(<BesideHer beside={[]} resting={[]} ripe={[]} shown place="stand" />);
    expect(container.querySelector("[data-place]")).toBeNull();
  });
});
