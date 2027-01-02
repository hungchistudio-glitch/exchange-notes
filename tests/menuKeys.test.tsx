import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import WordCardBook from "@/components/vocabulary/WordCardBook";
import useMenuKeys from "@/hooks/useMenuKeys";
import english from "@/lib/i18n/en";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   A menu that opens says so, and hears the keyboard

   The library's order, its wheel of cards and a conversation's options
   opened behind the focus and did nothing on Esc; two of them had no name
   (Chi, 2026-12-29).
   ========================================================= */

vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => undefined, askForPhonetics: () => {} }));

const press = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key });

function Harness({ onPick }: { onPick?: () => void }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useMenuKeys(menu, open, () => setOpen(false));
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Options</button>
      <input aria-label="Elsewhere" />
      {open && (
        <div ref={menu} role="menu" tabIndex={-1} aria-label="Options">
          {["One", "Two", "Three"].map((name) => (
            <button key={name} type="button" role="menuitem" onClick={() => { setOpen(false); onPick?.(); }}>{name}</button>
          ))}
        </div>
      )}
    </>
  );
}

function openHarness(onPick?: () => void) {
  render(<Harness onPick={onPick} />);
  const key = screen.getByRole("button", { name: "Options" });
  key.focus();
  fireEvent.click(key);
  return key;
}

afterEach(() => vi.useRealTimers());

describe("an open menu", () => {
  it("has the focus itself, so no item looks chosen before anything is pressed", () => {
    openHarness();
    expect(screen.getByRole("menu", { name: "Options" })).toHaveFocus();
  });

  it("is gone through with the arrows, Home and End, round and round", () => {
    openHarness();
    const item = (name: string) => screen.getByRole("menuitem", { name });
    press("ArrowDown");
    expect(item("One")).toHaveFocus();
    press("ArrowDown");
    expect(item("Two")).toHaveFocus();
    press("End");
    expect(item("Three")).toHaveFocus();
    press("ArrowDown");
    expect(item("One")).toHaveFocus();
    press("ArrowUp");
    expect(item("Three")).toHaveFocus();
    press("Home");
    expect(item("One")).toHaveFocus();
  });

  it("closes on Esc and hands the focus back to its key", () => {
    const key = openHarness();
    press("ArrowDown");
    press("Escape");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(key).toHaveFocus();
  });

  it("leaves the focus where a choice has put it", () => {
    openHarness(() => screen.getByLabelText("Elsewhere").focus());
    fireEvent.click(screen.getByRole("menuitem", { name: "Two" }));
    expect(screen.getByLabelText("Elsewhere")).toHaveFocus();
  });
});

describe("the library's two", () => {
  const word = (id: string, text: string, translation: string) => ({
    id, word: text, translation, word_language: "en", translation_language: "zh-TW", texts: {}, examples: {},
    example_sentence: null, translated_example: null, category: "objects", status: "learning",
  } as unknown as VocabularyItem);
  const items = [word("a", "harbour", "港口"), word("b", "gentle", "溫柔的"), word("c", "coordinate", "協調")];
  const copy = english.home.todayWord;
  const book = <WordCardBook items={items} copy={copy} vocabularyCopy={english.vocabulary} learningLanguage="en" supportLanguage="zh-TW" />;

  it("the order says what it is and closes on Esc, without turning the page under it", async () => {
    render(book);
    const key = screen.getByRole("button", { name: copy.orderNewest });
    key.focus();
    await act(async () => { fireEvent.click(key); });
    const menu = screen.getByRole("menu", { name: copy.orderLabel });
    expect(menu).toHaveFocus();
    const turned = vi.fn();
    key.closest("section")!.addEventListener("keydown", turned);
    press("ArrowDown");
    expect(screen.getByRole("menuitemradio", { name: copy.orderNewest })).toHaveFocus();
    expect(turned).not.toHaveBeenCalled();
    press("Escape");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(key).toHaveFocus();
  });

  it("the wheel turns the card the arrows reach to the front, and folds away on Esc", async () => {
    vi.useFakeTimers();
    render(book);
    const key = screen.getByRole("button", { name: copy.wheelOpen });
    key.focus();
    fireEvent.click(key);
    const wheel = screen.getByRole("listbox", { name: copy.wheelHint });
    expect(wheel).toHaveFocus();
    const spin = wheel.querySelector<HTMLElement>("[class*=wheelSpin]")!;
    press("ArrowRight");
    press("ArrowRight");
    // Twelve cards to a small wheel: the second stands a twelfth of a turn round.
    expect(spin.style.transform).toBe("rotateY(-30.00deg)");
    press("Home");
    press("ArrowLeft");
    // From the first to the last by the shorter way, not eleven cards back.
    expect(spin.style.transform).toBe("rotateY(30.00deg)");
    press("Escape");
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});
