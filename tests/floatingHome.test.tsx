import { act, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FloatingCookieField from "@/components/home/yumi/FloatingCookieField";
import HomeGatherStar from "@/components/home/yumi/HomeGatherStar";
import { reviewWords } from "@/components/home/yumi/reviewWords";
import type { AskCapsule } from "@/components/pet/useCapsuleQuestion";
import { buildCookies } from "@/lib/pet/moodEngine";
import type { Cookie } from "@/lib/pet/types";
import english from "@/lib/i18n/en";

vi.mock("@/hooks/i18n/useTranslation", () => ({ default: () => ({ language: "english", t: english }) }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "it", supportLanguage: "zh-TW" }) }));
vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => null }));

/** The field, and what she would ask: the answer is given by the test (`answer`). */
function field(cookies: Cookie[] = buildCookies(reviewWords)) {
  const stageRef = createRef<HTMLDivElement>();
  const onFeed = vi.fn();
  const asked: { word: string; answer: (eaten: boolean) => void }[] = [];
  const ask: AskCapsule = (cookie, done) => { asked.push({ word: cookie.word, answer: (eaten) => act(() => done(eaten)) }); };
  const view = render(<div ref={stageRef} data-yumi-mode="rest">
    <FloatingCookieField stageRef={stageRef} cookies={cookies} ask={ask} onFeed={onFeed} />
    <HomeGatherStar />
  </div>);
  return { ...view, stageRef, onFeed, asked, cookies };
}
const layer = () => document.querySelector("[data-floating-field]");
/* The browser's own frames would run the physics under the test. */
beforeEach(() => { vi.restoreAllMocks(); });

