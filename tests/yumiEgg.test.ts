import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { EGG_CLUES, EGG_VOICES, HATCHLING_ITEMS, eggClue, eggNeeds, eggShade } from "@/lib/shop/companionCollection";
import { LANGUAGE_CODES } from "@/lib/languages";

/* 孵化規則要以3進位為基準 (Chi, 2026-12-11). The page and the database say the
   same stairs and the same clues, each on its own side. */
const folder = join(process.cwd(), "supabase/migrations");
const rule = readFileSync(join(folder, readdirSync(folder).find(name => name.endsWith("_yumi_shop_seventh_egg.sql"))!), "utf8");
/** The clues as the database was last told them: the dragon's colour changed on 2026-12-16. */
const clues = readdirSync(folder).filter(name => name.endsWith(".sql")).sort().map(name => readFileSync(join(folder, name), "utf8"))
  .filter(sql => sql.includes("function private.yumi_egg_clue(p_item_id text) returns")).at(-1)!;

describe("an egg by threes", () => {
  it("takes 3 words, then 9, 27, and 81 for every one after", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(eggNeeds)).toEqual([3, 9, 27, 81, 81, 81, 81]);
    expect(rule).toContain("array[3, 9, 27, 81]");
  });

  it("holds one of seven, one for each language", () => {
    expect(HATCHLING_ITEMS).toHaveLength(LANGUAGE_CODES.length);
    expect(HATCHLING_ITEMS).toHaveLength(7);
  });

  it("lets its colour out after a third and its voice after two, never sooner", () => {
    for (const { id } of HATCHLING_ITEMS) {
      const clue = EGG_CLUES[id];
      for (const needed of [3, 9, 27, 81]) {
        const third = needed / 3;
        expect(eggClue(id, third - 1, needed)).toEqual({ tone: null, voice: null });
        expect(eggClue(id, third, needed)).toEqual({ tone: clue.tone, voice: null });
        expect(eggClue(id, third * 2 - 1, needed).voice).toBeNull();
        expect(eggClue(id, third * 2, needed)).toEqual(clue);
      }
    }
    expect([0, 0.2, 1 / 3, 2 / 3, 1].map(eggShade).map(shade => Number(shade.toFixed(2)))).toEqual([0, 0, 0.3, 0.65, 1]);
  });

  it("has a colour and a voice for each, as the database does", () => {
    expect(Object.keys(EGG_CLUES).sort()).toEqual(HATCHLING_ITEMS.map(({ id }) => id).sort());
    expect(Object.values(EGG_CLUES).map(({ voice }) => voice).sort()).toEqual([...EGG_VOICES].sort());
    expect(new Set(Object.values(EGG_CLUES).map(({ tone }) => tone)).size).toBe(7);
    const said = [...clues.matchAll(/\('(hatch-[a-z-]+)', '(#[0-9a-f]{6})', '([a-z]+)'\)/g)].map(([, id, tone, voice]) => [id, { tone, voice }]);
    expect(Object.fromEntries(said)).toEqual(EGG_CLUES);
  });
});
