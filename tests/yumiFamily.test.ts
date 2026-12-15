import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";

import type { WardrobeState } from "@/lib/shop/wallet";

/* What Yumi's little ones remember (Chi, 2026-12-10: 會長大、記得你 ·
   專屬友誼): lib/shop/growth.ts and lib/shop/family.ts. What both homes show
   of it is tests/yumiFamilyAtHome.test.tsx. */

const wallet = vi.hoisted(() => ({ meet: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/shop/wallet", () => ({ createSupabaseWallet: () => wallet }));

const DAY = 86_400_000;
type Told = Pick<WardrobeState, "companions" | "friends" | "egg">;
const told = (over: Partial<Told> = {}): Told => ({ companions: {}, friends: [], egg: null, ...over });

/** Each test starts on a device that knows nobody. */
async function fresh() {
  vi.resetModules();
  const [family, world] = await Promise.all([import("@/lib/shop/family"), import("@/lib/yumi3d/souls/world")]);
  return { ...family, world };
}

beforeEach(() => { window.localStorage.clear(); wallet.meet.mockReset(); });
afterEach(() => { vi.useRealTimers(); });

describe("growing up", () => {
  it("is five forms, at 9, 33, 99 and 333 words, and never back (Chi, 2026-12-12)", async () => {
    const { stageOf, wordsToGrow, daysTogether, isAnniversary } = await import("@/lib/shop/growth");
    expect([0, 8, 9, 32, 33, 98, 99, 332, 333, 4000].map(stageOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
    expect([0, 8, 9, 33, 99, 333].map(wordsToGrow)).toEqual([9, 1, 24, 66, 234, null]);
    const came = new Date(2026, 11, 1, 23, 50).getTime();
    expect(daysTogether(came, new Date(2026, 11, 1, 23, 59).getTime())).toBe(1);
    expect(daysTogether(came, new Date(2026, 11, 2, 0, 5).getTime())).toBe(2);
    // Across the clocks going forward and back.
    expect(daysTogether(new Date(2026, 2, 1).getTime(), new Date(2026, 10, 30).getTime())).toBe(275);
    expect([1, 7, 33, 100, 365, 730, 731].filter(isAnniversary)).toEqual([7, 33, 100, 365, 730]);
  });

  it("is told to her pieces, and kept for the first frame of the next visit", async () => {
    const first = await fresh();
    first.tellFamily(told({ companions: { "pal-fox": { since: Date.now() - 3 * DAY, words: 40 } } }));
    expect(first.world.soulWorld().grown).toEqual({ "pal-fox": 2 });
    const next = await fresh();
    expect(next.getFamily().companions["pal-fox"].words).toBe(40);
    expect(next.world.soulWorld().grown).toEqual({ "pal-fox": 2 });
  });

  it("waits in the form it had until its evolution has been watched, and nothing from before this device knew them does", async () => {
    const { tellFamily, familyNews, heardNews, ripePets, formOf, world } = await fresh();
    const since = Date.now() - 4 * DAY;
    tellFamily(told({ companions: { "pal-fox": { since, words: 98 }, "pal-bat": { since, words: 500 } } }));
    expect(ripePets()).toEqual([]);
    tellFamily(told({ companions: { "pal-fox": { since, words: 99 }, "pal-bat": { since, words: 501 } } }));
    const [ready, ...others] = ripePets();
    expect(others).toEqual([]);
    expect(ready).toEqual({ kind: "grew", id: "pal-fox", stage: 3, words: 99, from: 2 });
    // It is not told by itself, and she still wears the form it had.
    expect(familyNews(["pal-fox"])).toBeNull();
    expect(formOf("pal-fox")).toBe(2);
    expect(world.soulWorld().grown).toEqual({ "pal-fox": 2, "pal-bat": 4 });
    heardNews(ready);
    expect(ripePets()).toEqual([]);
    expect(formOf("pal-fox")).toBe(3);
    expect(world.soulWorld().grown).toEqual({ "pal-fox": 3, "pal-bat": 4 });
  });

  it("is put on in its new form under the film's cover, and is as it was if the page is left half way", async () => {
    const { tellFamily, ripePets, formOf, coverForm, world } = await fresh();
    const since = Date.now();
    tellFamily(told({ companions: { "pal-fox": { since, words: 8 } } }));
    tellFamily(told({ companions: { "pal-fox": { since, words: 40 } } }));
    coverForm("pal-fox", 2);
    expect(world.soulWorld().grown["pal-fox"]).toBe(2);
    // Still to be watched: nothing was said of it yet.
    expect(ripePets()).toHaveLength(1);
    coverForm("pal-fox", null);
    expect(formOf("pal-fox")).toBe(0);
    expect(world.soulWorld().grown["pal-fox"]).toBe(0);
    // And on the next visit too, from the first frame.
    const next = await fresh();
    expect(next.formOf("pal-fox")).toBe(0);
    expect(next.world.soulWorld().grown["pal-fox"]).toBe(0);
    expect(next.ripePets()).toHaveLength(1);
  });

  it("evolves who she is wearing first", async () => {
    const { tellFamily, ripePets } = await fresh();
    const since = Date.now(), all = (words: number) => told({ companions: { "pal-bat": { since, words }, "pal-fox": { since, words } } });
    tellFamily(all(0));
    tellFamily(all(9));
    expect(ripePets(undefined, ["pal-fox"]).map(one => one.id)).toEqual(["pal-fox", "pal-bat"]);
  });

  it("is news once on a day worth keeping", async () => {
    const { tellFamily, familyNews, heardNews } = await fresh();
    const since = Date.now() - 4 * DAY;
    tellFamily(told({ companions: { "pal-fox": { since, words: 99 }, "pal-bat": { since, words: 501 } } }));
    // Day seven, told on day seven.
    const seventh = since + 6 * DAY;
    const day = familyNews(["pal-bat"], seventh)!;
    expect(day).toMatchObject({ kind: "day", id: "pal-bat", day: 7 });
    heardNews(day, seventh);
    expect(familyNews(["pal-bat"], seventh)).toMatchObject({ kind: "day", id: "pal-fox" });
  });

  it("keeps nothing that is not a family", async () => {
    window.localStorage.setItem("exchange-notes:yumi-family", JSON.stringify({ companions: { "pal-fox": { since: "x" } }, friends: ["beret+croissant", 7, "<b>"], seen: 3 }));
    const { getFamily } = await fresh();
    expect(getFamily()).toMatchObject({ companions: {}, friends: ["beret+croissant"], seen: {} });
  });
});

describe("a friendship seen", () => {
  it("is found once, kept at once, and told to the account", async () => {
    vi.useFakeTimers();
    wallet.meet.mockResolvedValue(["beret+croissant"]);
    const { metFriends, onFriendsFound, getFamily } = await fresh();
    const heard: string[] = [];
    onFriendsFound(id => heard.push(id));
    expect(metFriends("beret+croissant")).toBe(true);
    expect(metFriends("beret+croissant")).toBe(false);
    expect(metFriends("not a pair")).toBe(false);
    expect(heard).toEqual(["beret+croissant"]);
    expect(getFamily().unsent).toEqual(["beret+croissant"]);
    await vi.advanceTimersByTimeAsync(3_000);
    vi.useRealTimers();
    await waitFor(() => expect(getFamily().unsent).toEqual([]));
    expect(wallet.meet).toHaveBeenCalledExactlyOnceWith(["beret+croissant"]);
  });

  it("is not lost to no signal, nor to an answer that did not know it", async () => {
    wallet.meet.mockRejectedValue(new Error("offline"));
    const first = await fresh();
    first.metFriends("beret+croissant");
    first.tellFamily(told({ friends: ["bagel+bagel-orbit-earrings"] }));
    expect(first.getFamily().friends).toEqual(["bagel+bagel-orbit-earrings", "beret+croissant"]);
    const next = await fresh();
    expect(next.getFamily().unsent).toEqual(["beret+croissant"]);
  });
});
