import { describe, expect, it } from "vitest";

import type { ReviewWord } from "@/lib/review/getTodaysReview";
import { choicesFor, gradeOf, questionFor, sentenceOf } from "@/lib/review/question";
import { askedPart, spellingOf } from "@/lib/review/spelling";
import type { LanguageCode } from "@/lib/languages";

const word = (term: string, translation: string, termExample: string | null = null, termLanguage: LanguageCode = "en", extra: Partial<ReviewWord> = {}): ReviewWord => ({
  id: term, term, termLanguage, translation, translationLanguage: termLanguage === "zh-TW" ? "en" : "zh-TW", termExample, ...extra,
});

const library = [
  word("journey", "旅程", "It was a long journey home, but we sang all the way."),
  word("honest", "誠實的"), word("delicious", "美味的"), word("harbour", "港口"), word("window", "窗戶"), word("trip", "旅程"),
];
const pieces = (term: string, language: LanguageCode = "en", others: string[] = []) => {
  const made = spellingOf(term, language, others, "seed")!;
  return { ...made, asked: made.cells.filter((cell) => cell.asked).map((cell) => cell.text) };
};

describe("a word in capsules", () => {
  it("is all its letters and two that are not its own", () => {
    const { asked, tiles, wide } = pieces("journey");
    expect(asked.join("")).toBe("journey");
    expect(wide).toBe(false);
    expect(tiles).toHaveLength(9);
    const left = [...tiles];
    for (const letter of asked) left.splice(left.indexOf(letter), 1);
    expect(left).toHaveLength(2);
    expect(left.some((letter) => "journey".includes(letter))).toBe(false);
  });

  it("never lies in the order it goes in, and lies the same way each time it is drawn", () => {
    for (const term of ["bus", "at", "honest", "delicious", "旅行", "도서관"]) {
      const language = /[가-힯]/.test(term) ? "ko" : /[一-鿿]/.test(term) ? "zh-TW" : "en";
      const made = spellingOf(term, language, ["窗戶", "여행"], "a")!;
      expect(made.tiles.slice(0, term.length).join("")).not.toBe(term);
      expect(spellingOf(term, language, ["窗戶", "여행"], "a")).toEqual(made);
    }
  });

  it("puts an accented letter beside its bare one", () => {
    expect(pieces("étoile", "fr").tiles).toEqual(expect.arrayContaining(["é", "e"]));
    expect(pieces("niño", "es").tiles).toEqual(expect.arrayContaining(["ñ", "n"]));
    expect(pieces("señor", "es").tiles).toContain("n");
  });

  it("writes in what nobody should have to place", () => {
    const { cells } = pieces("l’eau", "fr");
    expect(cells.map(({ text, asked }) => (asked ? "_" : text)).join("")).toBe("_’___");
    expect(pieces("give up").cells[4]).toEqual({ text: " ", asked: false });
  });

  it("gives characters out of the reader's other words for company", () => {
    const { tiles } = pieces("旅行", "zh-TW", ["窗戶", "港口"]);
    expect(tiles).toHaveLength(6);
    expect(tiles.filter((tile) => "窗戶港口".includes(tile))).toHaveLength(4);
    /* In the word's own script: kana beside kanji would say which are strangers. */
    expect(pieces("経験", "ja", ["食べる", "ありがとう"]).tiles.every((tile) => /\p{Script=Han}/u.test(tile))).toBe(true);
    expect(pieces("猫", "ja").tiles.length).toBeGreaterThanOrEqual(5);
  });

  it("asks a long word in pieces and a phrase word by word, a dozen at most", () => {
    const long = pieces("counterintuitive");
    expect(long.wide).toBe(true);
    expect(long.asked.join("")).toBe("counterintuitive");
    expect(long.asked.length).toBeLessThanOrEqual(7);
    const phrase = pieces("get the hang of something", "en", ["window"]);
    expect(phrase.asked).toEqual(["get", "the", "hang", "of", "something"]);
    expect(phrase.tiles).toContain("window");
    expect(spellingOf("one two three four five six seven eight nine ten eleven twelve thirteen", "en", [], "s")).toBeNull();
    expect(spellingOf("…", "en", [], "s")).toBeNull();
  });

  it("leaves out the note in brackets and the second of two", () => {
    expect(askedPart("bank (river)")).toBe("bank");
    expect(askedPart("colour / color")).toBe("colour");
    expect(askedPart("  give   up ")).toBe("give up");
  });
});

