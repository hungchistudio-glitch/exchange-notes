import { describe, expect, it } from "vitest";

import { sortBackHref } from "@/lib/navigation/cameFrom";
import { flightOf, followed, leanOf, letGo, PLACES, risen, speedOf, transformOf, turnOf, wayOut } from "@/lib/review/cardLean";
import { withSorts } from "@/lib/review/quickSort";
import { cardsLeft, deal, lookAgain, openSession, sortCard, takeBack, tally, type SortSession } from "@/lib/review/sortSession";
import type { VocabularyItem } from "@/lib/types/app";

/* The sums of quick sort (Chi, 2026-12-31: 快速分類): what a finger says of a card, and which cards come. */

const SIZE = { width: 340, height: 370 };

describe("a card under a finger", () => {
  it("is known to the right, to learn to the left, for later downwards", () => {
    expect(leanOf(60, 5, SIZE).as).toBe("known");
    expect(leanOf(-60, 5, SIZE).as).toBe("learn");
    expect(leanOf(20, 70, SIZE).as).toBe("later");
    // Upwards is nothing: it only leans the way it is also going.
    expect(leanOf(-30, -200, SIZE)).toMatchObject({ as: "learn" });
    expect(leanOf(-30, -200, SIZE).reach).toBeLessThan(1);
  });

  it("is sorted once it has been taken far enough, and goes back otherwise", () => {
    expect(letGo(100, 0, 0, 0, SIZE)).toBe("known");
    expect(letGo(-100, 0, 0, 0, SIZE)).toBe("learn");
    expect(letGo(0, 90, 0, 0, SIZE)).toBe("later");
    expect(letGo(70, 0, 0, 0, SIZE)).toBeNull();
    expect(letGo(0, -300, 0, -2, SIZE)).toBeNull();
  });

  it("is sorted by a flick, but not by a press that slipped nor when thrown back", () => {
    expect(letGo(40, 4, 0.6, 0, SIZE)).toBe("known");
    expect(letGo(-40, 4, -0.6, 0, SIZE)).toBe("learn");
    expect(letGo(3, 45, 0, 0.6, SIZE)).toBe("later");
    expect(letGo(12, 0, 2, 0, SIZE)).toBeNull();
    expect(letGo(120, 0, -0.9, 0, SIZE)).toBeNull();
  });

  it("measures how fast from the last moment only, and from a real stretch of it", () => {
    const trail = [{ x: 0, y: 0, t: 0 }, { x: 0, y: 0, t: 400 }, { x: 10, y: 0, t: 420 }, { x: 40, y: 8, t: 440 }];
    expect(speedOf(trail, 445)).toEqual({ vx: 1, vy: 0.2 });
    // Held still before it was let go.
    expect(speedOf(trail, 700)).toEqual({ vx: 0, vy: 0 });
    expect(speedOf([{ x: 0, y: 0, t: 440 }, { x: 9, y: 0, t: 441 }], 442)).toEqual({ vx: 0, vy: 0 });
  });

  it("follows the finger, turns about it, and is loath to go up", () => {
    expect([followed(80), followed(-80)]).toEqual([80, -28]);
    expect(turnOf(100, 340, 1)).toBeCloseTo(5);
    expect(turnOf(100, 340, -1)).toBeCloseTo(-5);
    expect(turnOf(2_000, 340, 1)).toBe(14);
  });

  it("lets the next card up as it goes, and leaves by the side it was sorted to", () => {
    expect(risen(1, 0)).toEqual(PLACES[1]);
    expect(risen(1, 1)).toEqual(PLACES[0]);
    expect(risen(2, 0.5).seen).toBeCloseTo(0.6);
    const key = { x: 2, y: 290 };
    expect(wayOut("known", SIZE, 390, key).x).toBeGreaterThan(390 / 2 + 340 / 2);
    expect(wayOut("learn", SIZE, 390, key).x).toBe(-wayOut("known", SIZE, 390, key).x);
    // Put aside, it goes small into its key.
    expect(transformOf(wayOut("later", SIZE, 390, key))).toBe("translate3d(2.00px, 290.00px, 0) rotate(0.000deg) scale(0.100)");
    // As fast as it was thrown, within reason.
    expect([flightOf(400, 0), flightOf(400, 1.6), flightOf(400, 9)]).toEqual([348, 250, 210]);
  });
});

