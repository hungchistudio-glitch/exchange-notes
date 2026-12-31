import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   Feeding her a capsule is answering its word (Chi, 2026-12-30: 餵食就是複習
   · 嘴邊先問一次 · 忘了也不會扣東西，膠囊浮回去，十分鐘後再來)
   ========================================================= */

vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "en", supportLanguage: "zh-TW" }) }));
vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => null }));
vi.mock("@/lib/speech", async (original) => ({
  ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn(), stopSpeech: vi.fn() }));

import { reviewWords } from "@/components/home/yumi/reviewWords";
import useCapsuleQuestion, { type AskCapsule, type SaveAnswer } from "@/components/pet/useCapsuleQuestion";
import english from "@/lib/i18n/en";
import { subscribeToHomeMoments } from "@/lib/home/homeMoments";
import { isResting } from "@/lib/pet/capsules";
import { buildCookies } from "@/lib/pet/moodEngine";
import { nextReview } from "@/lib/review/schedule";
import { speak } from "@/lib/speech";
import type { VocabularyItem } from "@/lib/types/app";

const copy = english.capsules;

/** A home with some words: `give` hands her one, `rows` is the library as the page has it. */
function home(save: SaveAnswer = async (word, grade) => ({ update: nextReview(word, grade), energy: 3 }), words: VocabularyItem[] = reviewWords) {
  const saved = vi.fn(save);
  const page = { ask: (() => {}) as AskCapsule, rows: words };
  function Home() {
    const [items, setItems] = useState(words);
    const [eaten, setEaten] = useState<string[]>([]);
    const { ask, question } = useCapsuleQuestion({
      items,
      updateItem: (item) => setItems((before) => before.map((one) => (one.id === item.id ? item : one))),
      save: saved,
    });
    page.ask = (cookie, done, mouth) => ask(cookie, (ate) => {
      if (ate) setEaten((before) => [...before, cookie.id]);
      done(ate);
    }, mouth);
    page.rows = items;
    return (
      <>
        <div>{items.filter((item) => !eaten.includes(item.id)).map((item) => <button type="button" key={item.id} data-yumi-cookie="">{item.word}</button>)}</div>
        {question}
      </>
    );
  }
  render(<Home />);
  const cookies = buildCookies(words);
  const give = async (at: number) => {
    const done = vi.fn();
    act(() => page.ask(cookies[at], done, { x: 200, y: 300 }));
    await screen.findByRole("dialog");
    return done;
  };
  const row = (at: number) => page.rows.find((one) => one.id === words[at].id)!;
  return { saved, page, cookies, give, row };
}
const card = () => screen.getByRole("dialog");
const reveal = () => fireEvent.click(screen.getByRole("button", { name: copy.reveal }));
const answer = (name: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));
/** A finger on it, at that time (performance.now()). */
const tap = (on: Element, at: number) => {
  const down = new Event("pointerdown", { bubbles: true });
  Object.defineProperty(down, "timeStamp", { value: at });
  fireEvent(on, down);
  fireEvent.click(on);
};

beforeEach(() => { vi.mocked(speak).mockClear(); });
afterEach(() => { vi.restoreAllMocks(); });

