import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import WordCardBook from "@/components/vocabulary/WordCardBook";
import english from "@/lib/i18n/en";
import type { VocabularyItem } from "@/lib/types/app";
import { BOOK_OPEN, BOOK_PAGES, bookKeyframes, cardColour, pageAngle, pageLift, pageShade, wordSize } from "@/lib/vocabulary/cardBook";

/*
 * The library's word cards as a fanned book (Chi, 2026-11-29: 扇形翻頁書,
 * 彩色卡＋大字排版, 慣性＋吸附, 點卡翻到背面, 翻頁聲, 手機傾斜微轉).
 */

vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => undefined }));

const word = (id: string, text: string, translation: string, category: VocabularyItem["category"] = "objects") => ({
  id, word: text, translation, word_language: "en", translation_language: "zh-TW", texts: {}, examples: {},
  example_sentence: `The ${text} was here.`, translated_example: null, category, status: "learning",
} as unknown as VocabularyItem);

const items = [word("a", "harbour", "港口"), word("b", "gentle", "溫柔的", "other"), word("c", "coordinate", "協調", "actions")];

describe("the book's shape", () => {
  it("lays the current page flat, fans the next ones behind it and the turned ones open on the left", () => {
    expect(pageAngle(0)).toBe(0);
    expect(pageAngle(1)).toBeGreaterThan(0);
    expect(pageAngle(2)).toBeGreaterThan(pageAngle(1));
    // The last page turned stands at the opening angle, given the long way round.
    expect(((pageAngle(-1) % 360) + 360) % 360).toBeCloseTo(BOOK_OPEN);
    expect(pageAngle(-2)).toBeLessThan(pageAngle(-1));
  });

  it("turns a page over the front of the book, never back under the next one", () => {
    // Mid-turn the page swings toward the reader (negative angles) and passes edge-on at -90°.
    expect(pageAngle(-0.25)).toBeLessThan(0);
    expect(pageAngle(-0.39)).toBeLessThan(-80);
    expect(pageAngle(-0.39)).toBeGreaterThan(-100);
    // It lifts off the stack only while it turns.
    expect(pageLift(0)).toBe(0);
    expect(pageLift(-0.5)).toBeGreaterThan(0);
    expect(pageLift(-1)).toBe(0);
    expect(pageShade(0)).toBe(0);
    expect(pageShade(3)).toBeGreaterThan(pageShade(1));
  });

  it("writes one turn and one shadow for each of the nine pages", () => {
    const css = bookKeyframes();
    for (let k = 0; k < BOOK_PAGES; k += 1) {
      expect(css).toContain(`@keyframes word-book-page-${k}{`);
      expect(css).toContain(`@keyframes word-book-shade-${k}{`);
    }
    expect(css).toContain("0.000%{transform:rotateY(36.00deg)");
  });

  it("gives a word the same paper every time, from its kind's family", () => {
    expect(cardColour("people", "x")).toEqual(cardColour("people", "x"));
    expect(cardColour("actions", "x").paper).not.toBe(cardColour("people", "x").paper);
    expect(cardColour(null, "x").ink).toBe("#121214");
    expect(wordSize("cat")).toBe("huge");
    expect(wordSize("antidisestablishmentarian")).toBe("small");
    expect(wordSize("圖書館")).toBe("huge");
  });
});

describe("the book on the page", () => {
  const book = () => render(
    <WordCardBook items={items} copy={english.home.todayWord} vocabularyCopy={english.vocabulary} learningLanguage="en" supportLanguage="zh-TW" />,
  );

  it("holds nine pages, only the current one reachable", () => {
    const { container } = book();
    const pages = container.querySelectorAll("[inert], [data-current]");
    expect(pages).toHaveLength(BOOK_PAGES);
    const current = container.querySelector("[data-current]")!;
    expect(current.hasAttribute("inert")).toBe(false);
    expect(within(current as HTMLElement).getAllByRole("heading", { name: "harbour" })).toHaveLength(1);
    expect(container.querySelector("[aria-live]")!.textContent).toBe("01 / 03");
  });

  it("turns the current card over with a tap, and back with another", () => {
    const { container } = book();
    const current = container.querySelector<HTMLElement>("[data-current]")!;
    const leaf = () => current.querySelector<HTMLElement>("[data-flipped]")!;
    expect(leaf().dataset.flipped).toBe("false");
    fireEvent.click(current.querySelector("h3")!);
    expect(leaf().dataset.flipped).toBe("true");
    // The back is the meaning and the example.
    expect(current.querySelector('[data-face="back"] p[lang="zh-TW"]')!.textContent).toBe("港口");
    expect(within(current).getByText("The harbour was here.")).toBeInTheDocument();
    fireEvent.click(current.querySelector("h3")!);
    expect(leaf().dataset.flipped).toBe("false");
  });

  it("does not turn the card over when its keys are pressed", () => {
    const { container } = book();
    const current = container.querySelector<HTMLElement>("[data-current]")!;
    fireEvent.click(within(current).getByRole("button", { name: /English: harbour/ }));
    expect(current.querySelector<HTMLElement>("[data-flipped]")!.dataset.flipped).toBe("false");
  });

  it("says how to use it", () => {
    book();
    expect(screen.getByText(english.home.todayWord.bookHint)).toBeInTheDocument();
  });
});
