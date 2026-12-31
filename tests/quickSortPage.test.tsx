import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* Quick sort on the screen (Chi, 2026-12-31: 快速分類 · 右邊「會了」、左邊「要學」、往下「先不要」). */

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: ReactNode; href: string }) => <a href={href} {...props}>{children}</a>,
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), usePathname: () => "/review/sort", useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }) }));
vi.mock("@/contexts/InterfaceModeContext", () => ({ useInterfaceMode: () => ({ isCosmic: false }) }));
vi.mock("@/components/pronunciation/PronunciationBlock", () => ({ default: () => null }));
vi.mock("@/components/vocabulary/FirstWordCard", () => ({ default: ({ title }: { title: string }) => <p>first word: {title}</p> }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "en", supportLanguage: "zh-TW" }) }));
const asked = vi.hoisted(() => ({ readings: [] as string[][], spoken: [] as string[] }));
vi.mock("@/hooks/usePhonetics", () => ({ default: (entries: { text: string }[]) => { asked.readings.push(entries.map(({ text }) => text)); return () => undefined; } }));
vi.mock("@/lib/speech", async (original) => ({ ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn((text: string) => { asked.spoken.push(text); }) }));

import QuickSort from "@/components/review/sort/QuickSort";
import { getInRound } from "@/lib/review/inRound";
import type { Sorts } from "@/lib/review/quickSort";
import type { SortedAs, VocabularyItem } from "@/lib/types/app";

const word = (id: string, at: number, over: Partial<VocabularyItem> = {}) =>
  ({
    id, user_id: "u", word: id, translation: `the ${id}`, language: "en", word_language: "en", translation_language: "zh-TW", texts: { en: id, "zh-TW": `the ${id}` }, examples: {},
    status: "new", review_count: 0, last_reviewed_at: null, created_at: new Date(Date.UTC(2026, 11, 20) - at * 60_000).toISOString(), ...over,
  }) as unknown as VocabularyItem;
const words = (...names: string[]) => names.map((name, at) => word(name, at));

let clock = 10_000;
const later = (ms: number) => { clock += ms; };
const saved: [string, SortedAs | null, number][] = [];
const told: Sorts[] = [];
const base = (over: Partial<ComponentProps<typeof QuickSort>> = {}): ComponentProps<typeof QuickSort> => ({
  items: words("apple", "bread", "candle"),
  loading: false,
  failed: false,
  onRetry: () => undefined,
  language: null,
  allHref: "/review/sort?from=review",
  back: { href: "/review", label: "Back to review" },
  save: async (id, as, at) => { saved.push([id, as, at]); return true; },
  onLeave: (sorts) => { told.push(sorts); },
  ...over,
});
const show = (over: Partial<ComponentProps<typeof QuickSort>> = {}) => {
  const page = render(<QuickSort {...base(over)} />);
  later(1_000);
  return { ...page, again: (next: Partial<ComponentProps<typeof QuickSort>>) => page.rerender(<QuickSort {...base({ ...over, ...next })} />) };
};
const top = () => document.querySelector('[data-place="0"] [data-sort-word]')?.textContent;
const key = (name: RegExp) => screen.getByRole("button", { name });
const press = async (name: RegExp) => { await act(async () => { fireEvent.click(key(name)); }); };
const say = { known: /^I know it/, learn: /^To learn/, later: /^Not now/ };

async function drag(dx: number, dy: number, on = document.querySelector('[data-place="0"]')!, end: "pointerUp" | "pointerCancel" = "pointerUp") {
  const at = (x: number, y: number) => ({ clientX: 200 + x, clientY: 200 + y, pointerId: 1, isPrimary: true, button: 0 });
  await act(async () => {
    fireEvent.pointerDown(on, at(0, 0));
    // The finger's own slop is not part of the way.
    fireEvent.pointerMove(on, at(Math.sign(dx) * 10, dx ? 0 : Math.sign(dy) * 10));
    fireEvent.pointerMove(on, at(dx + Math.sign(dx) * 10, dy + (dx ? 0 : Math.sign(dy) * 10)));
    fireEvent[end](on, at(dx + Math.sign(dx) * 10, dy + (dx ? 0 : Math.sign(dy) * 10)));
  });
}

