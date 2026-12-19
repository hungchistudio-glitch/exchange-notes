import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import BesideHer from "@/components/family/BesideHer";
import { BESIDE_HER, besideHer, bringBeside, forgetBeside, littleOnes, sendHome, useBesideFor, useBesideHer, withoutResting, type Choice } from "@/lib/shop/besideHer";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { familyForPreview } from "@/lib/shop/family";
import { GROWS_AT } from "@/lib/shop/growth";
import { wearForPreview } from "@/lib/shop/wornOutfit";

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
  });

  it("says how many rest at home and opens who stays beside her", { timeout: 20_000 }, async () => {
    render(<BesideHer beside={["pal-fox", "pal-chameleon", "pal-hummingbird"]} resting={["pal-snail", "pal-octopus"]} ripe={["pal-fox"]} shown />);
    const key = screen.getByRole("button", { name: /2 more at home/ });
    expect(key.textContent).toContain("+2");
    fireEvent.click(key);
    // The sheet is loaded on demand: its first import is slow under a cold transform.
    const sheet = await screen.findByRole("dialog", {}, { timeout: 15_000 });
    const buttons = sheet.querySelectorAll("li button");
    expect(buttons).toHaveLength(5);
    expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
    // The one waiting to evolve cannot be sent home.
    expect(buttons[0].getAttribute("aria-disabled")).toBe("true");
    expect(buttons[3].getAttribute("aria-pressed")).toBe("false");
  });

  it("is there whenever she wears a little one, with no count when nobody rests", () => {
    render(<BesideHer beside={["pal-fox"]} resting={[]} ripe={[]} shown />);
    const key = screen.getByRole("button", { name: "Beside Yumi" });
    expect(key.getAttribute("data-place")).toBe("home");
    // On the homes it is lifted out to the screen's corner.
    expect(key.parentElement).toBe(document.body);
    expect(key.textContent).toBe("");
  });

  it("is not there when she wears none, and stays on the stand in the shop", () => {
    const { container, rerender } = render(<BesideHer beside={[]} resting={[]} ripe={[]} shown />);
    expect(document.body.querySelector("[data-place]")).toBeNull();
    rerender(<BesideHer beside={["pal-fox"]} resting={["pal-snail"]} ripe={[]} shown place="stand" />);
    expect(container.querySelector("[data-place='stand']")?.textContent).toBe("+1");
  });
});
