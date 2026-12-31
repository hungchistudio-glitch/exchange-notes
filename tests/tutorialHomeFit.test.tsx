import { act, render } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   The tour, fitted to the new home screen (Chi, 2026-10-03:
   "確定教學互動是否要更新更正")

   The home screen changed under the tour: the cookie tray became floating
   cookies, a star took the top-right corner, and the search lifts Yumi to
   the top of the screen — where the tour's card stands. Chi's choices: say
   how to feed and show it with one cookie; put the search away for that
   step; and shrink the card to a strip while the reader types. Since the
   sixth edition (2026-12-09) feeding is a one-time tip, and the cookie shows
   it; since 2026-12-30 she asks a cookie's word before she eats it.
   ========================================================= */

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));

import english from "@/lib/i18n/en";
import zhTW from "@/lib/i18n/zh-TW";
import { COACH_FINISHED, setCoachStep, setShownTip } from "@/lib/home/tutorialCoach";
import { onHomeSearchDismiss } from "@/lib/home/homeMoments";
import TutorialCoach, { COACH_STEPS } from "@/components/tutorial/TutorialCoach";

const KEEP = COACH_STEPS.findIndex(step => step.key === "keep");

afterEach(() => {
  setCoachStep(COACH_FINISHED);
  setShownTip(null);
  vi.useRealTimers();
});

/* Feeding is a one-time tip since the sixth edition (PageTip.tsx). */
describe("the feed tip", () => {
  it("says how to feed with the cookies there are now", () => {
    expect(english.tutorial.coach.steps.feed.body).toMatch(/Drag one onto me/);
    expect(english.tutorial.coach.steps.feed.body).toMatch(/ask what it means first/);
    expect(zhTW.tutorial.coach.steps.feed.body).toMatch(/拖到我身上/);
    expect(zhTW.tutorial.coach.steps.feed.body).toMatch(/先問你意思/);
  });

  it("leaves the search alone while the reader is keeping a word", () => {
    vi.useFakeTimers();
    /* The keep step: the answer is still what the reader is saving. */
    setCoachStep(KEEP);
    const dismissed = vi.fn();
    const stop = onHomeSearchDismiss(dismissed);

    render(
      <TutorialCoach pathname="/home" interfaceMode="standard" onSetMode={vi.fn()} onNavigate={vi.fn()} />,
    );
    act(() => vi.advanceTimersByTime(5_000));

    expect(dismissed).not.toHaveBeenCalled();
    stop();
  });
});

describe("the card on the home screen", () => {
  it("is marked for the cookies to avoid and for Yumi to keep below", () => {
    setCoachStep(0);
    const { container } = render(
      <TutorialCoach pathname="/home" interfaceMode="standard" onSetMode={vi.fn()} onNavigate={vi.fn()} />,
    );
    const card = container.querySelector("[data-coach-card]");
    expect(card).not.toBeNull();
    expect(card).toHaveAttribute("data-yumi-protected");
  });
});

/* ---------- the demonstrating cookie ---------- */

vi.mock("@/hooks/i18n/useTranslation", () => ({ default: () => ({ language: "english", t: english }) }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "it", supportLanguage: "zh-TW" }) }));
vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => null }));

const { default: FloatingCookieField } = await import("@/components/home/yumi/FloatingCookieField");
const { reviewWords } = await import("@/components/home/yumi/reviewWords");
const { buildCookies } = await import("@/lib/pet/moodEngine");

function cookies(mode = "rest", words = reviewWords) {
  const stageRef = createRef<HTMLDivElement>();
  const list = buildCookies(words);
  const view = render(
    <div ref={stageRef} data-yumi-mode={mode}>
      <FloatingCookieField stageRef={stageRef} cookies={list} ask={vi.fn()} onFeed={vi.fn()} />
    </div>,
  );
  return { ...view, list };
}

describe("the demonstrating cookie", () => {
  beforeEach(() => {
    setCoachStep(COACH_FINISHED);
    setShownTip(null);
  });

  it("is the first cookie, only while the feed tip is up", () => {
    act(() => setShownTip("feed"));
    const { list, unmount } = cookies();
    const hinted = document.querySelectorAll("[data-hint='feed']");
    expect(hinted).toHaveLength(1);
    expect(hinted[0]).toHaveAttribute("data-floating-cookie", list[0].id);
    unmount();
  });

  it("is one that can be asked, never one that rests", () => {
    act(() => setShownTip("feed"));
    const forgotten = {
      ...reviewWords[0],
      last_review_grade: "again" as const,
      last_reviewed_at: new Date().toISOString(),
      next_review_at: new Date(Date.now() + 9 * 60_000).toISOString(),
    };
    const { list, unmount } = cookies("rest", [forgotten, ...reviewWords.slice(1)]);
    expect(list[0].restsUntil).toBeDefined();
    expect(document.querySelector("[data-hint='feed']")).toHaveAttribute("data-floating-cookie", list[1].id);
    unmount();
  });

  it("is not shown otherwise", () => {
    const { unmount } = cookies();
    expect(document.querySelector("[data-hint='feed']")).toBeNull();
    unmount();
  });

  it("is not shown while the search is up", () => {
    act(() => setShownTip("feed"));
    const { unmount } = cookies("answering");
    expect(document.querySelector("[data-hint='feed']")).toBeNull();
    unmount();
  });
});