describe("a word taken out of its sentence", () => {
  const gapped = (term: string, sentence: string, language: LanguageCode = "en") => {
    const found = sentenceOf(word(term, "…", sentence, language));
    return found && { text: found.sentence.map((part) => (part.gap ? "_" : part.text)).join(""), missing: found.missing };
  };

  it.each<[string, string, LanguageCode, string, string]>([
    ["journey", "It was a long journey home.", "en", "It was a long _ home.", "journey"],
    ["journey", "Two journeys, one road.", "en", "Two _, one road.", "journeys"],
    ["window", "Open the window; this window sticks.", "en", "Open the _; this _ sticks.", "window"],
    ["école", "Je vais à l’école.", "fr", "Je vais à l’_.", "école"],
    ["旅行", "我們去旅行。", "zh-TW", "我們去_。", "旅行"],
    ["猫", "猫がいる。", "ja", "_がいる。", "猫"],
    ["도서관", "도서관에서 책을 읽었어요.", "ko", "_에서 책을 읽었어요.", "도서관"],
    ["get the hang of something", "I got the hang of it; now get the hang of this.", "en", "I got the hang of it; now _ this.", "get the hang of"],
    ["take for granted", "We take for granted what we have.", "en", "We _ what we have.", "take for granted"],
  ])("%s in %s", (term, sentence, language, text, missing) => {
    expect(gapped(term, sentence, language)).toEqual({ text, missing });
  });

  it("does not give the first letter away by its capital, and keeps a name's own", () => {
    expect(gapped("honest", "Honest people sleep well.")).toEqual({ text: "_ people sleep well.", missing: "honest" });
    expect(gapped("Paris", "Paris is far.")).toEqual({ text: "_ is far.", missing: "Paris" });
  });

  it("is not asked where the word is not in it, or is all of it", () => {
    expect(gapped("run", "She ran home.")).toBeNull();
    expect(gapped("art", "He started early.")).toBeNull();
    expect(gapped("hello", "Hello!")).toBeNull();
    expect(gapped("obsequious", "too eager to please or obey")).toBeNull();
    expect(sentenceOf(word("journey", "旅程"))).toBeNull();
  });
});

describe("which of four it was", () => {
  it("is the word's meaning among three others, none of them right as well", () => {
    const choices = choicesFor(library[0], library, "s")!;
    expect(choices).toHaveLength(4);
    expect(choices.filter((choice) => choice.right)).toEqual([{ id: "journey", text: "旅程", right: true }]);
    /* "trip" is 旅程 too. */
    expect(choices.some((choice) => choice.id === "trip")).toBe(false);
    expect(new Set(choices.map((choice) => choice.text)).size).toBe(4);
  });

  it("needs three others in the same two languages", () => {
    expect(choicesFor(library[0], [...library.slice(0, 3), word("maison", "房子", null, "fr")], "s")).toBeNull();
  });
});

describe("the question a card asks", () => {
  const ask = (term: string, way: Parameters<typeof questionFor>[1], hears = true) => {
    const { question, instead } = questionFor(library.find((each) => each.term === term)!, way, library, hears);
    return [question.way, instead];
  };

  it("is the way chosen, or the nearest one it can be asked, and says why", () => {
    expect(ask("journey", "flip")).toEqual(["flip", undefined]);
    expect(ask("journey", "listen")).toEqual(["listen", undefined]);
    expect(ask("journey", "spell")).toEqual(["spell", undefined]);
    expect(ask("journey", "blank")).toEqual(["blank", undefined]);
    expect(ask("journey", "listen", false)).toEqual(["flip", "noVoice"]);
    expect(ask("honest", "blank")).toEqual(["spell", "noExample"]);
    const few = questionFor(library[0], "listen", library.slice(0, 2), true);
    expect([few.question.way, few.instead]).toEqual(["flip", "fewWords"]);
    const long = questionFor(word("a b c d e f g h i j k l m n", "很長"), "spell", [], true);
    expect([long.question.way, long.instead]).toEqual(["flip", "tooLong"]);
  });

  it("looks like good at once, hard in the end, and again when it was not known", () => {
    expect((["first", "later", "wrong", "shown"] as const).map(gradeOf)).toEqual(["good", "hard", "again", "again"]);
  });
});
