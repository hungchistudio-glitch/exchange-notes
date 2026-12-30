import { describe, expect, it } from "vitest";

import { englishForms } from "@/lib/lexicon/englishForms";

/*
 * What a dictionary may list a typed English word under (2026-12-29). Only
 * guesses: one counts when a dictionary has it, so what matters is that the
 * right one is among them and that a wrong one says what it would have to be.
 */

const forms = (word: string) => englishForms(word).map(({ form }) => form);

/** Under which kind of word this guess holds; undefined for any. */
const kindOf = (word: string, form: string) => englishForms(word).find((guess) => guess.form === form)?.only;

describe("the dictionary form of an English word", () => {
  it.each([
    ["went", "go"], ["gone", "go"], ["made", "make"], ["thought", "think"], ["lying", "lie"],
    ["children", "child"], ["feet", "foot"], ["knives", "knife"], ["analyses", "analysis"], ["cacti", "cactus"],
    ["better", "good"], ["worst", "bad"],
  ])("knows the irregular %s", (typed, form) => {
    expect(forms(typed)).toContain(form);
  });

  it.each([
    ["overtaken", "overtake"], ["rewound", "rewind"], ["misheard", "mishear"], ["withdrew", "withdraw"],
    ["foreseen", "foresee"], ["understood", "understand"], ["misunderstood", "misunderstand"], ["became", "become"],
  ])("finds the irregular verb inside %s", (typed, form) => {
    expect(forms(typed)).toContain(form);
    expect(kindOf(typed, form)).toBe("verb");
  });

  it.each([
    ["berries", "berry"], ["boxes", "box"], ["tomatoes", "tomato"], ["movies", "movie"], ["teacher's", "teacher"],
    ["policewomen", "policewoman"], ["stepchildren", "stepchild"], ["larvae", "larva"], ["syllabi", "syllabus"],
    ["stadia", "stadium"],
    ["stopped", "stop"], ["hoping", "hope"], ["hopping", "hop"], ["arriving", "arrive"], ["carried", "carry"],
    ["panicking", "panic"], ["happier", "happy"], ["biggest", "big"], ["nicer", "nice"],
  ])("undoes the ending of %s", (typed, form) => {
    expect(forms(typed)).toContain(form);
  });

  it("asks for the likelier word first", () => {
    // Two words could have made each of these, and only one is what was read.
    expect(forms("uses")[0]).toBe("use");
    expect(forms("saves")[0]).toBe("save");
    expect(forms("ranging")).not.toContain("ring");
    expect(forms("ranging")).toContain("range");
  });

  it("says when a guess only holds for one kind of word", () => {
    expect(kindOf("parked", "park")).toBe("verb");
    expect(kindOf("older", "old")).toBe("adjective");
    expect(kindOf("dogs", "dog")).toBeUndefined();
  });

  it("leaves alone what only looks like a form", () => {
    expect(englishForms("mini")).toEqual([]);
    expect(englishForms("is").map(({ form }) => form)).toEqual(["be"]);
    expect(forms("willing")).not.toContain("will");
    expect(forms("canned")).not.toContain("can");
  });

  it.each([
    ["colours", "color"], ["organised", "organize"], ["realisation", "realization"], ["recognisable", "recognizable"],
    ["analysed", "analyze"], ["centre", "center"], ["catalogue", "catalog"], ["defence", "defense"],
    ["travelling", "travel"], ["skilful", "skillful"], ["programmes", "program"], ["paediatric", "pediatric"],
    ["manoeuvre", "maneuver"], ["diarrhoea", "diarrhea"], ["aeroplanes", "airplane"], ["moult", "molt"],
    ["artefact", "artifact"],
  ])("leads the British %s to the American spelling", (typed, form) => {
    expect(forms(typed)).toContain(form);
  });

  it("does not respell a word that both write so", () => {
    expect(forms("vogue")).not.toContain("vog");
    expect(forms("shoes")).not.toContain("shes");
  });

  it("looks at the words of a phrase, and at its hyphens", () => {
    expect(forms("credit cards")).toContain("credit card");
    expect(forms("gave up")).toContain("give up");
    expect(forms("part time")).toContain("part-time");
    expect(forms("part-time")).toContain("part time");
  });
});