const word = (id: string, over: Partial<VocabularyItem> = {}) =>
  ({ id, word: id, translation: "字", status: "new", review_count: 0, last_reviewed_at: null, created_at: `2026-12-${id.padStart(2, "0")}T00:00:00Z`, ...over }) as unknown as VocabularyItem;

/** The page's own loop: deal, sort, and read the library with what was said laid over it. */
function sitting(rows: VocabularyItem[]) {
  let session: SortSession = openSession();
  let now = 1_800_000_000_000;
  const seen = () => {
    const laid = withSorts(rows, session.sorts);
    session = deal(session, laid);
    return cardsLeft(session, laid);
  };
  return {
    left: () => seen().map(({ id }) => id),
    // Dealt first, as the page has it on the screen before a card can be sorted.
    sort: (as: "known" | "learn" | "later") => { const [card] = seen(); session = sortCard(session, card, as, now += 1_000); },
    takeBack: (id?: string) => { session = takeBack(session, now, id); },
    again: () => { session = lookAgain(session); },
    arrive: (...more: VocabularyItem[]) => { rows = [...more, ...rows]; },
    drop: (id: string) => { rows = rows.filter((row) => row.id !== id); },
    get now() { return session; },
  };
}

describe("one sitting", () => {
  it("deals the newest first, and each card once", () => {
    const it_ = sitting([word("1"), word("3"), word("2"), word("4", { review_count: 2 })]);
    expect(it_.left()).toEqual(["3", "2", "1"]);
    it_.sort("known");
    it_.sort("later");
    expect(it_.left()).toEqual(["1"]);
    it_.sort("learn");
    expect(it_.left()).toEqual([]);
    expect(tally(it_.now)).toEqual({ known: 1, learn: 1, later: 1 });
  });

  it("puts a word that arrives meanwhile at the end, not on top of the card in hand", () => {
    const it_ = sitting([word("1"), word("2")]);
    expect(it_.left()).toEqual(["2", "1"]);
    it_.arrive(word("9"));
    expect(it_.left()).toEqual(["2", "1", "9"]);
    // And one deleted elsewhere is simply gone.
    it_.drop("2");
    expect(it_.left()).toEqual(["1", "9"]);
  });

  it("takes back one after another, each on top again, said later than what it undoes", () => {
    const it_ = sitting([word("1"), word("2"), word("3")]);
    it_.sort("known");
    it_.sort("learn");
    const before = it_.now.at;
    it_.takeBack();
    expect(it_.left()).toEqual(["2", "1"]);
    expect(it_.now.back).toEqual({ id: "2", as: "learn" });
    expect(it_.now.sorts.get("2")).toEqual({ as: null, at: before + 1 });
    it_.takeBack();
    expect(it_.left()).toEqual(["3", "2", "1"]);
    it_.takeBack();
    expect(it_.left()).toEqual(["3", "2", "1"]);
    expect(tally(it_.now)).toEqual({ known: 0, learn: 0, later: 0 });
  });

  it("puts back the very one that could not be saved, whatever was sorted since", () => {
    const it_ = sitting([word("1"), word("2"), word("3")]);
    it_.sort("known");
    it_.sort("learn");
    it_.takeBack("3");
    expect(it_.left()).toEqual(["3", "1"]);
    expect(it_.now.done.map(({ id }) => id)).toEqual(["2"]);
  });

  it("goes once more through those put aside, longest ago first, and past each only once", () => {
    const it_ = sitting([word("1"), word("2"), word("3")]);
    it_.sort("later");
    it_.sort("known");
    it_.sort("later");
    it_.again();
    expect(it_.left()).toEqual(["3", "1"]);
    // Still not now: it has been looked at, and is not dealt again in this pass.
    it_.sort("later");
    expect(it_.left()).toEqual(["1"]);
    it_.sort("learn");
    expect(it_.left()).toEqual([]);
    it_.takeBack();
    expect(it_.now.sorts.get("1")?.as).toBe("later");
    expect(it_.left()).toEqual(["1"]);
  });
});

describe("the way back", () => {
  it("is the library, or the review page as it was opened", () => {
    expect(sortBackHref("vocabulary")).toBe("/vocabulary");
    expect(sortBackHref("review")).toBe("/review");
    expect(sortBackHref("review-vocabulary")).toBe("/review?from=vocabulary");
    expect(sortBackHref("https://elsewhere.example")).toBe("/review");
    expect(sortBackHref(null)).toBe("/review");
  });
});
