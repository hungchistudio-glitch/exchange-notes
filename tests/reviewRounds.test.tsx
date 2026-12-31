import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* A round is at most twenty cards, and the next is offered when it is done
   (Chi, 2026-12-27: 每輪最多 20 張，做完再問要不要下一輪). */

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
const words = vi.hoisted(() => ({ due: [] as unknown[], all: [] as unknown[], met: 0 }));
vi.mock("@/lib/review/getTodaysReview", () => ({ getReviewWords: vi.fn(async () => words) }));
const saving = vi.hoisted(() => ({ gradeCard: vi.fn(async () => ({ update: {} })), beginReviewRound: vi.fn(async (ids: string[]) => { void ids; }) }));
vi.mock("@/lib/review/saveReviewResult", () => saving);

import ReviewPage from "@/app/(protected)/review/page";

const word = (id: string, fresh: boolean, lastAsked = 0) =>
  ({ id, term: id, termLanguage: "en", translation: `the ${id}`, translationLanguage: "zh-TW", fresh, lastAsked });
const many = (count: number, name: string, fresh: boolean) => Array.from({ length: count }, (_, at) => word(`${name}${at}`, fresh, fresh ? 0 : 1_000 + at));
const dealt = (round: number) => saving.beginReviewRound.mock.calls[round][0];

async function finishRound(cards: number) {
  for (let at = 0; at < cards; at += 1) {
    fireEvent.click(await screen.findByRole("button", { name: "Reveal answer" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Good/ }));
  }
}

beforeEach(() => { saving.beginReviewRound.mockClear(); saving.gradeCard.mockClear(); words.met = 0; });

describe("a day with hundreds of words due", () => {
  it("is what is to review and ten new ones, dealt twenty at a time", async () => {
    words.due = [...many(13, "old", false), ...many(960, "new", true)];
    words.all = words.due;
    render(<ReviewPage />);

    expect(await screen.findByText("13 to review · 10 new")).toBeInTheDocument();
    expect(screen.getByText("950 more new words are waiting. Up to 10 come out a day.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Start review/ }));
    await waitFor(() => expect(saving.beginReviewRound).toHaveBeenCalledTimes(1));
    expect(dealt(0)).toHaveLength(20);
    expect(dealt(0).slice(0, 13)).toEqual(words.due.slice(0, 13).map((one) => (one as { id: string }).id));

    await finishRound(20);
    fireEvent.click(await screen.findByRole("button", { name: "Go on with 3 more cards" }));
    await waitFor(() => expect(saving.beginReviewRound).toHaveBeenCalledTimes(2));
    expect(dealt(1)).toEqual(["new7", "new8", "new9"]);

    // Those done, today is done: nothing more is offered.
    await finishRound(3);
    await screen.findByText("Nice work.");
    expect(screen.queryByRole("button", { name: /Go on with/ })).toBeNull();
  }, 20_000);

  /* Chi, 2026-12-31: 快速分類. */
  it("offers to sort them first, while more are waiting than a day brings out", async () => {
    words.due = [...many(13, "old", false), ...many(960, "new", true)];
    words.all = [...words.due, { ...word("sorted", true), sorted: "later" }];
    const page = render(<ReviewPage />);
    const way = await screen.findByRole("link", { name: /^Quick sort/ });
    expect(way).toHaveTextContent("960 words have never come up yet.");
    expect(way).toHaveAttribute("href", "/review/sort?from=review");
    page.unmount();

    // Ten come out today anyway: there is nothing to gain.
    words.due = many(10, "new", true);
    words.all = words.due;
    render(<ReviewPage />);
    await waitFor(() => expect(screen.getByRole("button", { name: /Start review/ })).toBeEnabled());
    expect(screen.queryByRole("link", { name: /^Quick sort/ })).toBeNull();
  });

  it("deals free practice twenty at a time too, what has gone unasked longest first", async () => {
    words.due = [];
    words.all = [word("today", false, 9_000), ...many(30, "old", false), word("never", true)];
    render(<ReviewPage />);
    // The key is there before the words are, and cannot be pressed until they are.
    const practise = await screen.findByRole("button", { name: /Practice all words/ });
    await waitFor(() => expect(practise).toBeEnabled());
    fireEvent.click(practise);
    await waitFor(() => expect(saving.beginReviewRound).toHaveBeenCalledTimes(1));
    expect(dealt(0)).toHaveLength(20);
    expect(dealt(0).slice(0, 2)).toEqual(["never", "old0"]);
    expect(dealt(0)).not.toContain("today");
  });
});