beforeEach(() => {
  saved.length = 0;
  told.length = 0;
  asked.readings = [];
  asked.spoken = [];
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.stubGlobal("PointerEvent", class extends MouseEvent {
    pointerId: number;
    isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 1; this.isPrimary = init.isPrimary ?? true; }
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(340);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(370);
});

describe("the three keys", () => {
  it("sort the card on top, and the next one comes up", async () => {
    show();
    expect(top()).toBe("apple");
    expect(screen.getByText("3 remaining")).toBeInTheDocument();
    await press(say.known);
    expect(top()).toBe("bread");
    expect(screen.getByText("2 remaining")).toBeInTheDocument();
    later(400);
    await press(say.later);
    expect(top()).toBe("candle");
    expect(saved.map(([id, as]) => [id, as])).toEqual([["apple", "known"], ["bread", "later"]]);
    // What a screen reader hears.
    expect(screen.getAllByRole("status").some((one) => one.textContent === "Not now. Next: candle")).toBe(true);
  });

  it("take a double tap for one", async () => {
    show();
    await press(say.known);
    later(180);
    await press(say.known);
    expect(top()).toBe("bread");
    expect(saved).toHaveLength(1);
    later(200);
    await press(say.known);
    expect(saved).toHaveLength(2);
  });

  it("have the arrows on a computer, one card a press, and nothing while a window is open", async () => {
    show();
    const type = (init: KeyboardEventInit) => act(async () => { fireEvent.keyDown(window, init); });
    await type({ key: "ArrowRight" });
    later(400);
    await type({ key: "ArrowLeft", repeat: true });
    await type({ key: "ArrowLeft", metaKey: true });
    expect(top()).toBe("bread");
    await type({ key: "ArrowLeft" });
    later(400);
    expect(saved.map(([id, as]) => [id, as])).toEqual([["apple", "known"], ["bread", "learn"]]);
    await type({ key: "z", ctrlKey: true });
    expect(top()).toBe("bread");
    later(400);

    const window_ = document.createElement("div");
    window_.setAttribute("aria-modal", "true");
    document.body.append(window_);
    await type({ key: "ArrowDown" });
    expect(top()).toBe("bread");
    window_.remove();
    await type({ key: "ArrowDown" });
    expect(top()).toBe("candle");
  });
});

describe("a finger on the card", () => {
  it("sorts it to the right, to the left and downwards", async () => {
    show({ items: words("a", "b", "c", "d") });
    await drag(140, 10);
    await drag(-140, 10);
    await drag(0, 120);
    expect(saved.map(([id, as]) => [id, as])).toEqual([["a", "known"], ["b", "learn"], ["c", "later"]]);
    expect(top()).toBe("d");
  });

  it("lets it go back when it was not taken far enough, went up, or the system took the finger away", async () => {
    show();
    await drag(50, 0);
    await drag(0, -260);
    await drag(200, 0, undefined, "pointerCancel");
    expect(saved).toEqual([]);
    expect(top()).toBe("apple");
    const card = document.querySelector<HTMLElement>('[data-place="0"]')!;
    expect(card.style.transform).toBe("translate3d(0.00px, 0.00px, 0) rotate(0.000deg)");
    expect(card.querySelector<HTMLElement>('[data-stamp="known"]')!.style.opacity).toBe("");
  });

  it("does not press what the drag ended on, and a plain press still does", async () => {
    show();
    const speaker = () => within(document.querySelector<HTMLElement>('[data-place="0"]')!).getByRole("button", { name: "Listen: apple" });
    await drag(40, 0, speaker());
    await act(async () => { fireEvent.click(speaker(), { detail: 1 }); });
    expect(asked.spoken).toEqual([]);
    await act(async () => { fireEvent.click(speaker(), { detail: 1 }); });
    expect(asked.spoken).toEqual(["apple"]);
    expect(saved).toEqual([]);
  });
});

describe("a card on its way", () => {
  /* Told first, React dealt the next card, and the browser set its words, before the one let go had moved. */
  const flights: { card: string | undefined; told: number }[] = [];
  const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 120)); });
  beforeEach(() => {
    flights.length = 0;
    Object.assign(HTMLElement.prototype, {
      animate(this: HTMLElement) {
        if (this.dataset.sortCard) flights.push({ card: this.dataset.sortCard, told: saved.length });
        return { finished: new Promise(() => {}), cancel: () => {} };
      },
    });
  });
  afterEach(() => { Reflect.deleteProperty(HTMLElement.prototype, "animate"); });

  it("has left before the next one is dealt, by the finger and by the key, and flies once", async () => {
    show();
    await drag(140, 10);
    expect(flights).toEqual([{ card: "apple", told: 0 }]);
    await settle();
    expect(top()).toBe("bread");
    expect(saved.map(([id, as]) => [id, as])).toEqual([["apple", "known"]]);
    later(400);
    await press(say.learn);
    await settle();
    expect(top()).toBe("candle");
    expect(flights).toEqual([{ card: "apple", told: 0 }, { card: "bread", told: 1 }]);
  });

  it("goes by itself: another press before the page has heard of it takes nothing with it", async () => {
    show();
    await act(async () => {
      fireEvent.click(key(say.known));
      fireEvent.click(key(say.later));
    });
    await settle();
    expect(saved.map(([id, as]) => [id, as])).toEqual([["apple", "known"]]);
    expect(top()).toBe("bread");
  });

  it("is saved when the page is left in that very moment", async () => {
    const page = show();
    act(() => { fireEvent.click(key(say.later)); });
    page.unmount();
    expect(saved.map(([id, as]) => [id, as])).toEqual([["apple", "later"]]);
    await settle();
    expect(saved).toHaveLength(1);
  });

  it("is out of a finger's hand once its key is pressed", async () => {
    show();
    const card = document.querySelector('[data-place="0"]')!;
    const at = (x: number) => ({ clientX: 200 + x, clientY: 200, pointerId: 1, isPrimary: true, button: 0 });
    await act(async () => {
      fireEvent.pointerDown(card, at(0));
      fireEvent.pointerMove(card, at(-10));
      fireEvent.pointerMove(card, at(-160));
      fireEvent.click(key(say.known));
      fireEvent.pointerMove(card, at(-170));
      fireEvent.pointerUp(card, at(-170));
    });
    await settle();
    expect(saved.map(([id, as]) => [id, as])).toEqual([["apple", "known"]]);
    expect(top()).toBe("bread");
  });
});

