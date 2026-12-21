import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* A reminder opens the one card it named, and a welcome back the easiest
   three (Chi, 2026-12-21); the rest of what is due is offered after. */

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: ReactNode; href: string }) => <a href={href} {...props}>{children}</a>,
}));
const query = vi.hoisted(() => ({ value: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query.value) }));
vi.mock("@/contexts/InterfaceModeContext", () => ({ useInterfaceMode: () => ({ isCosmic: false }) }));
vi.mock("@/components/foundation/layout/Screen", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/cosmic/MissionLaunchStage", () => ({ default: () => null }));
vi.mock("@/components/cosmic/MissionCompleteStage", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/lib/speech", async (original) => ({ ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn() }));
const words = vi.hoisted(() => ({ due: [] as unknown[], all: [] as unknown[] }));
vi.mock("@/lib/review/getTodaysReview", () => ({ getReviewWords: vi.fn(async () => ({ due: words.due, all: words.all })) }));
const saving = vi.hoisted(() => ({ saveReviewResult: vi.fn(async () => ({})), beginReviewRound: vi.fn(async (ids: string[]) => { void ids; }) }));
vi.mock("@/lib/review/saveReviewResult", () => saving);

import ReviewPage from "@/app/(protected)/review/page";

const ID = "7d4f8a2e-3b1c-4d5e-9f60-1a2b3c4d5e6f";
const word = (id: string, term: string, hard = 1) => ({ id, term, termLanguage: "en", translation: `the ${term}`, translationLanguage: "zh-TW", hard });
const others = ["window", "friend", "coffee", "weekend"].map((term, at) => word(`w${at}`, term, at + 2));

const dealt = () => waitFor(() => expect(saving.beginReviewRound).toHaveBeenCalled());

beforeEach(() => { saving.beginReviewRound.mockClear(); saving.saveReviewResult.mockClear(); });

describe("a review that begins by itself", () => {
  it("deals only the reminder's word, then offers the rest", async () => {
    query.value = `scope=word:${ID}`;
    words.due = [word(ID, "umbrella"), ...others];
    words.all = words.due;
    render(<ReviewPage />);
    await dealt();
    expect(saving.beginReviewRound.mock.calls[0][0]).toEqual([ID]);
    fireEvent.click(await screen.findByRole("button", { name: "Reveal answer" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Good/ }));
    const rest = await screen.findByRole("button", { name: "Go on with 4 more cards" });
    // Finished, it is not dealt again by itself.
    await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
    expect(saving.beginReviewRound).toHaveBeenCalledTimes(1);
    fireEvent.click(rest);
    await waitFor(() => expect(saving.beginReviewRound).toHaveBeenCalledTimes(2));
    expect(saving.beginReviewRound.mock.calls[1][0]).toEqual(["w0", "w1", "w2", "w3"]);
  });

  it("deals the three easiest", async () => {
    query.value = "scope=easy";
    words.due = [...others].reverse();
    words.all = words.due;
    render(<ReviewPage />);
    await dealt();
    expect(saving.beginReviewRound.mock.calls[0][0].toSorted()).toEqual(["w0", "w1", "w2"]);
  });

  it("is the ordinary page when that word is gone", async () => {
    query.value = `scope=word:${ID}`;
    words.due = others;
    words.all = others;
    render(<ReviewPage />);
    await screen.findByRole("list", { name: "Words due today" });
    expect(saving.beginReviewRound).not.toHaveBeenCalled();
  });
});
