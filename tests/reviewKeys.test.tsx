import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ReviewKeys from "@/components/review/ReviewKeys";
import { setInterfaceLanguage } from "@/lib/appPreferences";

const NOW = Date.parse("2026-12-29T12:00:00.000Z");
const DAY = 86_400_000;
const HELD = {
  review_ease: 2.5, review_repetitions: 2, review_interval: 6, review_count: 3, correct_count: 3, review_lapses: 0,
  last_reviewed_at: new Date(NOW - 6 * DAY).toISOString(), next_review_at: new Date(NOW).toISOString(),
};
const backs = () => screen.getAllByRole("button").map((key) => key.querySelector("[data-comes-back]")?.textContent);

afterEach(() => act(() => setInterfaceLanguage("english")));

describe("the keys of a review", () => {
  it("one key while the card is face down, four once it is turned", () => {
    const reveal = vi.fn();
    const { rerender } = render(<ReviewKeys word={HELD} revealedAt={null} busy={false} onReveal={reveal} onGrade={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Reveal answer" }));
    expect(reveal).toHaveBeenCalledTimes(1);
    rerender(<ReviewKeys word={HELD} revealedAt={NOW} busy={false} onReveal={reveal} onGrade={vi.fn()} />);
    expect(within(screen.getByRole("group", { name: "How well did you remember it?" })).getAllByRole("button")).toHaveLength(4);
  });

  it("each says what it means and when the word comes back", () => {
    render(<ReviewKeys word={HELD} revealedAt={NOW} busy={false} onReveal={vi.fn()} onGrade={vi.fn()} />);
    expect(screen.getAllByRole("button").map((key) => key.textContent)).toEqual([
      "Again Forgot in 10 min", "Hard Difficult in 11 days", "Good Remembered in 15 days", "Easy Very easy in 20 days",
    ]);
  });

  it("says it in the reader's language, and to a word never asked", () => {
    act(() => setInterfaceLanguage("traditional-chinese"));
    const { rerender } = render(<ReviewKeys word={{}} revealedAt={NOW} busy={false} onReveal={vi.fn()} onGrade={vi.fn()} />);
    expect(backs()).toEqual(["10 分鐘後", "1 天後", "1 天後", "4 天後"]);
    act(() => setInterfaceLanguage("french"));
    rerender(<ReviewKeys word={{ ...HELD, review_interval: 120 }} revealedAt={NOW + 114 * DAY} busy={false} onReveal={vi.fn()} onGrade={vi.fn()} />);
    expect(backs()).toEqual(["dans 10 min", "dans 7 mois", "dans 10 mois", "dans 1 an"]);
  });

  it("keeps the key pressed lit while its answer is saved", () => {
    const grade = vi.fn();
    const { rerender } = render(<ReviewKeys word={HELD} revealedAt={NOW} busy={false} onReveal={vi.fn()} onGrade={grade} />);
    fireEvent.click(screen.getByRole("button", { name: /^Good/ }));
    expect(grade).toHaveBeenCalledWith("good", expect.any(HTMLElement));
    rerender(<ReviewKeys word={HELD} revealedAt={NOW} busy onReveal={vi.fn()} onGrade={grade} />);
    expect(screen.getAllByRole("button").map((key) => key.hasAttribute("data-picked"))).toEqual([false, false, true, false]);
    expect(screen.getByRole("button", { name: /^Good/ })).toBeDisabled();
  });

  /* A double tap on "Reveal answer": its second tap comes down where the
     four keys have just appeared, and would grade the word unread. */
  it("does not take the second tap of a double tap for a grade", () => {
    const grade = vi.fn();
    const { rerender } = render(<ReviewKeys word={HELD} revealedAt={null} busy={false} onReveal={vi.fn()} onGrade={grade} />);
    rerender(<ReviewKeys word={HELD} revealedAt={NOW} busy={false} onReveal={vi.fn()} onGrade={grade} />);
    const good = screen.getByRole("button", { name: /^Good/ });
    /* jsdom's events keep a clock of their own; a browser's share the page's. */
    const tap = (after: number) => {
      const down = new Event("pointerdown", { bubbles: true });
      Object.defineProperty(down, "timeStamp", { value: performance.now() + after });
      fireEvent(good, down);
      fireEvent.click(good);
    };
    tap(0);
    expect(grade).not.toHaveBeenCalled();
    // The next one is meant.
    tap(600);
    expect(grade).toHaveBeenCalledTimes(1);
  });

  it("says a failed save above the keys, where it is seen", () => {
    render(<ReviewKeys word={HELD} revealedAt={NOW} busy={false} error="Unable to save this review." note="Kept on this phone" onReveal={vi.fn()} onGrade={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Unable to save this review.");
    expect(screen.queryByText("Kept on this phone")).toBeNull();
  });
});
