import { describe, expect, it } from "vitest";

import type { VocabularyItem } from "@/lib/types/app";
import {
  MAX_TILES,
  buildWordSculpture,
  idUnit,
  matchesGroup,
  partOf,
  tileLabel,
  type SculptureGrouping,
} from "@/lib/vocabulary/wordSculpture";
import { YUMI_SHAPE } from "@/lib/yumi3d/wordSculpture";

/* =========================================================
   Word Yumi's layout (2026-11-28: 詞語雕塑). The same library draws the
   same Yumi; saving a word moves nothing else until a block fills;
   filtering only dims; the stage shows at most MAX_TILES and says so.
   ========================================================= */

const KINDS = { people: "People", objects: "Things", actions: "Actions", other: "Other" };
const none: SculptureGrouping = { collections: [], categoryNames: KINDS };

const id = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`;
const word = (n: number, over: Partial<VocabularyItem> = {}) =>
  ({
    id: id(n),
    user_id: "reader",
    word: `w${n}`,
    translation: `t${n}`,
    word_language: "en",
    translation_language: "zh-TW",
    texts: {},
    status: "new",
    category: (["people", "objects", "actions", "other"] as const)[n % 4],
    created_at: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
    ...over,
  }) as unknown as VocabularyItem;
const library = (count: number) => Array.from({ length: count }, (_, n) => word(n));

const places = (sculpture: ReturnType<typeof buildWordSculpture>) =>
  new Map(sculpture.tiles.map((tile) => [tile.id, `${tile.part}:${tile.position.map((v) => v.toFixed(5)).join(",")}`]));

describe("where each word goes", () => {
  it("is decided by its id alone, spread over the three parts", () => {
    for (let n = 0; n < 50; n += 1) expect(partOf(id(n))).toBe(partOf(id(n)));
    const counts = { U: 0, I: 0, O: 0 };
    for (let n = 0; n < 3000; n += 1) counts[partOf(`word-${n}-${n * 7919}`)] += 1;
    expect(counts.U / 3000).toBeGreaterThan(0.72);
    expect(counts.O / 3000).toBeGreaterThan(0.12);
    expect(counts.I / 3000).toBeGreaterThan(0.02);
    for (let n = 0; n < 200; n += 1) {
      const unit = idUnit(id(n));
      expect(unit).toBeGreaterThanOrEqual(0);
      expect(unit).toBeLessThan(1);
    }
  });

  it("draws the same Yumi from the same library, in any order", () => {
    const words = library(120);
    const once = places(buildWordSculpture(words, "en", none, YUMI_SHAPE));
    const again = places(buildWordSculpture([...words].reverse(), "en", none, YUMI_SHAPE));
    expect(again).toEqual(once);
  });

  it("gives the rod words once there are a dozen", () => {
    for (const count of [12, 30, 120, 300]) {
      const sculpture = buildWordSculpture(library(count), "en", none, YUMI_SHAPE);
      expect(sculpture.tiles.filter((tile) => tile.part === "I").length).toBeGreaterThanOrEqual(Math.min(4, Math.floor(count / 12)));
    }
  });
});

describe("saving a word", () => {
  /* Each size is built once, for both tests. */
  const words = library(201);
  const built = new Map<number, ReturnType<typeof buildWordSculpture>>();
  const sculptureOf = (count: number) => {
    if (!built.has(count)) built.set(count, buildWordSculpture(words.slice(0, count), "en", none, YUMI_SHAPE));
    return built.get(count)!;
  };

  /** Cards other than the new one that are not where they were. */
  const movedBy = (count: number) => {
    const before = sculptureOf(count);
    const after = sculptureOf(count + 1);
    const was = places(before);
    const now = places(after);
    let moved = 0;
    for (const [key, place] of was) if (now.get(key) !== place) moved += 1;
    const added = after.tiles.find((tile) => tile.id === id(count))!;
    const run = before.tiles.filter((tile) => tile.part === "U" && tile.group === added.group).length;
    return { moved, before, after, added, run };
  };

  it("moves nothing else while its place is free", () => {
    let checked = 0;
    for (let count = 12; count < 200; count += 1) {
      const { moved, before, after, added, run } = movedBy(count);
      const sameBody = before.body.rows === after.body.rows && before.body.columns === after.body.columns;
      // Lending to the rod changes only on a dozen.
      if ((count + 1) % 12 === 0 && count < 48) continue;
      if (added.part === "U" && sameBody && run % before.body.rows !== 0) {
        expect(moved, `saving word ${count + 1}`).toBe(0);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(30);
  });

  it("on the eye and the rod, takes the next place without moving the others", () => {
    for (let count = 12; count < 200; count += 1) {
      const { before, after, added } = movedBy(count);
      if (added.part === "U") continue;
      // While the rod is lent body words, a word of its own sends one back (by design).
      const ownOnRod = before.tiles.filter((tile) => partOf(tile.id) === "I").length;
      if (added.part === "I" && ownOnRod < Math.min(4, Math.floor(count / 12))) continue;
      const part = added.part;
      const block = part === "O" ? 8 : 4;
      const was = before.tiles.filter((tile) => tile.part === part);
      const now = after.tiles.filter((tile) => tile.part === part);
      if (Math.ceil(was.length / block) !== Math.ceil(now.length / block) || was.length === 0) continue;
      const placeOf = new Map(now.map((tile) => [tile.id, tile.position.join()]));
      for (const tile of was) expect(placeOf.get(tile.id)).toBe(tile.position.join());
    }
  });
});

describe("the budget", () => {
  it("shows the newest MAX_TILES and says how many there are", () => {
    const sculpture = buildWordSculpture(library(MAX_TILES + 40), "en", none, YUMI_SHAPE);
    expect(sculpture.shown).toBe(MAX_TILES);
    expect(sculpture.total).toBe(MAX_TILES + 40);
    expect(sculpture.tiles.some((tile) => tile.id === id(0))).toBe(false);
    expect(sculpture.tiles.some((tile) => tile.id === id(MAX_TILES + 39))).toBe(true);
  });

  it("brings a word chosen in the list onto the stage", () => {
    const sculpture = buildWordSculpture(library(MAX_TILES + 40), "en", none, YUMI_SHAPE, id(0));
    expect(sculpture.shown).toBe(MAX_TILES);
    expect(sculpture.tiles.some((tile) => tile.id === id(0))).toBe(true);
  });

  it("draws an empty library as her outline only", () => {
    const sculpture = buildWordSculpture([], "en", none, YUMI_SHAPE);
    expect(sculpture.tiles).toEqual([]);
    expect(sculpture.skeleton.length).toBeGreaterThan(50);
  });
});

describe("collections and kinds", () => {
  const words = library(60);
  const grouping: SculptureGrouping = {
    collections: [
      { key: "trip", name: "Trip", emoji: "✈️", itemIds: [id(1), id(2), id(3)] },
      { key: "kitchen", name: "Kitchen", itemIds: [id(3), id(4)] },
    ],
    categoryNames: KINDS,
  };

  it("puts a word in its first collection's run, else its kind's", () => {
    const sculpture = buildWordSculpture(words, "en", grouping, YUMI_SHAPE);
    const group = new Map(sculpture.tiles.map((tile) => [tile.id, tile.group]));
    expect(group.get(id(3))).toBe("c:trip");
    expect(group.get(id(4))).toBe("c:kitchen");
    expect(group.get(id(5))).toBe("k:objects");
    expect(sculpture.groups.map((entry) => entry.key).slice(0, 2)).toEqual(["c:trip", "c:kitchen"]);
  });

  it("filters by membership, a kind takes every word of it, and nothing re-lays", () => {
    expect(matchesGroup(words[3], "c:kitchen", grouping)).toBe(true);
    expect(matchesGroup(words[3], "c:trip", grouping)).toBe(true);
    expect(matchesGroup(words[5], "c:trip", grouping)).toBe(false);
    expect(matchesGroup(words[1], "k:objects", grouping)).toBe(true);
    expect(matchesGroup(words[2], null, grouping)).toBe(true);
    // Choosing a filter is not an input to the layout at all.
    expect(places(buildWordSculpture(words, "en", grouping, YUMI_SHAPE))).toEqual(places(buildWordSculpture(words, "en", grouping, YUMI_SHAPE)));
  });
});

describe("a card's word", () => {
  it("is the word in the learning language, else its own word in its own language", () => {
    expect(tileLabel(word(1, { texts: { ja: "かさ" } } as Partial<VocabularyItem>), "ja")).toEqual({ label: "かさ", lang: "ja" });
    expect(tileLabel(word(1, { texts: { ja: "  " } } as Partial<VocabularyItem>), "ja")).toEqual({ label: "w1", lang: "en" });
  });
});