describe("real home cookies", () => {
  it("gathers with one star press, then scatters automatically without feeding", () => {
    vi.useFakeTimers();
    const { onFeed, unmount } = field();
    try {
      fireEvent.click(screen.getByRole("button", { name: "Gather and scatter capsules" }));
      expect(document.querySelector("[data-floating-field]")).toHaveAttribute("data-gathering");
      act(() => vi.advanceTimersByTime(1800));
      expect(document.querySelector("[data-floating-field]")).not.toHaveAttribute("data-gathering");
      expect(onFeed).not.toHaveBeenCalled();
    } finally { unmount(); vi.useRealTimers(); }
  });

  it("restarts a star pulse on another press and cancels it when search opens", async () => {
    vi.useFakeTimers();
    const { stageRef, unmount } = field();
    try {
      const star = screen.getByRole("button", { name: "Gather and scatter capsules" });
      fireEvent.click(star);
      act(() => vi.advanceTimersByTime(1000));
      fireEvent.click(star);
      act(() => vi.advanceTimersByTime(1000));
      expect(document.querySelector("[data-floating-field]")).toHaveAttribute("data-gathering");
      await act(async () => { stageRef.current!.dataset.yumiMode = "answering"; });
      expect(document.querySelector("[data-floating-field]")).not.toHaveAttribute("data-gathering");
      act(() => vi.advanceTimersByTime(2000));
      expect(document.querySelector("[data-floating-field]")).not.toHaveAttribute("data-gathering");
    } finally { unmount(); vi.useRealTimers(); }
  });

  /* Chi, 2026-12-30: 餵食就是複習 · 嘴邊先問一次. */
  it("shows up to twelve real words, and asks the one tapped before she eats it", () => {
    const { asked, onFeed } = field();
    expect(document.querySelectorAll("[data-floating-cookie]")).toHaveLength(12);
    fireEvent.click(screen.getByRole("button", { name: "lumière" }));
    expect(asked.map(({ word }) => word)).toEqual(["lumière"]);
    expect(onFeed).not.toHaveBeenCalled();
    // One at a time: the others are out of reach until she has her answer.
    expect(layer()).toHaveAttribute("inert");

    asked[0].answer(true);
    expect(onFeed).toHaveBeenCalledTimes(1);
    expect(onFeed.mock.calls[0][0].word).toBe("lumière");
    expect(layer()).not.toHaveAttribute("inert");
  });

  it("keeps a word that was forgotten, to be given to her again", () => {
    const { asked, onFeed } = field();
    fireEvent.click(screen.getByRole("button", { name: "ciao" }));
    asked[0].answer(false);
    expect(onFeed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "ciao" }));
    expect(asked).toHaveLength(2);
    asked[1].answer(true);
    expect(onFeed).toHaveBeenCalledTimes(1);
  });

  it("marks one forgotten a moment ago as resting, but not while she asks about it", () => {
    const words = reviewWords.map((word, at) => at === 2
      ? { ...word, last_review_grade: "again" as const, last_reviewed_at: new Date().toISOString(), next_review_at: new Date(Date.now() + 9 * 60_000).toISOString() }
      : word);
    const { asked } = field(buildCookies(words));
    const resting = screen.getByRole("button", { name: "ciao" });
    expect(resting).toHaveAttribute("data-resting");
    expect(document.querySelectorAll("[data-resting]")).toHaveLength(1);
    fireEvent.click(resting);
    expect(asked).toHaveLength(1);
    expect(resting).not.toHaveAttribute("data-resting");
  });

  /* Chi, 2026-12-13: 點寵物時優先算點到寵物. The stage answers for the pet
     (YumiRingOverlay); a key on the capsule is still for its word. */
  it("gives a tap to the pet under it, and keeps the word for a key or a tap anywhere else", () => {
    const { stageRef, asked } = field();
    const tapped: Array<{ x: number; y: number }> = [];
    let petThere = true;
    stageRef.current!.addEventListener("yumi-piece-tap", event => {
      tapped.push((event as CustomEvent<{ x: number; y: number }>).detail);
      if (petThere) event.preventDefault();
    });
    const capsule = screen.getByRole("button", { name: "lumière" });
    fireEvent.click(capsule, { detail: 1, clientX: 120, clientY: 80 });
    expect(tapped).toEqual([{ x: 120, y: 80 }]);
    expect(asked).toHaveLength(0);
    // Enter or Space on the capsule: its word, whoever is behind it.
    fireEvent.click(capsule, { detail: 0 });
    expect(tapped).toHaveLength(1);
    expect(asked).toHaveLength(1);
    asked[0].answer(false);
    petThere = false;
    fireEvent.click(capsule, { detail: 1, clientX: 300, clientY: 40 });
    expect(tapped).toHaveLength(2);
    expect(asked).toHaveLength(2);
  });

  /* She reaches for one by herself every few seconds, and used to eat it:
     a word nobody had been asked was gone. */
  it("never asks and never feeds because she reached for one herself", () => {
    const { asked, onFeed } = field();
    const cookie = screen.getByRole("button", { name: "ciao" });
    act(() => { cookie.dispatchEvent(new CustomEvent("yumi-cookie-nudge", { bubbles: true })); });
    expect(asked).toHaveLength(0);
    expect(onFeed).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "ciao" })).toBeInTheDocument();
  });

  it("only gives her a completed drag onto her, never a cancelled gesture", () => {
    let frame: FrameRequestCallback = () => {};
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => { frame = callback; return 1; });
    const { stageRef, asked, onFeed } = field();
    stageRef.current!.style.setProperty("--yumi-x", "200px");
    stageRef.current!.style.setProperty("--yumi-y", "300px");
    act(() => frame(performance.now()));
    const cookie = screen.getByRole("button", { name: "ciao" });
    function pointer(type: string, x: number, y: number) {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
      Object.defineProperty(event, "pointerId", { value: 1 });
      act(() => cookie.dispatchEvent(event));
    }
    pointer("pointerdown", 70, 130);
    pointer("pointermove", 200, 300);
    pointer("pointercancel", 200, 300);
    pointer("pointerup", 200, 300);
    expect(asked).toHaveLength(0);
    pointer("pointerdown", 70, 130);
    pointer("pointermove", 200, 300);
    pointer("pointerup", 200, 300);
    expect(asked).toHaveLength(1);
    // The click a browser sends after the finger is the same gesture.
    fireEvent.click(cookie, { detail: 1 });
    expect(asked).toHaveLength(1);
    asked[0].answer(true);
    expect(onFeed).toHaveBeenCalledTimes(1);
  });

  it("makes cookies inert while navigation or search owns the screen", async () => {
    const { stageRef } = field();
    await act(async () => { stageRef.current!.dataset.yumiMode = "open"; });
    expect(document.querySelector("[data-floating-field]")).toHaveAttribute("inert");
    await act(async () => { stageRef.current!.dataset.yumiMode = "answering"; });
    expect(document.querySelector("[data-floating-field]")).toHaveAttribute("inert");
  });
});