describe("taking one back", () => {
  it("puts the last card on top again, and says so later than it was sorted", async () => {
    show();
    await press(say.learn);
    expect(screen.getByText("To learn", { selector: "b" })).toBeInTheDocument();
    later(400);
    await press(/^Undo/);
    expect(top()).toBe("apple");
    expect(screen.getByText("3 remaining")).toBeInTheDocument();
    expect(saved.map(([id, as]) => [id, as])).toEqual([["apple", "learn"], ["apple", null]]);
    expect(saved[1][2]).toBeGreaterThan(saved[0][2]);
    expect(screen.queryByRole("button", { name: /^Undo/ })).toBeNull();
  });

  it("is what happens by itself to one that could not be saved, and it is said", async () => {
    show({ save: async () => false });
    await press(say.known);
    expect(await screen.findByRole("alert")).toHaveTextContent("That word could not be saved. Try again.");
    expect(top()).toBe("apple");
    expect(screen.getByText("3 remaining")).toBeInTheDocument();
  });
});

describe("the end", () => {
  it("says how many went where, what happens now, and offers those put aside once more", async () => {
    show();
    expect(getInRound()).toBe(true);
    for (const how of [say.known, say.later, say.learn]) { await press(how); later(400); }
    expect(screen.getByRole("heading", { name: "All sorted" })).toHaveFocus();
    expect(screen.getByText(/up to 10 a day/)).toBeInTheDocument();
    const figures = document.querySelector<HTMLElement>("[data-sort-tally]")!;
    expect(figures.textContent).toBe("To learn1Not now1I know it1");
    expect(screen.getByRole("link", { name: "Back to review" })).toHaveAttribute("href", "/review");
    // The dock is back.
    expect(getInRound()).toBe(false);

    await press(/^Go through the 1 kept aside/);
    expect(top()).toBe("bread");
    later(400);
    await press(say.learn);
    expect(document.querySelector("[data-sort-tally]")!.textContent).toBe("To learn2Not now0I know it1");
    expect(screen.queryByRole("button", { name: /kept aside/ })).toBeNull();
  });

  it("can still be undone", async () => {
    show({ items: words("only") });
    await press(say.later);
    expect(screen.getByRole("heading", { name: "All sorted" })).toBeInTheDocument();
    later(400);
    await press(/^Undo/);
    expect(top()).toBe("only");
  });

  it("offers the other languages after the one that was chosen", async () => {
    show({ items: [word("apple", 1), word("pan", 2, { word_language: "es" }), word("queso", 3, { word_language: "es" })], language: "en" });
    expect(screen.getByText("1 remaining")).toBeInTheDocument();
    await press(say.known);
    expect(screen.getByRole("link", { name: "2 more in other languages" })).toHaveAttribute("href", "/review/sort?from=review");
  });
});