describe("what a capsule at her mouth asks", () => {
  it("shows the word alone first, and its meaning only when it is asked for", async () => {
    const { give, saved } = home();
    const done = await give(1);
    expect(card()).toHaveAccessibleName(`${copy.title} lumière`);
    expect(card()).toHaveTextContent(copy.think);
    expect(card()).not.toHaveTextContent("光");
    expect(card()).not.toHaveTextContent("La lumière entre par la fenêtre.");
    expect(screen.queryByRole("button", { name: /^I remember/ })).toBeNull();

    reveal();
    expect(card()).toHaveTextContent("光");
    expect(card()).toHaveTextContent("La lumière entre par la fenêtre.");
    expect(within(screen.getByRole("group", { name: copy.answers })).getAllByRole("button")).toHaveLength(2);
    // Looking is no answer.
    expect(done).not.toHaveBeenCalled();
    expect(saved).not.toHaveBeenCalled();
  });

  it("remembered: she eats it, it is a review like any other, and says what it paid", async () => {
    const moments: string[] = [];
    const stop = subscribeToHomeMoments((moment) => moments.push(moment));
    const { give, saved, row } = home();
    const done = await give(0);
    reveal();
    answer(copy.remembered);

    // At once, on the page: she has her answer, and the word its new day.
    expect(done).toHaveBeenCalledExactlyOnceWith(true);
    expect(Date.parse(row(0).next_review_at!)).toBeGreaterThan(Date.now());
    expect(row(0).review_count).toBe(1);

    await waitFor(() => expect(document.querySelector("[data-capsule-paid]")).toHaveTextContent("+3"));
    expect(saved).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: reviewWords[0].id }), "good");
    expect(moments).toEqual(["review-graded"]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(done).toHaveBeenCalledTimes(1);
    stop();
  });

  it("forgotten: nothing is taken away, and the word comes back in ten minutes", async () => {
    const { give, saved, row } = home();
    const done = await give(0);
    reveal();
    expect(screen.getByRole("button", { name: new RegExp(`^${copy.forgot}`) })).toHaveTextContent("in 10 min");
    answer(copy.forgot);
    expect(done).toHaveBeenCalledExactlyOnceWith(false);
    await waitFor(() => expect(saved).toHaveBeenCalledExactlyOnceWith(expect.anything(), "again"));
    expect(isResting(row(0), Date.now())).toBe(true);
    expect(isResting(row(0), Date.now() + 11 * 60_000)).toBe(false);
  });

  it("put away without an answer: she lets it go, and nothing was asked", async () => {
    const { give, saved, row } = home();
    const done = await give(0);
    reveal();
    fireEvent.click(screen.getByRole("button", { name: english.common.close }));
    await waitFor(() => expect(done).toHaveBeenCalledExactlyOnceWith(false));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(saved).not.toHaveBeenCalled();
    expect(row(0)).toEqual(reviewWords[0]);
  });

  /* The card is there a moment longer as it leaves, and so are its keys: a
     quick second tap was a second review, or forgot what she had just eaten. */
  it("hears one answer, and none once the card is being put away", async () => {
    const { give, saved, row } = home();
    const done = await give(0);
    reveal();
    answer(copy.remembered);
    answer(copy.remembered);
    answer(copy.forgot);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(done).toHaveBeenCalledExactlyOnceWith(true);
    expect(saved).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: reviewWords[0].id }), "good");
    expect(row(0)).toMatchObject({ review_count: 1, last_review_grade: "good" });

    const letGo = await give(1);
    reveal();
    fireEvent.click(screen.getByRole("button", { name: english.common.close }));
    answer(copy.remembered);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(letGo).toHaveBeenCalledExactlyOnceWith(false);
    expect(saved).toHaveBeenCalledTimes(1);
    expect(row(1)).toEqual(reviewWords[1]);
  });

  it("not saved: the word is as it was, a capsule again, and the reader is told", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { give, row } = home(async () => { throw new Error("refused"); });
    await give(1);
    reveal();
    answer(copy.remembered);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(copy.notSaved));
    expect(row(1)).toEqual(expect.objectContaining({
      review_count: reviewWords[1].review_count, next_review_at: reviewWords[1].next_review_at,
    }));
    expect(row(1).last_reviewed_at ?? null).toBeNull();
    expect(document.querySelector("[data-capsule-paid]")).toBeNull();
  });

  it("says nothing of energy where the answer paid none", async () => {
    const { give, saved } = home(async (word, grade) => ({ update: nextReview(word, grade), energy: null }));
    await give(0);
    reveal();
    answer(copy.remembered);
    await waitFor(() => expect(saved).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.querySelector("[data-capsule-paid]")).toBeNull();
  });

  it("one that rests is only read again: its meaning, when it comes back, and no keys", async () => {
    const words = reviewWords.map((word, at) => (at === 0 ? { ...word, ...nextReview({}, "again") } : word));
    const { give, saved } = home(undefined, words);
    const done = await give(0);
    expect(card()).toHaveTextContent("美好的巧遇");
    expect(card()).toHaveTextContent("It comes back in 10 min.");
    expect(screen.queryByRole("button", { name: copy.reveal })).toBeNull();
    expect(screen.queryByRole("group", { name: copy.answers })).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(done).toHaveBeenCalledExactlyOnceWith(false));
    expect(saved).not.toHaveBeenCalled();
  });

  it("asks about one at a time, and nothing about a word that is no longer kept", async () => {
    const { page, cookies, give } = home();
    const first = await give(0);
    const second = vi.fn();
    act(() => page.ask(cookies[1], second));
    expect(first).toHaveBeenCalledExactlyOnceWith(false);
    await waitFor(() => expect(card()).toHaveAccessibleName(`${copy.title} lumière`));
    const gone = vi.fn();
    act(() => page.ask({ ...cookies[2], id: "taken away" }, gone));
    expect(second).toHaveBeenCalledExactlyOnceWith(false);
    expect(gone).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("leads to the word itself once its meaning is shown", async () => {
    const { give } = home();
    await give(0);
    expect(screen.queryByRole("link", { name: copy.openWord })).toBeNull();
    reveal();
    expect(screen.getByRole("link", { name: copy.openWord })).toHaveAttribute(
      "href", expect.stringMatching(/^\/vocabulary\?widgetAction=open-word&widgetWordId=review-0&widgetNonce=\d+$/));
  });

  /* A double tap on "See the answer": its second tap comes down where the two
     answers have just appeared, and would answer the word unread. */
  it("does not take the second tap of a double tap for an answer", async () => {
    const { give } = home();
    const done = await give(0);
    reveal();
    const good = screen.getByRole("button", { name: /^I remember/ });
    tap(good, performance.now());
    expect(done).not.toHaveBeenCalled();
    tap(good, performance.now() + 600);
    expect(done).toHaveBeenCalledExactlyOnceWith(true);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  /* And one on the capsule itself: its second tap comes down on the veil, and
     the card was gone as soon as it had come. */
  it("is not put away by the second tap of a double tap on the capsule", async () => {
    const { give } = home();
    const first = performance.now();
    const done = await give(0);
    const veil = card().previousElementSibling!;
    tap(veil, first + 120);
    expect(card()).toHaveAttribute("data-closing", "false");
    tap(veil, performance.now() + 600);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(done).toHaveBeenCalledExactlyOnceWith(false);
  });
});

describe("whoever answers by the keyboard", () => {
  it("is on the meaning once it is shown, and on the next capsule once she has eaten this one", async () => {
    const { give } = home();
    const capsule = screen.getByRole("button", { name: "serendipity" });
    act(() => capsule.focus());
    // jsdom does not know a key from a finger.
    vi.spyOn(capsule, "matches").mockReturnValue(true);
    await give(0);
    reveal();
    expect(document.activeElement).toHaveTextContent("美好的巧遇");
    answer(copy.remembered);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(screen.getByRole("button", { name: "lumière" })).toHaveFocus());
  });

  it("is back on the capsule it was opened from when she lets that go", async () => {
    const { give } = home();
    act(() => screen.getByRole("button", { name: "ciao" }).focus());
    await give(2);
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // A moment after the card has gone, not with it.
    await waitFor(() => expect(screen.getByRole("button", { name: "ciao" })).toHaveFocus());
  });
});

it("lets the capsule go even if the card is put away before it has come up", async () => {
  const frames: FrameRequestCallback[] = [];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((frame) => frames.push(frame));
  const { give } = home();
  const done = await give(0);
  expect(card()).toHaveAttribute("data-visible", "false");
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(done).toHaveBeenCalledExactlyOnceWith(false));
});

describe("icon-only pronunciation of both sides", () => {
  it.each([
    [0, "serendipity", "en-US"], [1, "lumière", "fr-FR"], [2, "ciao", "it-IT"], [3, "你好", "zh-TW"], [4, "mariposa", "es-ES"],
  ])("keeps the saved word's language for row %s", async (index, word, tag) => {
    const { give } = home();
    await give(index as number);
    const button = screen.getByRole("button", { name: `Listen: ${word}` });
    expect(button.textContent).toBe("");
    fireEvent.click(button);
    expect(speak).toHaveBeenCalledWith(word, tag, expect.any(Object));
    reveal();
    const secondary = reviewWords[index as number].translation;
    const second = screen.getByRole("button", { name: `Listen: ${secondary}` });
    expect(second.textContent).toBe("");
    fireEvent.click(second);
    expect(speak).toHaveBeenLastCalledWith(secondary, index === 3 ? "en-US" : "zh-TW", expect.any(Object));
  });
});
