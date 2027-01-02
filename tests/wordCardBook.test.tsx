import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import WordCardBook from "@/components/vocabulary/WordCardBook";
import english from "@/lib/i18n/en";
import { stopSpoken } from "@/lib/spokenWords";
import type { VocabularyItem } from "@/lib/types/app";
import { BOOK_OPEN, BOOK_PAGES, BOOK_RADIUS, FRONT_BOARD, OUT_OF_LIGHT, boardAt, bookKeyframes, cardColour, cardLayout, flashAt, flyInAt, isDue, openAt, openDelay, landingAt, nextOfKind, orderBook, pageAngle, pageBend, pageCast, pageGloss, pageLift, pageLight, pageShade, poolAt, riffleSettleStep, splitWord, unbrokenEms, wordSize } from "@/lib/vocabulary/cardBook";

/*
 * The library's word cards as a fanned book (Chi, 2026-11-29: 扇形翻頁書,
 * 彩色卡＋大字排版, 慣性＋吸附, 點卡翻到背面, 翻頁聲, 手機傾斜微轉).
 */

const askedFor = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => undefined, askForPhonetics: askedFor }));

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

  it("writes the turn, shadow, sheen and curl of each of the nine pages", () => {
    const css = bookKeyframes();
    for (let k = 0; k < BOOK_PAGES; k += 1) {
      for (const part of ["page", "shade", "gloss", "light", "cast", "bend1", "bend2"]) expect(css).toContain(`@keyframes word-book-${part}-${k}{`);
    }
    expect(css).toContain("@keyframes word-book-pool{0.000%{transform:scale(1.000,1.000)}");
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

describe("paper, light and the book's order (the second pass)", () => {
  it("curls a page only while it turns, its outer strips lagging", () => {
    expect(pageBend(0)).toEqual([0, 0]);
    expect(pageBend(-1)).toEqual([0, 0]);
    const [first, second] = pageBend(-0.5);
    expect(first).toBeGreaterThan(5);
    expect(second).toBeGreaterThan(first);
  });

  it("keeps the page at the reading place in the light, the rest out of it (Chi: spotlight)", () => {
    // The page there is lit whole and in no shadow; a page either side is out of the light.
    expect(pageShade(0)).toBe(0);
    expect(pageLight(0)).toBe(1);
    expect(pageShade(1)).toBeCloseTo(OUT_OF_LIGHT);
    expect(pageShade(-1)).toBeCloseTo(OUT_OF_LIGHT);
    expect(pageLight(1)).toBe(0);
    expect(pageLight(-1)).toBe(0);
    expect(pageShade(-1.5)).toBeGreaterThan(pageShade(-1));
    // The page coming in is nearly lit once the turning page stands over the spine (a ≈ 0.6)...
    expect(pageShade(0.6)).toBeLessThan(0.1);
    expect(pageLight(0.6)).toBeGreaterThan(0.75);
    // ...and brightens all the way to the reading place, never darker on the way.
    for (let a = 1; a > 0; a -= 0.05) {
      expect(pageShade(a - 0.05)).toBeLessThan(pageShade(a) + 1e-9);
      expect(pageLight(a - 0.05)).toBeGreaterThan(pageLight(a) - 1e-9);
    }
    // The page turned over it casts only its band by the spine, while it stands over it.
    expect(pageCast(0)).toBe(0);
    expect(pageCast(1)).toBe(0);
    expect(pageCast(-0.5)).toBe(0);
    expect(pageCast(0.5)).toBeGreaterThan(0.4);
    expect(pageGloss(0)).toBe(0);
    expect(pageGloss(-0.5)).toBeGreaterThan(0.3);
  });

  it("narrows the floor's pool of light mid-turn, and flashes the light once as a page comes to rest", () => {
    expect(poolAt(4)).toEqual({ scaleX: 1, scaleY: 1 });
    expect(poolAt(4.5).scaleX).toBeLessThan(0.9);
    expect(flashAt(0)).toBe(0);
    expect(flashAt(1)).toBe(0);
    expect(flashAt(0.16)).toBeCloseTo(1);
    expect(flashAt(0.6)).toBeLessThan(flashAt(0.3));
  });

  it("always lands a riffle once the thumb lets go, at any frame rate (it swung for ever at 60 Hz)", () => {
    for (const dt of [1 / 30, 1 / 60, 1 / 120, 0.05]) {
      for (let start = -3; start <= 3; start += 0.0013) {
        const target = Math.round(start);
        let position = start;
        let frames = 0;
        let landed = false;
        while (!landed && frames < 600) {
          const step = riffleSettleStep(position, target, dt);
          position = step.position;
          landed = step.landed;
          frames += 1;
        }
        expect(landed).toBe(true);
        expect(position).toBe(target);
      }
    }
    // The case from the recording: a hundredth and a bit away, stepping a fortieth a frame.
    expect(riffleSettleStep(4.988, 5, 1 / 60).landed).toBe(true);
  });

  it("settles and arrives back at rest", () => {
    expect(landingAt(0, true, 0)).toBe("rotateY(0.00deg)");
    expect(landingAt(0, true, 1)).toBe("rotateY(0.00deg)");
    expect(landingAt(0, true, 0.2)).not.toBe("rotateY(0.00deg)");
    expect(flyInAt(3, "book", 1)).toBe("translate3d(0.0px, 0.0px, 0.0px) rotateZ(0.00deg) rotateX(0.00deg)");
    // The book opening ends at rest on every page, and the left-hand pages
    // go over the spine leftmost first (Chi, 2026-12-01: 書本翻開).
    for (let k = 0; k < BOOK_PAGES; k += 1) expect(openAt(k, 1)).toBe("rotateY(0.00deg) translateZ(0.0px)");
    expect(openDelay(0)).toBeLessThan(openDelay(1));
    // Shut, no two pages share a plane, the first to turn is on top, and the
    // front board lies over them all; it is off them before any of them moves.
    const lying = Array.from({ length: BOOK_PAGES }, (_, k) => Number(openAt(k, 0).match(/translateZ\((.+)px\)/)![1]));
    for (let k = 1; k < BOOK_PAGES; k += 1) expect(lying[k]).toBeLessThan(lying[k - 1]);
    expect(Number(FRONT_BOARD.match(/translateZ\((.+)px\)/)![1])).toBeGreaterThan(lying[0]);
    expect(boardAt(1)).toBe("rotateY(0.00deg)");
    expect(openDelay(BOOK_RADIUS)).toBeGreaterThan(0);
    expect(flyInAt(3, "book", 0)).not.toBe(flyInAt(3, "book", 1));
    expect(flyInAt(3, "book", 0)).toBe(flyInAt(3, "book", 0));
  });

  it("orders the book: newest, oldest, due first, and a shuffle that keeps every word", () => {
    const now = Date.parse("2026-11-29T12:00:00Z");
    const list = [
      { id: "a", created_at: "2026-11-01", next_review_at: "2026-12-10" },
      { id: "b", created_at: "2026-11-20", next_review_at: "2026-11-28" },
      { id: "c", created_at: "2026-11-10", next_review_at: null },
    ];
    expect(orderBook(list, "newest", now).map((item) => item.id)).toEqual(["b", "c", "a"]);
    expect(orderBook(list, "oldest", now).map((item) => item.id)).toEqual(["a", "c", "b"]);
    expect(orderBook(list, "due", now).map((item) => item.id)).toEqual(["c", "b", "a"]);
    expect(orderBook(list, "shuffle", now, 7).map((item) => item.id).sort()).toEqual(["a", "b", "c"]);
    expect(isDue(list[0], now)).toBe(false);
    expect(nextOfKind([{ id: "x", category: "people" }, { id: "y", category: "objects" }, { id: "z", category: "people" }], 0, (item) => item.category === "people")).toBe(2);
  });

  it("chooses a poster the word fits, and breaks a word for the split one", () => {
    for (const id of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      expect(cardLayout(id, "antidisestablishmentarianism")).not.toMatch(/vertical|split/);
    }
    expect(splitWord("harbour")).toEqual(["harb", "our"]);
    expect(splitWord("圖書館")).toEqual(["圖", "書", "館"]);
  });

  /* "coordinate" came out as "coordinat / e" on a small phone (2026-12-27). */
  it("measures what a poster may not break, so its type can be made to fit", () => {
    expect(unbrokenEms("coordinate")).toBeGreaterThan(unbrokenEms("river"));
    // Only the longest word of a phrase counts: the rest can take a new line.
    expect(unbrokenEms("look after")).toBeCloseTo(unbrokenEms("after"));
    // Split in two lines, half as much; the second line's step is counted.
    expect(unbrokenEms("coordinate", "split")).toBeLessThan(unbrokenEms("coordinate") * 0.7);
    // Wide script turns anywhere, but not when it stands upright.
    expect(unbrokenEms("圖書館")).toBe(1);
    expect(unbrokenEms("圖書館", "vertical")).toBeGreaterThan(2.5);
    // Never nothing: the type is divided by it.
    expect(unbrokenEms("")).toBe(1);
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

  const tap = (element: Element) => {
    fireEvent.pointerDown(element, { pointerId: 1, clientX: 50, clientY: 50 });
    fireEvent.pointerUp(element, { pointerId: 1, clientX: 50, clientY: 50 });
  };

  it("turns the current card over with a tap, and back with another", () => {
    const { container } = book();
    const current = container.querySelector<HTMLElement>("[data-current]")!;
    const leaf = () => current.querySelector<HTMLElement>("[data-flipped]")!;
    expect(leaf().dataset.flipped).toBe("false");
    tap(current.querySelector("h3")!);
    expect(leaf().dataset.flipped).toBe("true");
    // The back is the meaning, the example, and its two grades.
    expect(current.querySelector('[data-face="back"] p[lang="zh-TW"]')!.textContent).toBe("港口");
    expect(within(current).getAllByText("The harbour was here.").length).toBeGreaterThan(0);
    expect(within(current).getAllByRole("button", { name: /Got it/ }).length).toBeGreaterThan(0);
    tap(current.querySelector("h3")!);
    expect(leaf().dataset.flipped).toBe("false");
  });

  it("paints the lights with their page in WebKit, written by script (as layers they sorted in front of the page read)", () => {
    const realCSS = globalThis.CSS;
    vi.stubGlobal("CSS", { ...(realCSS ?? {}), escape: realCSS?.escape ?? ((value: string) => value), supports: () => true });
    vi.stubGlobal("GestureEvent", function GestureEvent() {});
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(320);
    try {
      const { container } = book();
      const root = container.querySelector("[aria-roledescription]")!;
      expect(root.hasAttribute("data-timeline")).toBe(true);
      expect(root.hasAttribute("data-script-lights")).toBe(true);
      const pages = container.querySelectorAll<HTMLElement>('[class*="_page_"]');
      expect(pages).toHaveLength(BOOK_PAGES);
      const opacities = (page: HTMLElement, part: string) => [...page.querySelectorAll<HTMLElement>(`[class*="_${part}_"]`)].map((layer) => Number(layer.style.opacity || NaN));
      // The page being read: in the light, in no shadow.
      expect(new Set(opacities(pages[4], "shade"))).toEqual(new Set([0]));
      expect(new Set(opacities(pages[4], "lit"))).toEqual(new Set([1]));
      // The next one is out of the light, the last turned too.
      expect(new Set(opacities(pages[5], "shade"))).toEqual(new Set([0.4]));
      expect(new Set(opacities(pages[3], "shade"))).toEqual(new Set([0.4]));
    } finally {
      width.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("lights only the pages one turn from the light, with the stage light, its beam and its flash", () => {
    const { container } = book();
    const near = container.querySelectorAll<HTMLElement>("[data-near]");
    expect(near).toHaveLength(3);
    const current = container.querySelector<HTMLElement>("[data-current]")!;
    expect(current.hasAttribute("data-near")).toBe(true);
    expect(current.style.getPropertyValue("--page-light")).toBe("word-book-light-4");
    // At rest the page is whole: one strip, front and back each lit; the band on the front.
    expect(current.querySelectorAll('[class*="_lit_"]')).toHaveLength(2);
    expect(current.querySelectorAll('[class*="_cast_"]')).toHaveLength(1);
    // Turning, it is three strips, each carrying the light.
    act(() => { fireEvent.scroll(container.querySelector('[class*="_scroller_"]')!); });
    expect(current.querySelectorAll('[class*="_lit_"]')).toHaveLength(6);
    expect(current.querySelectorAll('[class*="_cast_"]')).toHaveLength(1);
    for (const part of ["spot", "beam", "flash", "ground"]) {
      expect(container.querySelector(`[class*="_${part}_"]`)).not.toBeNull();
    }
  });

  it("curls the page a swipe turns, and draws the far pages as their paper and word", () => {
    const { container } = book();
    const current = container.querySelector<HTMLElement>("[data-current]")!;
    // Whole at rest (2026-12-01: cut into strips, its keys were three buttons
    // with seams), and in strips only while the book turns.
    expect(current.querySelectorAll('[data-strip]')).toHaveLength(1);
    expect(within(current).getAllByRole("button", { name: /English: harbour/ })).toHaveLength(1);
    act(() => { fireEvent.scroll(container.querySelector('[class*="_scroller_"]')!); });
    expect(current.querySelectorAll('[data-strip]')).toHaveLength(3);
    expect(current.style.getPropertyValue("--page-bend1")).toBe("word-book-bend1-4");
    const far = container.querySelectorAll<HTMLElement>("[inert]")[0];
    expect(far.querySelectorAll('[data-strip]')).toHaveLength(1);
    expect(far.querySelector("[data-ghost]")).not.toBeNull();
    expect(far.querySelectorAll("button")).toHaveLength(0);
    // Only the first strip's copy of a key is in the focus order.
    const keys = within(current).getAllByRole("button", { name: /English: harbour/, hidden: true });
    expect(keys.filter((key) => key.tabIndex === 0)).toHaveLength(1);
  });

  /*
   * Read aloud, the word lights whole across the page (2026-12-01): the page
   * was always three strips for its curl and only the first lit, so a word's
   * end and a sentence's right half never did. Now it is whole at rest; and
   * the back's meaning lights as it is said.
   */
  it("lights what it says across the whole page, and on the back the meaning", () => {
    const said: Array<{ onstart?: () => void }> = [];
    vi.stubGlobal("speechSynthesis", {
      speak: (utterance: unknown) => said.push(utterance as { onstart?: () => void }),
      cancel: () => {},
      pause: () => {},
      resume: () => {},
      getVoices: () => [],
      speaking: false,
      pending: false,
      paused: false,
      addEventListener: () => {},
      removeEventListener: () => {},
      onvoiceschanged: null,
    });
    vi.stubGlobal("SpeechSynthesisUtterance", class {
      text: string;
      lang = "";
      rate = 1;
      voice = null;
      onstart?: () => void;
      onend?: () => void;
      onerror?: () => void;
      onboundary?: () => void;
      constructor(text: string) { this.text = text; }
    });
    const speak = { mockRestore: () => vi.unstubAllGlobals() };
    try {
      const { container } = book();
      const current = container.querySelector<HTMLElement>("[data-current]")!;
      // At rest the page is one whole strip, so what lights is the whole of it.
      const strips = current.querySelectorAll("[data-strip]").length;
      expect(strips).toBe(1);

      fireEvent.click(within(current).getAllByRole("button", { name: /harbour/ })[0]);
      act(() => said.at(-1)?.onstart?.());
      const front = current.querySelectorAll('[data-face="front"] [data-spoken-now]');
      expect(front.length).toBeGreaterThanOrEqual(strips);

      act(() => stopSpoken());
      fireEvent.pointerDown(current.querySelector("h3")!, { pointerId: 1, clientX: 50, clientY: 50 });
      fireEvent.pointerUp(current.querySelector("h3")!, { pointerId: 1, clientX: 50, clientY: 50 });
      fireEvent.click(within(current).getAllByRole("button", { name: /港口/ })[0]);
      act(() => said.at(-1)?.onstart?.());
      const meaning = Array.from(current.querySelectorAll('[data-face="back"] [data-spoken-now]')).map((mark) => mark.textContent);
      // A Chinese word lights a character at a time: 港 first, in every strip.
      expect(meaning.filter((text) => text === "港").length).toBeGreaterThanOrEqual(strips);
    } finally {
      act(() => stopSpoken());
      speak.mockRestore();
    }
  });

  it("does not turn the card over when its keys are pressed", () => {
    const { container } = book();
    const current = container.querySelector<HTMLElement>("[data-current]")!;
    tap(within(current).getAllByRole("button", { name: /English: harbour/ })[0]);
    expect(current.querySelector<HTMLElement>("[data-flipped]")!.dataset.flipped).toBe("false");
  });

  it("offers the order, the wheel and a spoken landing", () => {
    book();
    expect(screen.getByRole("button", { name: english.home.todayWord.autoSpeak })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: english.home.todayWord.orderNewest }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: english.home.todayWord.orderDue })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: english.home.todayWord.wheelOpen }));
    expect(screen.getByRole("listbox", { name: english.home.todayWord.wheelHint })).toBeInTheDocument();
  });

  it("says how to use it", () => {
    book();
    expect(screen.getByText(english.home.todayWord.bookHint)).toBeInTheDocument();
  });

  /* The library's book is reached by scrolling. It opened as soon as a third
     of it was in view, its pages drawn and turned under the finger that was
     still moving the page (2026-12-31): it lies shut till the page is still. */
  function shutBook() {
    vi.useFakeTimers();
    askedFor.mockClear();
    const observers: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
    vi.stubGlobal("IntersectionObserver", class {
      constructor(report: (entries: Array<{ isIntersecting: boolean }>) => void) { observers.push(report); }
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    const animate = Element.prototype.animate;
    Element.prototype.animate = (() => ({ cancel() {}, finished: Promise.resolve() })) as unknown as typeof animate;
    const { container } = render(<WordCardBook items={items} copy={english.home.todayWord} vocabularyCopy={english.vocabulary} learningLanguage="en" supportLanguage="zh-TW" />);
    return {
      shut: () => container.querySelector("[data-assembling]") !== null,
      /** Of its nine pages, those drawn, and the one it opens on among them. */
      drawn: () => container.querySelectorAll("[data-flipped]").length,
      current: () => container.querySelector("[data-current] [data-flipped]"),
      see: (isIntersecting: boolean) => act(() => observers.forEach((report) => report([{ isIntersecting }]))),
      wait: (ms: number) => { for (let left = ms; left > 0; left -= 10) act(() => { vi.advanceTimersByTime(10); }); },
      undo() {
        Element.prototype.animate = animate;
        vi.unstubAllGlobals();
        vi.useRealTimers();
      },
    };
  }

  it("lies shut while the page is moving, and opens once it is still", () => {
    const book = shutBook();
    try {
      expect(book.shut()).toBe(true);
      book.see(true);
      for (let i = 0; i < 10; i += 1) { book.wait(60); fireEvent.scroll(document); }
      expect(book.shut()).toBe(true);
      // Its reader is there: the pages still to be drawn come one a frame, and it opens.
      book.wait(140 + 9 * 20 + 20);
      expect(book.shut()).toBe(false);
      expect(book.drawn()).toBe(BOOK_PAGES);
    } finally {
      book.undo();
    }
  });

  /* Nine pages drawn as the library came in held it for half a second, for a
     book below the foot of the screen (Chi, 2027-01-01). */
  it("draws the page it opens on first, and the others in turn once the library has arrived", () => {
    const book = shutBook();
    try {
      expect(book.drawn()).toBe(1);
      expect(book.current()).not.toBeNull();
      // Every page's readings are asked for at once all the same: one request, not nine.
      expect(askedFor).toHaveBeenCalledTimes(1);
      expect(askedFor.mock.calls[0][0]).toHaveLength(BOOK_PAGES * 2);

      book.see(false);
      book.wait(1_000);
      expect(book.drawn()).toBe(1);
      book.wait(400);
      expect(book.drawn()).toBeGreaterThan(1);
      expect(book.drawn()).toBeLessThan(BOOK_PAGES);
      // Never under a finger that moves the page.
      const before = book.drawn();
      for (let i = 0; i < 10; i += 1) { fireEvent.scroll(document); book.wait(60); }
      expect(book.drawn()).toBe(before);
      book.wait(2_000);
      expect(book.drawn()).toBe(BOOK_PAGES);
      // All of it ready, and still shut: nobody has reached it.
      expect(book.shut()).toBe(true);
      book.see(true);
      book.wait(150);
      expect(book.shut()).toBe(false);
    } finally {
      book.undo();
    }
  });
});
