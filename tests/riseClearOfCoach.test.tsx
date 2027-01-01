import { act, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import useRiseClearOfCoach, { BELOW_OFFSET, KEPT_RISE_SCRIPT, useRiseClearOfFoot } from "@/hooks/home/useRiseClearOfCoach";

/* =========================================================
   Yumi rises clear of the tour's card (Chi, 2026-11-13)

   Every Home step's card stands at the foot. Measured on a 667px phone, a
   fixed rise left the field under her clear at the small text size and
   covered by the card at the medium and large. The hook measures both and
   moves her by the difference — never up into the corner keys.

   jsdom has no layout, so each element's box is given by hand and moved the
   way her padding would move it: half of every pixel of padding.
   ========================================================= */

const HEIGHT = 667;

function rect(top: number, height: number) {
  return { top, bottom: top + height, height, left: 0, right: 375, width: 375, x: 0, y: top, toJSON() {} } as DOMRect;
}

function Harness({ coaching }: { coaching: boolean }) {
  const stageRef = useRef<HTMLDivElement>(null);
  useRiseClearOfCoach(stageRef, coaching);
  return (
    <div data-surface="">
      <div ref={stageRef}>
        <div data-yumi-figure="" />
        <div data-coach-target="search-field" />
      </div>
    </div>
  );
}

/** Lays the screen out for a given card height and padding: she is centred in what the padding leaves. */
function layout(cardHeight: number, keysBottom = 62) {
  const surface = document.querySelector<HTMLElement>("[data-surface]")!;
  const padding = () => parseFloat(surface.style.getPropertyValue("--coach-rise")) || 0;
  const centre = () => (HEIGHT - padding()) / 2;

  vi.spyOn(window, "getComputedStyle").mockImplementation(
    () => ({ paddingBottom: `${padding()}px` }) as CSSStyleDeclaration,
  );
  document.querySelector("[data-yumi-figure]")!.getBoundingClientRect = () => rect(centre() - 72, 144);
  /* The field's foot sits 160px below her centre. */
  document.querySelector('[data-coach-target="search-field"]')!.getBoundingClientRect = () => rect(centre() + 100, 60);
  document.querySelector("[data-coach-card]")!.getBoundingClientRect = () =>
    rect(HEIGHT - 20 - cardHeight, cardHeight);
  document.querySelector("[data-home-shop-key]")!.getBoundingClientRect = () => rect(keysBottom - 40, 40);

  return { padding, fieldBottom: () => centre() + 160, cardTop: () => HEIGHT - 20 - cardHeight, head: () => centre() - 108 };
}

function stage() {
  for (const [attr, value] of [["data-coach-card", ""], ["data-home-shop-key", ""]] as const) {
    const element = document.createElement("div");
    element.setAttribute(attr, value);
    document.body.appendChild(element);
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
  window.localStorage.clear();
});

describe("useRiseClearOfCoach", () => {
  it("lifts her until the field clears the card, with air between", () => {
    vi.useFakeTimers();
    Object.defineProperty(window, "innerHeight", { configurable: true, value: HEIGHT });
    stage();
    render(<Harness coaching />);
    const screen = layout(259);

    expect(screen.fieldBottom()).toBeGreaterThan(screen.cardTop());

    act(() => vi.advanceTimersByTime(3_000));

    expect(screen.cardTop() - screen.fieldBottom()).toBeGreaterThanOrEqual(10);
    expect(screen.cardTop() - screen.fieldBottom()).toBeLessThanOrEqual(14);
  });

  it("knows the word cards for a card at the foot, though they reach over half way up a short phone", () => {
    vi.useFakeTimers();
    Object.defineProperty(window, "innerHeight", { configurable: true, value: HEIGHT });
    stage();
    render(<Harness coaching />);
    /* The first step in French, measured (tutorial/CoachWords.tsx). */
    const screen = layout(331, 40);
    expect(screen.cardTop()).toBeLessThan(HEIGHT / 2);

    act(() => vi.advanceTimersByTime(5_000));

    expect(screen.fieldBottom()).toBeLessThan(screen.cardTop());
    expect(screen.head()).toBeGreaterThanOrEqual(40 - 1);
  });

  it("never lifts her into the corner keys, even when that leaves the field covered", () => {
    vi.useFakeTimers();
    Object.defineProperty(window, "innerHeight", { configurable: true, value: HEIGHT });
    stage();
    render(<Harness coaching />);
    const screen = layout(420, 200);

    act(() => vi.advanceTimersByTime(3_000));

    /* Her ring as it is drawn: half as tall again as the box that says where she stands. */
    expect(screen.head()).toBeGreaterThanOrEqual(200 - 1);
  });

  it("writes nothing when no tour is on", () => {
    vi.useFakeTimers();
    stage();
    render(<Harness coaching={false} />);

    act(() => vi.advanceTimersByTime(3_000));

    expect(document.querySelector<HTMLElement>("[data-surface]")!.style.getPropertyValue("--coach-rise")).toBe("");
  });
});

/* =========================================================
   And, with cards to review, of the foot's own keys (2026-12-29)

   Measured on Home at the heights an iPhone gives it: the review key's two
   ends lay under the pets' key and the capsules' pause.
   ========================================================= */
describe("useRiseClearOfFoot", () => {
  function Home({ reviewing }: { reviewing: boolean | null }) {
    const stageRef = useRef<HTMLDivElement>(null);
    useRiseClearOfFoot(stageRef, reviewing);
    return (
      <div data-surface="">
        <div ref={stageRef} data-stage="">
          <p data-home-when="" />
          <div data-yumi-figure="" />
          <div><div data-home-today=""><span data-home-review="">42</span></div></div>
          <div data-home-foot="" />
        </div>
      </div>
    );
  }

  /** The page as an iPhone lays it out: `eye` is where she stands with nothing in her way, `words` what today's five take, `hint` what the line at the foot adds to it, `mood` what the line on how she feels does, and `ways` how much of `key` is the story and the quick sort. */
  function iphone({ height, inset, eye, date, words, before = 206, key = 56, hint = 0, mood = 0, ways = 0 }: { height: number; inset: number; eye: number; date: number; words: number; before?: number; key?: number; hint?: number; mood?: number; ways?: number }) {
    const stage = () => document.querySelector<HTMLElement>("[data-stage]")!;
    const rise = () => parseFloat(stage().style.getPropertyValue("--foot-rise")) || 0;
    const full = () => stage().dataset.homeFull !== undefined;
    const aside = (what: string) => (stage().dataset.homeFull ?? "").split(" ").includes(what);
    const footTop = () => height - inset - 71 - (aside("hint") ? 0 : hint);
    const top = () => before - (aside("words") ? words : 0) - (aside("mood") ? mood : 0);
    const tall = () => key - (aside("ways") ? ways : 0);
    const boxes = (element: Element) => {
      if (element.hasAttribute("data-yumi-figure")) return rect(eye - rise() - 48, 96);
      if (element.hasAttribute("data-home-when")) return rect(date - 12, 12);
      if (element.hasAttribute("data-home-foot")) return rect(footTop(), height - inset - 23 - footTop());
      return rect(0, 0);
    };
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) { return boxes(this); });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) { return this.hasAttribute("data-home-today") ? tall() : 0; });
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) { return this.hasAttribute("data-home-today") ? top() : 0; });
    return { rise, full, keyBottom: () => eye - rise() + BELOW_OFFSET + top() + tall(), footTop, head: () => eye - rise() - 72, date };
  }

  it("ends the review key above the keys in the corners, with today's words still there, on the Home Screen", () => {
    const home = iphone({ height: 797, inset: 34, eye: 384, date: 152, words: 115, before: 231 });
    render(<Home reviewing />);
    expect(home.rise()).toBeGreaterThan(0);
    expect(home.full()).toBe(false);
    expect(home.footTop() - home.keyBottom()).toBeGreaterThanOrEqual(8);
    /* And whoever sits on her stays under the date. */
    expect(home.head() - home.date).toBeGreaterThanOrEqual(36);
  });

  it("asks today's words to step aside where the screen is too short for both, as in Safari", () => {
    const home = iphone({ height: 664, inset: 0, eye: 303, date: 139, words: 115, before: 232 });
    render(<Home reviewing />);
    expect(home.full()).toBe(true);
    expect(home.rise()).toBe(0);
    expect(home.footTop() - home.keyBottom()).toBeGreaterThanOrEqual(8);
  });

  it("lets the line at the foot go as well on the narrowest phone with the largest text, then the one on how she feels, and keeps the date free", () => {
    const home = iphone({ height: 664, inset: 0, eye: 320, date: 171, words: 180, before: 308, key: 92, hint: 21, mood: 42 });
    render(<Home reviewing />);
    expect(document.querySelector<HTMLElement>("[data-stage]")!.dataset.homeFull).toBe("words hint mood");
    expect(home.footTop() - home.keyBottom()).toBeGreaterThanOrEqual(8);
    expect(home.head() - home.date).toBeGreaterThanOrEqual(36);
  });

  /* The card with the story and the quick sort in it (2027-01-01), as measured
     in Safari with the largest text: 20px too long in Chinese, 93 in French. */
  it("lets the line on how she feels go before the story and the quick sort, and has it back when they go instead", () => {
    const large = { height: 664, inset: 0, eye: 298, date: 150, words: 130, before: 268, hint: 21, mood: 42 };
    const chinese = iphone({ ...large, key: 120, ways: 54 });
    const view = render(<Home reviewing />);
    const full = () => document.querySelector<HTMLElement>("[data-stage]")!.dataset.homeFull;
    expect(full()).toBe("words hint mood");
    expect(chinese.footTop() - chinese.keyBottom()).toBeGreaterThanOrEqual(8);
    expect(chinese.head() - chinese.date).toBeGreaterThanOrEqual(36);
    view.unmount();
    vi.restoreAllMocks();

    const narrow = iphone({ ...large, key: 154, ways: 74 });
    const second = render(<Home reviewing />);
    expect(full()).toBe("words hint ways");
    expect(narrow.footTop() - narrow.keyBottom()).toBeGreaterThanOrEqual(8);
    second.unmount();
    vi.restoreAllMocks();

    const french = iphone({ ...large, key: 188, ways: 74 });
    render(<Home reviewing />);
    expect(full()).toBe("words hint ways mood");
    expect(french.footTop() - french.keyBottom()).toBeGreaterThanOrEqual(8);
  });

  it("leaves her where she is when the key already ends above them, and when nothing is due", () => {
    const tall = iphone({ height: 932, inset: 34, eye: 400, date: 170, words: 73, before: 190 });
    const view = render(<Home reviewing />);
    expect(tall.rise()).toBe(0);
    expect(tall.full()).toBe(false);
    view.unmount();
    vi.restoreAllMocks();

    const short = iphone({ height: 664, inset: 0, eye: 303, date: 139, words: 115, before: 232 });
    render(<Home reviewing={false} />);
    expect(short.rise()).toBe(0);
    expect(short.full()).toBe(false);
  });

  it("stands her there from the first paint of the next visit, before the library is in", () => {
    const home = iphone({ height: 797, inset: 34, eye: 384, date: 152, words: 115, before: 231 });
    const view = render(<Home reviewing />);
    const rise = home.rise();
    expect(rise).toBeGreaterThan(0);
    view.unmount();

    /* In the page's own HTML, as it is parsed. */
    const stage = document.createElement("div");
    const parse = (width: number) => new Function("document", "innerWidth", "innerHeight", KEPT_RISE_SCRIPT)({ currentScript: { parentElement: stage } }, width, window.innerHeight);
    parse(window.innerWidth + 1);
    expect(stage.style.getPropertyValue("--foot-rise")).toBe("");
    parse(window.innerWidth);
    expect(stage.style.getPropertyValue("--foot-rise")).toBe(`${rise}px`);

    /* And in a page built in the browser; with nothing due after all, it goes. */
    const next = render(<Home reviewing={null} />);
    expect(home.rise()).toBe(rise);
    next.rerender(<Home reviewing={false} />);
    expect(home.rise()).toBe(0);
    next.unmount();
    render(<Home reviewing={null} />);
    expect(home.rise()).toBe(0);
  });

  it("gives everything back when the last card is done", () => {
    const home = iphone({ height: 797, inset: 34, eye: 384, date: 152, words: 115, before: 231 });
    const view = render(<Home reviewing />);
    expect(home.rise()).toBeGreaterThan(0);
    view.rerender(<Home reviewing={false} />);
    expect(home.rise()).toBe(0);
  });
});
