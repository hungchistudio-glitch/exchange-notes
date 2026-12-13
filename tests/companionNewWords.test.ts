import { describe, expect, it, vi } from "vitest";

/* 寵物帶新字來 (Chi, 2026-12-11): the words a companion brings, from the
   built-in dictionary marked by hand (lib/vocabulary/coreLexiconLevels.ts),
   harder as it grows (lib/shop/petWordLevels.ts). */

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: auth.user } }) } }) }));

describe("the dictionary's levels", () => {
  it("mark every entry, in the dictionary's order", async () => {
    const { CORE_LEXICON_SIZE, coreWords } = await import("@/lib/vocabulary/coreLexicon");
    const { CORE_LEVELS_MARKED, coreLevelAt } = await import("@/lib/vocabulary/coreLexiconLevels");
    expect(CORE_LEVELS_MARKED).toBe(CORE_LEXICON_SIZE);
    const at = (en: string) => coreLevelAt(coreWords().findIndex(word => word.forms.en[0] === en));
    // A few that would show a slipped line at once.
    expect(at("good")).toBe("A1");
    expect(at("huge")).toBe("A2");
    expect(at("complicated")).toBe("B1");
    expect(at("despite")).toBe("B2");
    expect(at("itinerary")).toBe("B2");
    expect(at("algorithm")).toBe("C1");
    expect(at("disco ball")).toBe("B2");
  });
});

describe("the words it brings", () => {
  it("are of its form: A2–B1 a baby, B1 young, B1–B2 grown, B2 from then on", async () => {
    const { wordsToBring } = await import("@/lib/shop/companionNewWords");
    const levels = (stage: 0 | 1 | 2 | 3 | 4) => new Set(wordsToBring({ learning: "es", support: "zh-TW", stage, count: 24, seed: `s${stage}` }).map(word => word.level));
    for (const level of levels(0)) expect(["A2", "B1"]).toContain(level);
    expect([...levels(1)]).toEqual(["B1"]);
    for (const level of levels(2)) expect(["B1", "B2"]).toContain(level);
    expect([...levels(3)]).toEqual(["B2"]);
    expect([...levels(4)]).toEqual(["B2"]);
  });

  it("are in the language learned, with its meaning, and never written the same in both", async () => {
    const { wordsToBring } = await import("@/lib/shop/companionNewWords");
    const words = wordsToBring({ learning: "fr", support: "it", stage: 1, count: 24, random: () => 0.5 });
    expect(words).toHaveLength(24);
    for (const word of words) {
      expect(word.termLanguage).toBe("fr");
      expect(word.translationLanguage).toBe("it");
      expect(word.term && word.translation).toBeTruthy();
      expect(word.term.toLowerCase()).not.toBe(word.translation.toLowerCase());
    }
    expect(new Set(words.map(word => word.term)).size).toBe(24);
    expect(wordsToBring({ learning: "fr", support: "fr", stage: 0, count: 5 })).toEqual([]);
  });

  it("are the same for the same seed: its wish is one word all day, on every phone", async () => {
    const { wordsToBring } = await import("@/lib/shop/companionNewWords");
    const ask = (seed: string) => wordsToBring({ learning: "ja", support: "en", stage: 0, count: 6, seed }).map(word => word.term);
    expect(ask("2026-12-11:pal-fox:ja")).toEqual(ask("2026-12-11:pal-fox:ja"));
    expect(ask("2026-12-11:pal-fox:ja")).not.toEqual(ask("2026-12-12:pal-fox:ja"));
  });

  it("are only for a signed-in reader, and only asked for properly", async () => {
    const { GET } = await import("@/app/api/companion-words/route");
    const ask = (query: string) => GET(new Request(`http://app.test/api/companion-words?${query}`));
    auth.user = null;
    expect((await ask("learning=es&support=en&stage=0")).status).toBe(401);
    auth.user = { id: "me" };
    expect((await ask("learning=xx&support=en&stage=0")).status).toBe(400);
    expect((await ask("learning=es&support=en&stage=5")).status).toBe(400);
    const response = await ask("learning=es&support=en&stage=4&count=99");
    expect(response.status).toBe(200);
    const { words } = await response.json() as { words: { level: string }[] };
    expect(words).toHaveLength(24);
    expect(words.every(word => word.level === "B2")).toBe(true);
  });
});