describe("the library behind it", () => {
  it("is told once, as the page is left, and not at all if nothing was said", async () => {
    show().unmount();
    expect(told).toEqual([]);
    const page = show();
    await press(say.known);
    later(400);
    await press(say.learn);
    expect(told).toEqual([]);
    page.unmount();
    expect(told).toHaveLength(1);
    expect([...told[0]].map(([id, { as }]) => [id, as])).toEqual([["apple", "known"], ["bread", "learn"]]);
  });

  it("may be read again under the reader's hand: nothing sorted comes back, and a new word waits its turn", async () => {
    const page = show();
    await press(say.known);
    page.again({ items: [word("newest", -5), ...words("apple", "bread", "candle")] });
    expect(top()).toBe("bread");
    expect(screen.getByText("3 remaining")).toBeInTheDocument();
  });

  it("asks for readings some cards ahead, and not again for every card", async () => {
    show({ items: words(...Array.from({ length: 60 }, (_, at) => `w${at}`)) });
    const first = asked.readings.at(-1)!;
    expect(first).toHaveLength(30);
    await press(say.known);
    expect(asked.readings.at(-1)).toEqual(first.slice(1));
  });

  it("shows the shape of the cards while it is on its way, says when it cannot be read, and what to do when it is empty", async () => {
    const retried = vi.fn();
    const page = show({ items: [], loading: true, onRetry: retried });
    expect(key(say.known)).toBeDisabled();
    expect(document.querySelector("[data-quick-sort]")).toHaveAttribute("aria-busy", "true");
    page.again({ items: [], loading: false, failed: true });
    expect(screen.getByRole("heading")).toHaveTextContent("Could not load your vocabulary. Try again.");
    await press(/^Try again$/);
    expect(retried).toHaveBeenCalledTimes(1);
    page.again({ items: [], loading: false, failed: false });
    expect(screen.getByText("first word: Nothing to sort right now")).toBeInTheDocument();
    page.again({ items: [word("asked", 1, { review_count: 3 })] });
    await waitFor(() => expect(screen.getByRole("heading", { name: "Nothing to sort right now" })).toBeInTheDocument());
  });
});
