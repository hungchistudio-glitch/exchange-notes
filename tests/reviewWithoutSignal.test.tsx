import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { STORES, clearStore } from "@/lib/offline/db";
import { readOutbox } from "@/lib/offline/vocabulary";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   A review with no signal (Chi, 2026-12-29: 沒訊號也能複習)

   The page asked the server for the words and said it could not load them,
   while every one of them was on the phone and on the library's page. It
   deals from those now, keeps the answers, and says so.
   ========================================================= */

const mocks = vi.hoisted(() => ({
  library: { items: [] as unknown[], loading: false, updateItem: vi.fn() },
  read: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: ReactNode; href: string }) => <a href={href} {...props}>{children}</a>,
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/contexts/InterfaceModeContext", () => ({ useInterfaceMode: () => ({ isCosmic: false }) }));
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => mocks.library, useVocabulary: () => mocks.library }));
vi.mock("@/components/foundation/layout/Screen", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/review/WeakSpotRadar", () => ({ default: () => null }));
vi.mock("@/components/review/MilestoneBanner", () => ({ default: () => null }));
vi.mock("@/lib/speech", async (original) => ({ ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn() }));
vi.mock("@/lib/review/getTodaysReview", async (original) => ({
  ...(await original<typeof import("@/lib/review/getTodaysReview")>()), getReviewWords: mocks.read }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: "user-1" } } } }) }, rpc: mocks.rpc }),
}));

import ReviewPage from "@/app/(protected)/review/page";

const DAY = 86_400_000;
const word = (id: string, daysOverdue: number) => ({
  id, word: `word-${id}`, translation: `meaning-${id}`, word_language: "fr", translation_language: "en",
  texts: { fr: `word-${id}`, en: `meaning-${id}` }, examples: {}, status: "learning", created_at: "2026-12-01T00:00:00.000Z",
  review_ease: 2.5, review_repetitions: 2, review_interval: 6, review_count: 2, correct_count: 2, review_lapses: 0, retention_score: 80,
  last_reviewed_at: new Date(Date.now() - (6 + daysOverdue) * DAY).toISOString(),
  next_review_at: new Date(Date.now() - daysOverdue * DAY).toISOString(),
}) as unknown as VocabularyItem;

beforeEach(async () => {
  vi.clearAllMocks();
  await clearStore(STORES.outbox);
  mocks.library.items = [word("b", 1), word("a", 2)];
  mocks.library.loading = false;
  mocks.read.mockRejectedValue(new TypeError("Failed to fetch"));
  mocks.rpc.mockResolvedValue({ data: null, error: { message: "TypeError: Failed to fetch", code: "" }, status: 0 });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

const start = () => screen.findByRole("button", { name: /Start review/i });

describe("with no signal", () => {
  it("deals the words on the phone, keeps the answers, and says where they are", async () => {
    render(<ReviewPage />);
    const key = await start();
    expect(key).toBeEnabled();
    expect(screen.queryByText(/Unable to load/i)).toBeNull();
    fireEvent.click(key);

    // The longest overdue first, as anywhere else.
    fireEvent.click(await screen.findByRole("button", { name: /Reveal answer/i }));
    expect(screen.getByText("word-a")).toBeInTheDocument();
    expect(screen.getByText("Kept on this phone, and sent when there is a signal")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Good Remembered/i }));

    // Every other card asks the word from its meaning.
    await screen.findByText("meaning-b");
    fireEvent.click(await screen.findByRole("button", { name: /Reveal answer/i }));
    fireEvent.click(screen.getByRole("button", { name: /Again/i }));

    expect(await screen.findByText(/^2 answers are on this phone until there is a signal/)).toBeInTheDocument();
    const kept = await readOutbox();
    expect(kept.map(({ kind }) => kind)).toEqual(["round", "review", "review"]);
    expect(kept.slice(1)).toMatchObject([{ itemId: "a", grade: "good" }, { itemId: "b", grade: "again" }]);
    // And the library everywhere else in the app already has their new places.
    expect(mocks.library.updateItem.mock.calls.map(([item]) => [item.id, item.review_count, item.review_interval])).toEqual([["a", 3, expect.any(Number)], ["b", 3, 0.007]]);
  });

  it("shows them before the server has answered, and what it says once it has", async () => {
    let answer!: (words: unknown) => void;
    mocks.read.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    render(<ReviewPage />);
    expect((await start()).textContent).toContain("2");
    answer({ due: [], all: [{ id: "a", term: "word-a", termLanguage: "fr", translation: "meaning-a", translationLanguage: "en" }], met: 0 });
    await waitFor(async () => expect(await start()).toBeDisabled());
  });

  it("says it cannot load them only where there are none on the phone either", async () => {
    mocks.library.items = [];
    render(<ReviewPage />);
    expect(await screen.findByText(/Unable to load/i)).toBeInTheDocument();
  });

  it("waits for the phone's own copy before saying so", async () => {
    mocks.library.items = [];
    mocks.library.loading = true;
    const { rerender } = render(<ReviewPage />);
    await waitFor(() => expect(mocks.read).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByText(/Unable to load/i)).toBeNull();
    mocks.library = { ...mocks.library, items: [word("a", 2)], loading: false };
    rerender(<ReviewPage />);
    await waitFor(async () => expect(await start()).toBeEnabled());
  });
});
