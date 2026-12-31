import { describe, expect, it } from "vitest";

import type { VocabularyItem } from "@/lib/types/app";
import {
  BANDS_FROM,
  FIRST_PLACES,
  MAX_TILES,
  buildWordSculpture,
  idUnit,
  matchesGroup,
  partOf,
  tileLabel,
  type SculptureGrouping,
  type SculpturePlace,
} from "@/lib/vocabulary/wordSculpture";
import { YUMI_SHAPE } from "@/lib/yumi3d/wordSculpture";

/* =========================================================
   Word Yumi's layout (2026-11-28: 詞語雕塑; 2026-12-31: whole from the first
   word on, and every word on her). The same library draws the same Yumi;
   a new word moves no other while the words are few, and later nothing else
   until a column or a block fills; filtering only dims.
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

type Sculpture = ReturnType<typeof buildWordSculpture>;
const build = (items: VocabularyItem[], grouping = none, include?: string) => buildWordSculpture(items, "en", grouping, YUMI_SHAPE, include);
const at = (place: SculpturePlace) => `${place.part}:${place.position.map((v) => v.toFixed(5)).join(",")}`;
const places = (sculpture: Sculpture) => new Map(sculpture.tiles.map((tile) => [tile.id, at(tile)]));
const skin = (sculpture: Sculpture) => [...sculpture.tiles, ...sculpture.blanks];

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
    for (const count of [20, 120]) {
      const words = library(count);
      expect(places(build([...words].reverse()))).toEqual(places(build(words)));
    }
  });

  it("gives every place to one word at most, at every size", () => {
    for (const count of [0, 1, 26, 47, 48, 93, 300, 1018]) {
      const sculpture = build(library(count));
      expect(sculpture.tiles).toHaveLength(count);
      expect(new Set(skin(sculpture).map(at)).size).toBe(count + sculpture.blanks.length);
    }
  });
});

describe("she is whole from the first word on", () => {
  it("has the same hundred places under every few words, and a word lights one of them", () => {
    const whole = new Set(skin(build([])).map(at));
    expect(whole.size).toBe(FIRST_PLACES);
    for (const count of [1, 5, 26, BANDS_FROM - 1]) {
      const sculpture = build(library(count));
      expect(sculpture.blanks).toHaveLength(FIRST_PLACES - count);
      expect(new Set(skin(sculpture).map(at))).toEqual(whole);
    }
  });

  it("makes the first word kept her pupil, in the middle of her eye", () => {
    const [first] = build(library(1)).tiles;
    expect(first.part).toBe("O");
    expect(first.position[0]).toBeCloseTo(YUMI_SHAPE.eyeCentre[0]);
    expect(first.position[1]).toBeCloseTo(YUMI_SHAPE.eyeCentre[1]);
    expect(first.position[2]).toBeGreaterThan(YUMI_SHAPE.eyeCentre[2]);
  });

  it("stands her few words all over her", () => {
    const parts = build(library(26)).tiles.map((tile) => tile.part);
    expect(parts.filter((part) => part === "U").length).toBeGreaterThan(10);
    expect(parts.filter((part) => part === "O").length).toBeGreaterThan(3);
    // Not in one stretch of the body: its left, its top and its bottom each have some.
    const body = build(library(26)).tiles.filter((tile) => tile.part === "U");
    for (const there of [body.some((t) => t.position[0] < -1), body.some((t) => t.position[1] > 1), body.some((t) => t.position[1] < -1)]) expect(there).toBe(true);
  });

  it("stays closed with a thousand: hardly a place is blank, and no card is a sliver", () => {
    for (const count of [180, 500, 1018, MAX_TILES]) {
      const sculpture = build(library(count));
      expect(sculpture.blanks.length / skin(sculpture).length, `${count} words`).toBeLessThan(0.16);
      for (const place of skin(sculpture)) {
        expect(place.width / place.height).toBeGreaterThan(1.8);
        expect(place.width / place.height).toBeLessThan(4);
      }
    }
  });

  it("stays closed with very many small collections", () => {
    const words = library(120);
    const collections = Array.from({ length: 40 }, (_, n) => ({ key: `c${n}`, name: `C${n}`, itemIds: [id(n * 3), id(n * 3 + 1), id(n * 3 + 2)] }));
    const sculpture = build(words, { collections, categoryNames: KINDS });
    expect(sculpture.shown).toBe(120);
    expect(sculpture.blanks.length).toBeLessThan(120);
  });
});

describe("saving a word", () => {
  /* Each size is built once, for every test. */
  const words = library(201);
  const built = new Map<number, Sculpture>();
  const sculptureOf = (count: number) => {
    if (!built.has(count)) built.set(count, build(words.slice(0, count)));
    return built.get(count)!;
  };

  /** Cards other than the new one that are not where they were. */
  const movedBy = (count: number) => {
    const before = sculptureOf(count);
    const after = sculptureOf(count + 1);
    const now = places(after);
    let moved = 0;
    for (const [key, place] of places(before)) if (now.get(key) !== place) moved += 1;
    const added = after.tiles.find((tile) => tile.id === id(count))!;
    const run = before.tiles.filter((tile) => tile.part === "U" && tile.group === added.group).length;
    return { moved, before, after, added, run };
  };

  it("moves no other word while the words are few", () => {
    for (let count = 0; count < BANDS_FROM - 1; count += 1) expect(movedBy(count).moved, `saving word ${count + 1}`).toBe(0);
  });

  it("in bands, moves nothing else while its place is free", () => {
    let checked = 0;
    for (let count = BANDS_FROM; count < 200; count += 1) {
      const { moved, before, after, added, run } = movedBy(count);
      const sameBody = before.body.rows === after.body.rows && before.body.columns === after.body.columns;
      if (added.part === "U" && sameBody && run % before.body.rows !== 0) {
        expect(moved, `saving word ${count + 1}`).toBe(0);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("on the eye and the rod, takes the next place without moving the others", () => {
    let checked = 0;
    for (let count = BANDS_FROM; count < 200; count += 1) {
      const { before, after, added } = movedBy(count);
      if (added.part === "U") continue;
      // While the rod is lent body words, a word of its own sends one back (by design).
      if (added.part === "I" && before.tiles.filter((tile) => partOf(tile.id) === "I").length < 4) continue;
      const of = (sculpture: Sculpture) => sculpture.tiles.filter((tile) => tile.part === added.part);
      const room = (sculpture: Sculpture) => skin(sculpture).filter((place) => place.part === added.part).length;
      if (room(before) !== room(after)) continue;
      const placeOf = new Map(of(after).map((tile) => [tile.id, tile.position.join()]));
      for (const tile of of(before)) expect(placeOf.get(tile.id)).toBe(tile.position.join());
      checked += 1;
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe("every word is on her", () => {
  it("up to MAX_TILES, which is more than any library there is", () => {
    const sculpture = build(library(1018));
    expect([sculpture.shown, sculpture.total]).toEqual([1018, 1018]);
    expect(MAX_TILES).toBeGreaterThanOrEqual(2000);
  });

  it("and past it the words ever reviewed go first, then the newest, and it says how many there are", () => {
    const words = library(MAX_TILES + 40);
    words[3] = word(3, { last_reviewed_at: "2026-02-01T00:00:00Z" } as Partial<VocabularyItem>);
    const sculpture = build(words);
    expect([sculpture.shown, sculpture.total]).toEqual([MAX_TILES, MAX_TILES + 40]);
    const shown = new Set(sculpture.tiles.map((tile) => tile.id));
    expect([shown.has(id(0)), shown.has(id(3)), shown.has(id(MAX_TILES + 39))]).toEqual([false, true, true]);
  });

  it("brings a word chosen in the list onto the stage", () => {
    const sculpture = build(library(MAX_TILES + 40), none, id(0));
    expect(sculpture.shown).toBe(MAX_TILES);
    expect(sculpture.tiles.some((tile) => tile.id === id(0))).toBe(true);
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
    const sculpture = build(words, grouping);
    const group = new Map(sculpture.tiles.map((tile) => [tile.id, tile.group]));
    expect(group.get(id(3))).toBe("c:trip");
    expect(group.get(id(4))).toBe("c:kitchen");
    expect(group.get(id(5))).toBe("k:objects");
    expect(sculpture.groups.map((entry) => entry.key).slice(0, 2)).toEqual(["c:trip", "c:kitchen"]);
  });

  it("lies in bands from BANDS_FROM words on, and says so", () => {
    expect(build(words.slice(0, BANDS_FROM - 1), grouping).banded).toBe(false);
    const sculpture = build(words, grouping);
    expect(sculpture.banded).toBe(true);
    // Along the body, a group is never met again once it has ended.
    const angle = ([x, y]: readonly number[]) => (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2);
    const along = sculpture.tiles.filter((tile) => tile.part === "U").sort((a, b) => angle(a.position) - angle(b.position)).map((tile) => tile.group);
    expect(along.filter((group, n) => group !== along[n - 1])).toHaveLength(new Set(along).size);
  });

  it("filters by membership, a kind takes every word of it, and nothing re-lays", () => {
    expect(matchesGroup(words[3], "c:kitchen", grouping)).toBe(true);
    expect(matchesGroup(words[3], "c:trip", grouping)).toBe(true);
    expect(matchesGroup(words[5], "c:trip", grouping)).toBe(false);
    expect(matchesGroup(words[1], "k:objects", grouping)).toBe(true);
    expect(matchesGroup(words[2], null, grouping)).toBe(true);
    // Choosing a filter is not an input to the layout at all.
    expect(places(build(words, grouping))).toEqual(places(build(words, grouping)));
  });
});

describe("a card's word", () => {
  it("is the word in the learning language, else its own word in its own language", () => {
    expect(tileLabel(word(1, { texts: { ja: "かさ" } } as Partial<VocabularyItem>), "ja")).toEqual({ label: "かさ", lang: "ja" });
    expect(tileLabel(word(1, { texts: { ja: "  " } } as Partial<VocabularyItem>), "ja")).toEqual({ label: "w1", lang: "en" });
  });
});
