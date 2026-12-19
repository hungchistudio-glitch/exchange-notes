import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import SeatChooser, { replacesNote } from "@/components/family/SeatChooser";
import { after, besideNow, forgetBeside, seat, seated, seatInTurn, seatsFor, useBesideHer } from "@/lib/shop/besideHer";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { familyForPreview } from "@/lib/shop/family";
import { GROWS_AT } from "@/lib/shop/growth";
import { wearForPreview } from "@/lib/shop/wornOutfit";

/* 新蛋打開按 Wear it 時，如果已佩戴三個寵物在身邊，應該要有選擇替換掉哪個
   寵物 (Chi, 2026-12-19; chosen: on the reveal card, the slot said on the
   key, the same in the shop's Put on). */

// Three beside her (the fox has grown), the snail resting.
const FOUR: YumiOutfit = { neck: "pal-fox", head: "pal-hermit-crab", earrings: "pal-bat", brow: "pal-snail", eyewear: "round-glasses" };
const GROWN = { "pal-fox": { since: 0, words: GROWS_AT[0] + 1 }, "pal-hermit-crab": { since: 0, words: 1 }, "pal-bat": { since: 0, words: 1 } };
const SEEN = { "pal-fox": { stage: 1 as const, day: 0 } };

function dressed(outfit = FOUR) {
  wearForPreview(outfit);
  familyForPreview({ companions: GROWN, seen: SEEN });
}

describe("a new little one put on with every seat taken", () => {
  beforeEach(() => {
    window.localStorage.clear();
    forgetBeside();
  });

  it("used to rest at home at once; now the reader is asked who goes home", () => {
    dressed();
    expect(besideNow(FOUR).beside).toEqual(["pal-fox", "pal-hermit-crab", "pal-bat"]);
    const [lamb] = seatsFor(FOUR, { ...FOUR, pin: "hatch-cloud-lamb" });
    expect(lamb).toMatchObject({ id: "hatch-cloud-lamb", full: true, others: ["pal-fox", "pal-hermit-crab", "pal-bat"] });
    // Nobody asked: by the old ranking the baby would rest.
    expect(seatInTurn([lamb])).toEqual([lamb]);
  });

  it("brings it beside her and sends the one chosen home, remembered on this device", () => {
    dressed();
    const wearing = { ...FOUR, pin: "hatch-cloud-lamb" };
    const [lamb] = seatsFor(FOUR, wearing);
    wearForPreview(wearing);
    const { result } = renderHook(() => useBesideHer());
    act(() => { seat(lamb, "pal-hermit-crab"); });
    expect(result.current.beside).toEqual(["hatch-cloud-lamb", "pal-fox", "pal-bat"]);
    expect(result.current.resting).toEqual(expect.arrayContaining(["pal-hermit-crab", "pal-snail"]));
    expect(result.current.outfit.pin).toBe("hatch-cloud-lamb");
    expect(result.current.outfit.head).toBeUndefined();
    expect(JSON.parse(window.localStorage.getItem("exchange-notes:yumi-beside") ?? "null").home).toContain("pal-hermit-crab");
  });

  it("keeps it at home for now when the reader would rather", () => {
    dressed();
    const wearing = { ...FOUR, pin: "hatch-cloud-lamb" };
    const [lamb] = seatsFor(FOUR, wearing);
    wearForPreview(wearing);
    const { result } = renderHook(() => useBesideHer());
    act(() => { seat(lamb, null); });
    expect(result.current.beside).toEqual(["pal-fox", "pal-hermit-crab", "pal-bat"]);
    expect(result.current.resting).toContain("hatch-cloud-lamb");
  });

  it("takes the seat of the one it replaces in its slot, and nobody is asked", () => {
    dressed();
    // The phoenix's slot is the head, where the hermit crab is.
    const [phoenix] = seatsFor(FOUR, { ...FOUR, head: "hatch-phoenix" });
    expect(phoenix).toMatchObject({ full: false, others: ["pal-fox", "pal-bat"] });
    expect(seated(phoenix)).toEqual(["hatch-phoenix", "pal-fox", "pal-bat"]);
    expect(seatInTurn([phoenix])).toEqual([]);
  });

  it("comes beside her where there is room, and asks about a second only once the first is seated", () => {
    dressed({ neck: "pal-fox", head: "pal-hermit-crab" });
    const [lamb, fawn] = seatsFor({ neck: "pal-fox", head: "pal-hermit-crab" }, { neck: "pal-fox", head: "pal-hermit-crab", pin: "hatch-cloud-lamb", necklace: "hatch-forest-fawn" });
    expect(lamb.full).toBe(false);
    const rest = seatInTurn([lamb, fawn]);
    expect(rest).toHaveLength(1);
    expect(rest[0]).toMatchObject({ id: "hatch-forest-fawn", full: true });
    expect(rest[0].others).toContain("hatch-cloud-lamb");
    expect(after(fawn, ["a"]).full).toBe(false);
  });

  it("asks nothing for one she already wore", () => {
    dressed();
    expect(seatsFor(FOUR, { ...FOUR })).toEqual([]);
  });
});

describe("the choice on the card", () => {
  beforeEach(() => {
    window.localStorage.clear();
    forgetBeside();
  });

  it("shows the three as faces, never lets the one waiting to evolve go, and can keep the new one home", () => {
    dressed();
    const onPick = vi.fn(), onKeepHome = vi.fn(), onBack = vi.fn();
    const choice = { id: "hatch-cloud-lamb", others: ["pal-fox", "pal-hermit-crab", "pal-bat"], ripe: ["pal-fox"], full: true };
    render(<SeatChooser seat={choice} name="Cloud lamb" on="reveal" onPick={onPick} onKeepHome={onKeepHome} onBack={onBack} />);
    const faces = screen.getAllByRole("listitem").map(item => item.querySelector("button")!);
    expect(faces).toHaveLength(3);
    expect(faces[0]).toBeDisabled();
    fireEvent.click(faces[1]);
    expect(onPick).toHaveBeenCalledWith("pal-hermit-crab");
    fireEvent.click(screen.getByRole("button", { name: /Cloud lamb/ }));
    expect(onKeepHome).toHaveBeenCalled();
    expect(screen.getByRole("group")).toHaveAttribute("data-seats");
  });

  it("says on Wear it what comes off, and nothing when the slot is empty", () => {
    familyForPreview({ companions: GROWN, seen: SEEN });
    const words = { replaces: "Replaces {name} · {slot}", slots: { head: "Hats", pin: "Pins" } };
    expect(replacesNote(FOUR, { id: "hatch-phoenix", slot: "head" }, words, "english")).toMatch(/^Replaces .+ · Hats$/);
    expect(replacesNote(FOUR, { id: "hatch-cloud-lamb", slot: "pin" }, words, "english")).toBeNull();
    expect(replacesNote({ head: "hatch-phoenix" }, { id: "hatch-phoenix", slot: "head" }, words, "english")).toBeNull();
  });
});
