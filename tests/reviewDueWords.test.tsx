import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

/* =========================================================
   Which words are waiting (Chi, 2026-11-13)

   A first reader was told one card was ready for review and could not tell
   which. The slab names the first few due words, and how many more.
   ========================================================= */

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/contexts/InterfaceModeContext", () => ({ useInterfaceMode: () => ({ isCosmic: false }) }));
vi.mock("@/components/foundation/layout/Screen", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/cosmic/MissionLaunchStage", () => ({ default: () => null }));
vi.mock("@/components/cosmic/MissionCompleteStage", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/language/LanguageOriginBadge", () => ({
  default: ({ language }: { language: string }) => <span>{language}</span>,
}));
vi.mock("@/lib/speech", async (original) => ({
  ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn() }));

const words = vi.hoisted(() => ({ due: [] as unknown[] }));
const search = vi.hoisted(() => ({ openSearch: vi.fn() }));

vi.mock("@/contexts/LexiconSearchContext", () => ({
  useLexiconSearchSheet: () => ({ openSearch: search.openSearch }),
}));
vi.mock("@/contexts/LearningLanguageContext", async (original) => ({
  ...(await original<typeof import("@/contexts/LearningLanguageContext")>()),
  useLearningLanguageContext: () => ({ learningLanguage: "fr", nativeLanguage: "en" }),
}));

vi.mock("@/lib/review/getTodaysReview", () => ({
  getTodaysReview: vi.fn(async () => words.due),
  getAllReviewWords: vi.fn(async () => words.due),
  getReviewWords: vi.fn(async () => ({ due: words.due, all: words.due })),
}));
vi.mock("@/lib/review/saveReviewResult", () => ({
  saveReviewResult: vi.fn(),
  beginReviewRound: vi.fn(),
}));

import ReviewPage from "@/app/(protected)/review/page";

function word(id: string, term: string) {
  return { id, term, termLanguage: "fr", translation: term, translationLanguage: "en" };
}

describe("the review slab", () => {
  it("names the one word that is ready, with a singular label", async () => {
    words.due = [word("1", "bonjour")];

    render(<ReviewPage />);

    const list = await screen.findByRole("list", { name: "Words due today" });
    expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["bonjour"]);
    expect(screen.getByText("Card ready")).toBeInTheDocument();
  });

  it("names the first six and counts the rest", async () => {
    words.due = ["un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit"].map((term, index) =>
      word(String(index), term),
    );

    render(<ReviewPage />);

    const list = await screen.findByRole("list", { name: "Words due today" });
    const items = within(list).getAllByRole("listitem").map((item) => item.textContent);
    expect(items).toEqual(["un", "deux", "trois", "quatre", "cinq", "six", "+2 more"]);
    expect(screen.getByText("Cards ready")).toBeInTheDocument();
  });
});

/* Chi, 2026-12-05: review 按下去因為沒單字，所以也許可以有提示存取新單字. */
describe("before the first word", () => {
  it("says there is nothing to review and offers the lookup, not a slab of zeros", async () => {
    words.due = [];

    render(<ReviewPage />);

    expect(
      await screen.findByRole("heading", { name: "Nothing to review yet" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Cards ready")).toBeNull();
    expect(screen.queryByRole("link", { name: "Listen" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Look up a word" }));
    expect(search.openSearch).toHaveBeenLastCalledWith();

    fireEvent.click(screen.getByRole("button", { name: "Photograph" }));
    expect(search.openSearch).toHaveBeenLastCalledWith({ camera: true });

    // Six everyday words in the language being learned, each one tap away.
    fireEvent.click(screen.getByRole("button", { name: "Look up café" }));
    expect(search.openSearch).toHaveBeenLastCalledWith({ query: "café", autoSubmit: true });
  });
});
