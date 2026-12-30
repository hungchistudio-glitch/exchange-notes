import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* What a review pays is said where it is earned (Chi, 2026-12-28: 每答一個字
   都有能量，忘記也有 · 做完整輪再加碼 · 複習也讓寵物長大). The rules are the
   database's (supabase/tests/review_pays.sql); this is what the page makes of
   its answers. */

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: ReactNode; href: string }) => <a href={href} {...props}>{children}</a>,
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/contexts/InterfaceModeContext", () => ({ useInterfaceMode: () => ({ isCosmic: false }) }));
vi.mock("@/components/foundation/layout/Screen", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/cosmic/MissionLaunchStage", () => ({ default: () => null }));
vi.mock("@/components/cosmic/MissionCompleteStage", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/pronunciation/PronunciationBlock", () => ({ default: () => null }));
vi.mock("@/lib/speech", async (original) => ({ ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn() }));
const words = vi.hoisted(() => {
  const card = (id: string) => ({ id, term: id, termLanguage: "en", translation: `the ${id}`, translationLanguage: "zh-TW", fresh: false, lastAsked: 1 });
  const all = ["one", "two", "three", "four"].map(card);
  return { due: all, all, met: 0 };
});
vi.mock("@/lib/review/getTodaysReview", () => ({ getReviewWords: vi.fn(async () => words) }));
type Paid = { energy?: number | null; bonus?: number };
const saving = vi.hoisted(() => ({ gradeCard: vi.fn(), beginReviewRound: vi.fn(async () => undefined) }));
vi.mock("@/lib/review/saveReviewResult", () => saving);

import ReviewPage from "@/app/(protected)/review/page";
import { energyIsToldElsewhere, takeTold } from "@/lib/shop/energy";
import { familyForPreview } from "@/lib/shop/family";

const answers = (...paid: Paid[]) => {
  saving.gradeCard.mockReset();
  for (const one of paid) saving.gradeCard.mockResolvedValueOnce({ update: {}, ...one });
};
const counter = () => document.querySelector("[data-review-earned]")?.textContent;

async function begin() {
  const view = render(<ReviewPage />);
  const start = await screen.findByRole("button", { name: /Start review/ });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  await screen.findByRole("button", { name: "Reveal answer" });
  return view;
}
async function answer(grade: RegExp) {
  fireEvent.click(await screen.findByRole("button", { name: "Reveal answer" }));
  fireEvent.click(await screen.findByRole("button", { name: grade }));
}
const ended = () => screen.findByText("Nice work.");

beforeEach(() => { takeTold(0); familyForPreview({ companions: {} }); });

describe("what a review pays", () => {
  it("is counted beside the cards as they are answered, forgotten ones too, and added up at the end", async () => {
    answers({ energy: 3 }, { energy: 3 }, { energy: 3 }, { energy: 3, bonus: 3 });
    expect(energyIsToldElsewhere()).toBe(false);
    await begin();
    // The reward card waits while the page says it itself.
    await waitFor(() => expect(energyIsToldElsewhere()).toBe(true));
    expect(counter()).toBe("0");

    await answer(/^Good/);
    await waitFor(() => expect(counter()).toBe("+3"));
    await answer(/^Again/);
    await waitFor(() => expect(counter()).toBe("+6"));
    await answer(/^Good/);
    await waitFor(() => expect(counter()).toBe("+9"));
    await answer(/^Easy/);

    await ended();
    expect(document.querySelector("[data-review-paid]")).toHaveAttribute("data-review-paid", "15");
    expect(screen.getByText("4 words +12")).toBeInTheDocument();
    expect(screen.getByText("whole round +3")).toBeInTheDocument();
    // Over: the card may look again, and leaves out all of it.
    expect(energyIsToldElsewhere()).toBe(false);
    expect(takeTold(15)).toBe(15);
  });

  it("says why there was nothing, and says nothing of a database that does not", async () => {
    answers({ energy: null }, { energy: null }, { energy: null }, { energy: null, bonus: 0 });
    const again = await begin();
    for (let at = 0; at < 4; at += 1) await answer(/^Good/);
    await ended();
    expect(screen.getByText("You had already answered these today. They pay again tomorrow.")).toBeInTheDocument();
    again.unmount();

    answers({ energy: 0 }, { energy: 0 }, { energy: 0 }, { energy: 0, bonus: 0 });
    const full = await begin();
    for (let at = 0; at < 4; at += 1) await answer(/^Good/);
    await ended();
    expect(screen.getByText("You have all 333 capsules a day of reviewing can give. More tomorrow.")).toBeInTheDocument();
    full.unmount();

    answers({}, {}, {}, {});
    await begin();
    for (let at = 0; at < 4; at += 1) await answer(/^Good/);
    await ended();
    expect(document.querySelector("[data-review-paid]")).toBeNull();
  });

  it("lets go of the reward card when the page is left half way, with what was shown so far", async () => {
    answers({ energy: 3 });
    const view = await begin();
    await answer(/^Good/);
    await waitFor(() => expect(counter()).toBe("+3"));
    await act(async () => { view.unmount(); });
    expect(energyIsToldElsewhere()).toBe(false);
    expect(takeTold(30)).toBe(3);
  });

  it("shows who it fed, and how far they are from their next form", async () => {
    // 30 words kept, and 6 already answered: 32 in all. Four more answers make it 33, its third form.
    familyForPreview({ companions: { "pal-fox": { since: 0, words: 30, reviewed: 6 } }, seen: { "pal-fox": { stage: 1, day: 0 } } });
    answers({ energy: 3 }, { energy: 3 }, { energy: 0 }, { energy: 3, bonus: 3 });
    const grown = await begin();
    for (let at = 0; at < 4; at += 1) await answer(/^Good/);
    await ended();
    expect(await screen.findByText(/is ready to evolve! Go home and tap it to begin\./)).toBeInTheDocument();
    grown.unmount();

    familyForPreview({ companions: { "pal-fox": { since: 0, words: 20, reviewed: 0 } }, seen: { "pal-fox": { stage: 1, day: 0 } } });
    answers({ energy: 3 }, { energy: null }, { energy: 3 }, { energy: 3, bonus: 3 });
    await begin();
    for (let at = 0; at < 4; at += 1) await answer(/^Good/);
    await ended();
    expect(await screen.findByText(/grew a little too\. Keep 12 more words and it evolves\./)).toBeInTheDocument();
  });
});
