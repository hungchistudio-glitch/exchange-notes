import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BOND_AT, MOVES, NO_CARE, bondLevel, follow, likedSpots, nextMove, readCare, spotAt, tidyName, type CareState } from "@/lib/shop/petCare";
import { COMPANION_ITEMS, HATCHLING_ITEMS, isLittleOne } from "@/lib/shop/companionCollection";

/* Looking after the little ones (Chi, 2026-12-31): the page's half of the
   rules (the database's is supabase/tests/pet_care.sql). */

const wallet = vi.hoisted(() => ({ care: vi.fn(), name: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/shop/wallet", () => ({ ShopClosedError: class extends Error {}, createSupabaseWallet: () => wallet }));

const DAY = "2026-12-31";
const deed = (kind: "help" | "stroke" | "spot" | "card" | "name", detail = "", day = DAY) => ({ item: "pal-fox", kind, detail, day });
const after = (...deeds: ReturnType<typeof deed>[]) => deeds.reduce<CareState>((state, one) => follow(state, one).state, NO_CARE);

describe("the bond", () => {
  it("is one step for a help and one for a stroke, once a day each", () => {
    expect(after(deed("help", "towel"), deed("help", "comb"), deed("stroke"), deed("stroke")).pets["pal-fox"]).toMatchObject({ bond: 2, helpedWith: "towel", helped: DAY });
    expect(after(deed("help", "towel"), deed("help", "comb", "2027-01-01")).pets["pal-fox"]).toMatchObject({ bond: 2, helpedWith: "comb" });
  });

  it("is one step for each of three places, and for a postcard read", () => {
    expect(after(deed("spot", "chin"), deed("spot", "chin"), deed("spot", "nose"), deed("spot", "ear"), deed("spot", "chest")).pets["pal-fox"]).toMatchObject({ bond: 3, spots: ["chin", "nose", "ear"] });
    const mailed: CareState = { ...NO_CARE, cards: [{ card: "kyoto-dawn", item: "pal-fox", on: DAY, read: false }] };
    const once = follow(mailed, deed("card", "kyoto-dawn"));
    expect(once.closer).toBe(true);
    expect(once.state.cards[0].read).toBe(true);
    expect(follow(once.state, deed("card", "kyoto-dawn")).closer).toBe(false);
  });

  it("teaches a move at each step of it, and has a next one to come back for until the last", () => {
    expect(BOND_AT).toHaveLength(MOVES.length);
    expect([0, 2, 3, 8, 9, 199, 200, 999].map(bondLevel)).toEqual([0, 0, 1, 1, 2, 6, 7, 7]);
    expect(nextMove(0)).toEqual({ move: "hand", left: 3, reach: 0 });
    expect(nextMove(6)).toMatchObject({ move: "spin", left: 3, reach: 0.5 });
    expect(nextMove(200)).toBeNull();
  });
});

describe("the places it likes", () => {
  const all = [...COMPANION_ITEMS, ...HATCHLING_ITEMS].map(item => item.id).filter(isLittleOne);
  it("are three of its own, one high, one in the middle, one low", () => {
    for (const id of all) {
      expect(new Set(likedSpots(id)).size).toBe(3);
      expect(likedSpots(id)).toEqual(likedSpots(id));
    }
    // Not the same three for everybody.
    expect(new Set(all.map(id => likedSpots(id).join())).size).toBeGreaterThan(4);
  });
  it("are told apart by where the finger is from the middle of its head", () => {
    expect([spotAt(0, -0.8), spotAt(0.8, -0.6), spotAt(0.1, 0.1), spotAt(-0.8, 0.1), spotAt(0, 0.7), spotAt(0.2, 1.4)]).toEqual(["crown", "ear", "nose", "cheek", "chin", "chest"]);
  });
});

describe("a name", () => {
  it("is tidied, and at most sixteen letters however they are written", () => {
    expect(tidyName("  Mochi \n  the  fox ")).toBe("Mochi the fox");
    expect(tidyName("麻糬".repeat(12))).toBe("麻糬".repeat(8));
    expect([...tidyName("🦊".repeat(20))]).toHaveLength(16);
    expect(tidyName("   ")).toBe("");
  });
  it("comes back from the account only for somebody", () => {
    const state = readCare({ day: DAY, pets: { "pal-fox": { name: "Momo", bond: 4, with: "towel", helped: DAY, stroked: null, spots: ["chin"] }, "word-locket": { name: "x" } }, cards: [{ card: "a", item: "pal-fox", on: DAY, read: false }, { card: 3 }] });
    expect(state?.pets).toEqual({ "pal-fox": { name: "Momo", bond: 4, helped: DAY, helpedWith: "towel", stroked: null, spots: ["chin"] } });
    expect(state?.cards).toHaveLength(1);
    expect(readCare(undefined)).toBeNull();
  });
});

describe("what was done here", () => {
  beforeEach(() => { vi.resetModules(); window.localStorage.clear(); wallet.care.mockReset(); wallet.name.mockReset(); });
  afterEach(() => vi.restoreAllMocks());

  it("is told for its own day after days with no signal, in order, and the bond never goes back", async () => {
    const line = vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const care = await import("@/lib/shop/petCare");
    const { follow } = care;
    let account = { ...NO_CARE, pets: { "pal-fox": { name: null, bond: 7, helped: null, helpedWith: null, stroked: null, spots: [] } } };
    wallet.care.mockImplementation(async (item: string, kind: "help" | "stroke", detail: string | null, day: string) => {
      const next = follow(account, { item, kind, detail: detail ?? "", day });
      account = next.state as typeof account;
      return { closer: next.closer, care: account };
    });
    care.tellCare(account);
    const now = Date.now(), DAY_MS = 86_400_000;
    care.careFor("pal-fox", "help", "towel", now - 2 * DAY_MS);
    care.careFor("pal-fox", "stroke", "", now - 2 * DAY_MS);
    care.careFor("pal-fox", "stroke", "", now - DAY_MS);
    expect(care.getCare().pets["pal-fox"].bond).toBe(10);

    line.mockReturnValue(true);
    const seen: number[] = [];
    care.tellCare(account);
    await vi.waitFor(() => { seen.push(care.getCare().pets["pal-fox"].bond); expect(JSON.parse(window.localStorage.getItem("exchange-notes:pet-care")!).unsent).toEqual([]); });
    expect(wallet.care.mock.calls.map(call => call[3])).toEqual([care.today(now - 2 * DAY_MS), care.today(now - 2 * DAY_MS), care.today(now - DAY_MS)]);
    expect(care.getCare().pets["pal-fox"].bond).toBe(10);
    expect(Math.min(...seen)).toBe(10);
  });

  it("shows at once, is told to the account, and outlives a page closed before it was", async () => {
    let answer: (value: unknown) => void = () => {};
    wallet.care.mockImplementation(() => new Promise(resolve => { answer = resolve; }));
    const care = await import("@/lib/shop/petCare");
    care.tellCare(NO_CARE);
    expect(care.careFor("pal-fox", "stroke")).toBe(true);
    expect(care.careFor("pal-fox", "stroke")).toBe(false);
    expect(care.getCare().pets["pal-fox"].bond).toBe(1);
    await vi.waitFor(() => expect(wallet.care).toHaveBeenCalledWith("pal-fox", "stroke", null, care.today()));

    // Closed meanwhile: the next visit still has it, and the account's old answer does not undo it.
    vi.resetModules();
    const again = await import("@/lib/shop/petCare");
    expect(again.getCare()).toMatchObject({ known: true, pets: { "pal-fox": { bond: 1 } } });
    again.tellCare(NO_CARE);
    expect(again.getCare().pets["pal-fox"].bond).toBe(1);

    answer({ closer: true, care: { ...NO_CARE, pets: { "pal-fox": { name: null, bond: 1, helped: null, helpedWith: null, stroked: care.today(), spots: [] } } } });
    await vi.waitFor(() => expect(JSON.parse(window.localStorage.getItem("exchange-notes:pet-care")!).unsent).toEqual([]));
    expect(care.getCare().pets["pal-fox"].bond).toBe(1);
  });

  it("tells only the last of several names, and a name the account refuses is let go", async () => {
    wallet.name.mockRejectedValue(new Error("refused"));
    const care = await import("@/lib/shop/petCare");
    care.tellCare(NO_CARE);
    care.namePet("pal-fox", "Mo");
    care.namePet("pal-fox", "Momo");
    expect(care.getCare().pets["pal-fox"].name).toBe("Momo");
    await vi.waitFor(() => expect(care.getCare().pets["pal-fox"]?.name ?? null).toBeNull());
    expect(wallet.name).toHaveBeenCalledTimes(1);
    expect(wallet.name).toHaveBeenCalledWith("pal-fox", "Momo");
  });
});
