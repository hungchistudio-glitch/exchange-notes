import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { JOURNEY_GIFT, JOURNEY_GIFT_PIECE } from "@/lib/journey/gift";
import { doneWasShown, getJourney, getJustDone, giftOpened, heardJourney, resetJourneyForTests, worthAsking } from "@/lib/journey/journey";
import { JOURNEY_STEPS, seenOn } from "@/lib/journey/steps";
import { SHOP_ITEMS, cleanOutfit, itemsFor, onSale, shopItem } from "@/lib/shop/catalog";
import { createPreviewWallet } from "@/lib/shop/wallet";
import { buildThumbnailObject, buildableIds } from "@/lib/yumi3d/outfit";
import { AWAY_DAYS, forgetAway, noteLastOpened, resetAwayForTests } from "@/lib/review/away";

/* The first seven days with Yumi (Chi, 2026-12-21), and the days away. */

const dir = join(process.cwd(), "supabase", "migrations");
const sql = readFileSync(join(dir, readdirSync(dir).find((name) => name.endsWith("_first_seven_days.sql"))!), "utf8");

beforeEach(() => { window.localStorage.clear(); window.sessionStorage.clear(); resetJourneyForTests(); resetAwayForTests(); });
afterEach(() => { window.localStorage.clear(); window.sessionStorage.clear(); });

describe("the seven steps", () => {
  it("are the database's, in the same order", () => {
    const list = sql.match(/select array\[([^\]]+)\]::text\[\]/)![1].split(",").map((step) => step.trim().replaceAll("'", ""));
    expect(list).toEqual([...JOURNEY_STEPS]);
    for (const step of JOURNEY_STEPS) expect(sql, step).toContain(`when '${step}' then`);
  });

  it("knows the two pages that count by being looked at", () => {
    expect(seenOn("/discover")).toBe("news");
    expect(seenOn("/shop")).toBe("egg");
    expect(seenOn("/shopping")).toBeNull();
    expect(seenOn("/home")).toBeNull();
  });
});

describe("how far it has come", () => {
  const answer = (over: object) => ({ eligible: true, done: 1, today: null, finished: false, opened: false, justDone: false, ...over });

  it("is not asked about again by a reader it is not for", () => {
    expect(worthAsking("2026-12-21")).toBe(true);
    heardJourney({ eligible: false }, "2026-12-21");
    expect(getJourney()).toBeNull();
    expect(worthAsking("2027-01-01")).toBe(false);
    resetJourneyForTests();
    expect(worthAsking("2027-01-01")).toBe(false);
  });

  it("rests once today's is done, and is asked again the next day", () => {
    heardJourney(answer({ justDone: true }), "2026-12-21");
    expect(getJustDone()).toBe(1);
    doneWasShown();
    expect(getJustDone()).toBeNull();
    expect(worthAsking("2026-12-21")).toBe(false);
    expect(worthAsking("2026-12-22")).toBe(true);
    heardJourney(answer({ today: "review" }), "2026-12-22");
    expect(worthAsking("2026-12-22")).toBe(true);
  });

  it("ends when the gift has been opened, on this device too", () => {
    heardJourney(answer({ done: 7, finished: true }), "2026-12-27");
    expect(getJourney()).toMatchObject({ finished: true, opened: false });
    giftOpened();
    resetJourneyForTests();
    expect(getJourney()).toMatchObject({ done: 7, opened: true });
    expect(worthAsking("2027-02-01")).toBe(false);
  });

  it("makes nothing of an answer it cannot read", () => {
    for (const bad of [null, "x", {}, { eligible: true, done: "many" }]) heardJourney(bad, "2026-12-21");
    expect(getJourney()).toBeNull();
    expect(worthAsking("2026-12-21")).toBe(true);
  });
});

describe("Yumi's gift", () => {
  it("is worn and kept like any piece, and never sold or drawn from a chest", async () => {
    expect(shopItem(JOURNEY_GIFT)).toMatchObject({ slot: "necklace" });
    expect(onSale(JOURNEY_GIFT)).toBe(false);
    expect(SHOP_ITEMS.some((item) => item.id === JOURNEY_GIFT)).toBe(false);
    expect(cleanOutfit({ necklace: JOURNEY_GIFT })).toEqual({ necklace: JOURNEY_GIFT });
    expect(itemsFor("owned", "all", new Set([JOURNEY_GIFT])).map((item) => item.id)).toEqual([JOURNEY_GIFT]);
    await expect(createPreviewWallet(9999).buy(JOURNEY_GIFT)).rejects.toThrow("Unknown item.");
    expect(sql).toMatch(new RegExp(`\\('${JOURNEY_GIFT}', 'necklace', ${JOURNEY_GIFT_PIECE.price}, false, true, 'journey', false\\)`));
  });

  it("has seven names, seven lines, a picture, and seven lights", () => {
    expect(new Set(Object.values(JOURNEY_GIFT_PIECE.names)).size).toBe(7);
    expect(new Set(Object.values(JOURNEY_GIFT_PIECE.intro)).size).toBe(7);
    expect(existsSync(join(process.cwd(), "public", "shop-thumbs", `${JOURNEY_GIFT}.webp`))).toBe(true);
    expect(buildableIds()).toContain(JOURNEY_GIFT);
    let beads = 0;
    buildThumbnailObject(JOURNEY_GIFT)!.traverse((object) => {
      if ((object.userData.life as { kind: string }[] | undefined)?.some((mark) => mark.kind === "breathe")) beads += 1;
    });
    expect(beads).toBe(7);
  });
});

describe("days away", () => {
  const now = Date.parse("2026-12-21T12:00:00Z");
  const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();
  const kept = () => window.sessionStorage.getItem("exchange-notes:away");

  it("is a return only after some days, and stays one while the visit lasts", () => {
    noteLastOpened(ago(AWAY_DAYS - 1), now);
    noteLastOpened(null, now);
    expect(kept()).toBeNull();
    noteLastOpened(ago(12), now);
    expect(kept()).toBe("12");
    // Stamped anew behind her: read again, it changes nothing.
    noteLastOpened(ago(0), now);
    expect(kept()).toBe("12");
    forgetAway();
    expect(kept()).toBeNull();
  });
});
