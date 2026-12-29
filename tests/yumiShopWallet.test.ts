import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { EGG_ID, HATCHLING_ITEMS, eggClue } from "@/lib/shop/companionCollection";
import { ShopClosedError, claimLandingEgg, createPreviewWallet, createSupabaseWallet } from "@/lib/shop/wallet";

/* =========================================================
   Energy cookies: earned from words, spent once, never below zero

   The database enforces this (supabase/migrations/*_yumi_shop.sql and
   *_yumi_energy_ledger.sql); the
   preview wallet follows the same rules in memory so the review screen
   behaves like the real shop, and the client reads the database's answers
   without trusting anything the browser could invent.
   ========================================================= */

describe("the preview wallet", () => {
  it("charges once, refuses what it cannot afford, and wears only what is owned", async () => {
    const wallet = createPreviewWallet(50);
    expect((await wallet.load()).balance).toBe(50);

    expect((await wallet.buy("jade")).status).toBe("insufficient");

    const bought = await wallet.buy("monocle");
    expect(bought.status).toBe("bought");
    expect(bought.state.balance).toBe(5);

    const again = await wallet.buy("monocle");
    expect(again.status).toBe("owned");
    expect(again.state.balance).toBe(5);

    const worn = await wallet.wear({ eyewear: "monocle", material: "jade" });
    expect(worn.outfit).toEqual({ eyewear: "monocle" });
  });
});

describe("an egg in the preview wallet", () => {
  it("hatches once its words are in, into one she has not met, and leaves with its shell", async () => {
    const early = createPreviewWallet(200, [], 2);
    const bought = await early.buy(EGG_ID);
    expect(bought.state.egg).toMatchObject({ words: 2, needed: 3 });
    expect((await early.hatch(bought.state.egg!.id)).item).toBeNull();

    const wallet = createPreviewWallet(200, HATCHLING_ITEMS.slice(1).map(item => item.id), 81);
    const ready = (await wallet.buy(EGG_ID)).state;
    expect(ready.egg).toMatchObject({ words: 81, needed: 81, ...eggClue(HATCHLING_ITEMS[0].id, 81, 81) });
    await wallet.wear({ charm: EGG_ID, eyewear: "monocle" });
    const hatched = await wallet.hatch(ready.egg!.id);
    expect(hatched.item).toBe(HATCHLING_ITEMS[0].id);
    expect(hatched.state.egg).toBeNull();
    expect(hatched.state.owned).not.toContain(EGG_ID);
    expect(hatched.state.owned).toContain(HATCHLING_ITEMS[0].id);
    expect(Object.values(hatched.state.outfit)).not.toContain(EGG_ID);
  });
});

describe("the database wallet", () => {
  function client(rpc: ReturnType<typeof vi.fn>) {
    return { rpc } as unknown as SupabaseClient;
  }

  it("says the shop is closed when its functions are not there yet", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: "PGRST202", message: "not found" } });
    await expect(createSupabaseWallet(client(rpc)).load()).rejects.toBeInstanceOf(ShopClosedError);
  });

  /* Chi, 2026-12-28: 複習也讓寵物長大. A database from before it says nothing of reviews. */
  it("reads how many words a little one was there for, kept and reviewed", async () => {
    const since = "2026-12-01T08:00:00Z";
    const rpc = vi.fn().mockResolvedValue({
      data: { balance: 0, companions: { "pal-fox": { since, words: 12, reviewed: "7" }, "pal-red-panda": { since, words: 3 }, beret: { since, words: 9 } } },
      error: null,
    });
    expect((await createSupabaseWallet(client(rpc)).load()).companions).toEqual({
      "pal-fox": { since: Date.parse(since), words: 12, reviewed: 7 },
      "pal-red-panda": { since: Date.parse(since), words: 3, reviewed: 0 },
    });
  });

  it("reads only real pieces and whole cookies from the answer", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        status: "bought",
        state: { earned: "12", spent: 3.7, balance: -2, owned: ["beret", "made-up", 7], outfit: { head: "beret", mouth: "made-up" } },
      },
      error: null,
    });
    const result = await createSupabaseWallet(client(rpc)).buy("beret");
    expect(rpc).toHaveBeenCalledWith("buy_yumi_item", { p_item_id: "beret" });
    expect(result.status).toBe("bought");
    expect(result.state).toEqual({ earned: 12, paid: 0, game: 0, spent: 3, balance: 0, owned: ["beret"], outfit: { head: "beret" }, egg: null, companions: {}, friends: [], formsSeen: {} });
  });

  it("keeps paid supply apart from what was earned by learning", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { earned: 40, paid: 33, spent: 10, balance: 63, owned: [], outfit: {} },
      error: null,
    });
    const state = await createSupabaseWallet(client(rpc)).load();
    expect(state).toMatchObject({ earned: 40, paid: 33, balance: 63 });
  });

  it("reads the egg and asks for it to be opened by its own id", async () => {
    const egg = { id: "6f1c7c1e-7a0e-4f3a-9d0e-2b1a5a8f3c11", words: 27, needed: 27, tone: "#8f7be8", voice: "chatter" };
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: { earned: 99, balance: 0, owned: [EGG_ID], outfit: {}, egg }, error: null })
      .mockResolvedValueOnce({ data: { status: "hatched", item: "hatch-dragon", state: { earned: 99, balance: 0, owned: ["hatch-dragon"], outfit: {}, egg: null } }, error: null });
    const wallet = createSupabaseWallet(client(rpc));
    expect((await wallet.load()).egg).toEqual(egg);
    const result = await wallet.hatch(egg.id);
    expect(rpc).toHaveBeenLastCalledWith("hatch_yumi_egg", { p_egg_id: egg.id });
    expect(result).toMatchObject({ item: "hatch-dragon", state: { owned: ["hatch-dragon"], egg: null } });
  });

  it("brings home who was met on the landing page, and tells a gift from an egg already had", async () => {
    const state = { earned: 0, balance: 0, owned: [EGG_ID], outfit: {}, egg: { id: "6f1c7c1e-7a0e-4f3a-9d0e-2b1a5a8f3c11", words: 0, needed: 3 } };
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: { status: "given", state }, error: null })
      .mockResolvedValueOnce({ data: { status: "already", state }, error: null })
      .mockResolvedValueOnce({ data: { status: "maybe", state }, error: null })
      .mockResolvedValueOnce({ data: null, error: { code: "PGRST202", message: "not found" } });
    const given = await claimLandingEgg(client(rpc), "hatch-axolotl");
    expect(rpc).toHaveBeenLastCalledWith("claim_landing_egg", { p_item_id: "hatch-axolotl" });
    expect(given).toMatchObject({ given: true, state: { owned: [EGG_ID], egg: { needed: 3 } } });
    expect((await claimLandingEgg(client(rpc), "hatch-axolotl")).given).toBe(false);
    await expect(claimLandingEgg(client(rpc), "hatch-axolotl")).rejects.toThrow();
    await expect(claimLandingEgg(client(rpc), "hatch-axolotl")).rejects.toBeInstanceOf(ShopClosedError);
  });

  it("refuses a purchase answer it does not understand", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { status: "maybe", state: {} }, error: null });
    await expect(createSupabaseWallet(client(rpc)).buy("beret")).rejects.toThrow();
  });
});
