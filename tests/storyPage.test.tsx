import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* Today's short story on the screen (Chi, 2026-12-31: 點字可以查、可以聽，
   讀完就算複習過): what reading it says of each word, and what it does when
   something is in the way. */

vi.mock("next/link", () => ({ default: ({ children, href, ...props }: { children: ReactNode; href: string }) => <a href={href} {...props}>{children}</a> }));
const door = vi.hoisted(() => ({ from: "review" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(`from=${door.from}`) }));
vi.mock("@/components/foundation/layout/Screen", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/pronunciation/PronunciationBlock", () => ({ default: () => null }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "en", supportLanguage: "zh-TW" }) }));
const said = vi.hoisted(() => ({ playSpoken: vi.fn() }));
vi.mock("@/lib/spokenWords", async (original) => ({ ...(await original<typeof import("@/lib/spokenWords")>()), ...said }));
const search = vi.hoisted(() => ({ openSearch: vi.fn() }));
vi.mock("@/contexts/LexiconSearchContext", () => ({ useOptionalLexiconSearchSheet: () => search }));
const library = vi.hoisted(() => ({ items: [] as Record<string, unknown>[], loading: false, error: "", updateItem: vi.fn() }));
vi.mock("@/contexts/VocabularyContext", () => ({ useVocabulary: () => library }));
const saving = vi.hoisted(() => ({ gradeCard: vi.fn() }));
vi.mock("@/lib/review/saveReviewResult", () => saving);
const place = vi.hoisted(() => ({ off: false }));
vi.mock("@/lib/ai/regionClient", () => ({ aiOffHereOnDevice: () => place.off }));
const server = vi.hoisted(() => ({ row: null as unknown, away: false, read: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    rpc: async () => (server.away ? { data: null, error: new Error("no signal") } : { data: server.row ? [server.row] : [], error: null }),
    from: () => ({ update: (patch: unknown) => ({ eq: (_: string, day: string) => ({ is: async () => { server.read(patch, day); return { error: server.away ? new Error("no signal") : null }; } }) }) }),
  }),
}));

import StoryDoor from "@/components/story/StoryDoor";
import StoryPage from "@/components/story/StoryPage";
import { storySample } from "@/lib/story/samples";
import { keepStory, keptStory } from "@/lib/story/todaysStory";

const now = () => new Date().toISOString();
const sample = storySample("en");
const row = (more: Record<string, unknown> = {}) => ({ day: "2026-12-31", language: "en", meaning_language: "zh-TW", title: sample.title, title_meaning: sample.titleMeaning, sentences: sample.sentences, words: sample.words, created_at: now(), read_at: null, ...more });
const item = (n: number, more: Record<string, unknown> = {}) => {
  const word = sample.words[n];
  return { id: word.id, word: word.term, translation: word.meaning, word_language: "en", translation_language: "zh-TW", texts: { en: word.term, "zh-TW": word.meaning }, examples: {}, review_count: 2, next_review_at: "2026-01-01T00:00:00Z", last_reviewed_at: "2025-12-30T00:00:00Z", created_at: "2025-01-01T00:00:00Z", updated_at: "2025-01-01T00:00:00Z", ...more };
};
const finishKey = () => screen.getByRole("button", { name: /^I’ve read it/ });
const word = (term: string) => screen.getByRole("button", { name: term });
const settled = (ms = 1000) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const graded = () => saving.gradeCard.mock.calls.map(([{ id }, grade]) => [id, grade]);

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  window.localStorage.clear();
  Object.assign(library, { items: sample.words.map((_, n) => item(n)), loading: false, error: "" });
  Object.assign(server, { row: row(), away: false });
  place.off = false;
  door.from = "review";
  saving.gradeCard.mockReset().mockResolvedValue({ update: {}, energy: 3 });
  server.read.mockClear();
  search.openSearch.mockClear();
  said.playSpoken.mockClear();
  library.updateItem.mockClear();
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

describe("reading today's story", () => {
  it("goes back to the door it was opened from: the review page, or Home (Chi, 2027-01-01)", async () => {
    const view = render(<StoryPage />);
    expect(await screen.findByRole("link", { name: "Back to review" })).toHaveAttribute("href", "/review");
    view.unmount();
    door.from = "home";
    render(<StoryPage />);
    expect(await screen.findByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/home");
  });

  it("answers each of its words when it is done: Good, or Hard for one that was looked up", async () => {
    render(<StoryPage />);
    expect(await screen.findByRole("heading", { name: "The Blue Umbrella" })).toBeInTheDocument();
    fireEvent.click(word("reluctant"));
    const card = screen.getByRole("region", { name: "reluctant" });
    expect(within(card).getByText("不情願的")).toBeInTheDocument();
    expect(within(card).getByText(/counts as Hard/)).toBeInTheDocument();
    expect(finishKey()).toHaveTextContent("6 words+18");
    await settled();
    fireEvent.click(finishKey());
    expect(await screen.findByText(/6 words reviewed/)).toBeInTheDocument();
    expect(graded()).toEqual(sample.words.map(({ id, term }) => [id, term === "reluctant" ? "hard" : "good"]));
    // Outside a round: no bonus is asked for.
    expect(saving.gradeCard.mock.calls.every((call) => call.length === 2)).toBe(true);
    expect(library.updateItem).toHaveBeenCalledTimes(6);
    expect(server.read).toHaveBeenCalledTimes(1);
    expect(keptStory()?.readAt).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Back to review" }).map((link) => link.getAttribute("href"))).toEqual(["/review", "/review"]);
  });

  it("looks any other word up only when asked to, and that says nothing of the day's words", async () => {
    render(<StoryPage />);
    await screen.findByRole("heading", { name: "The Blue Umbrella" });
    fireEvent.click(screen.getAllByText("raining", { selector: "[data-story-other]" })[0]);
    expect(search.openSearch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Look this word up" }));
    expect(search.openSearch).toHaveBeenCalledWith({ query: "raining", autoSubmit: true });
    await settled();
    fireEvent.click(finishKey());
    await screen.findByText(/6 words reviewed/);
    expect(new Set(graded().map(([, grade]) => grade))).toEqual(new Set(["good"]));
  });

  it("answers only what is still due, and pays only for what was not answered today", async () => {
    library.items = [item(0), item(1, { last_reviewed_at: now() }), item(2, { next_review_at: "2099-01-01T00:00:00Z" })];
    render(<StoryPage />);
    await screen.findByRole("heading", { name: "The Blue Umbrella" });
    expect(finishKey()).toHaveTextContent("2 words+3");
    await settled();
    fireEvent.click(finishKey());
    await screen.findByText(/2 words reviewed/);
    expect(graded().map(([id]) => id)).toEqual([sample.words[0].id, sample.words[1].id]);
  });

  it("asks again only for what was not saved", async () => {
    saving.gradeCard.mockResolvedValueOnce({ update: { next_review_at: "2099-01-01T00:00:00Z" }, energy: 3 }).mockRejectedValueOnce(new Error("full"));
    library.updateItem.mockImplementation((next: { id: string }) => { library.items = library.items.map((each) => (each.id === next.id ? next : each)); });
    render(<StoryPage />);
    await screen.findByRole("heading", { name: "The Blue Umbrella" });
    await settled();
    fireEvent.click(finishKey());
    expect(await screen.findByRole("alert")).toHaveTextContent("Some words were not saved");
    expect(server.read).not.toHaveBeenCalled();
    saving.gradeCard.mockClear();
    fireEvent.click(finishKey());
    await screen.findByText(/5 words reviewed/);
    expect(graded().map(([id]) => id)).toEqual(sample.words.slice(1).map(({ id }) => id));
  });

  it("does not take a tap meant for what was there before it", async () => {
    render(<StoryPage />);
    await screen.findByRole("heading", { name: "The Blue Umbrella" });
    fireEvent.click(finishKey());
    expect(saving.gradeCard).not.toHaveBeenCalled();
  });

  it("is read aloud whole, and shows what each sentence means", async () => {
    render(<StoryPage />);
    await screen.findByRole("heading", { name: "The Blue Umbrella" });
    fireEvent.click(screen.getByRole("button", { name: "Read it to me" }));
    expect(said.playSpoken.mock.calls[0][0].parts.map((part: { text: string }) => part.text)).toEqual(sample.sentences.map(({ text }) => text));
    fireEvent.click(screen.getByRole("button", { name: /^Show in Traditional Chinese/ }));
    expect(screen.getByText("藍色的雨傘")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide the translation", expanded: true })).toBeInTheDocument();
  });
});

describe("when there is none yet", () => {
  const answers = (status: number, body: unknown) => vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify(body), { status }));

  it("has it written out of the day's words, once", async () => {
    server.row = null;
    answers(200, { story: { ...sample, createdAt: now() } });
    render(<StoryPage />);
    expect(await screen.findByText(/Yumi is writing a story/)).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "The Blue Umbrella" })).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string).ids).toHaveLength(6);
    expect(keptStory()?.title).toBe("The Blue Umbrella");
  });

  it("says what is in the way, and tries again only where trying helps", async () => {
    server.row = null;
    answers(503, { error: "busy" });
    const { unmount } = render(<StoryPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    unmount();

    answers(429, { error: "limit" });
    const second = render(<StoryPage />);
    expect(await screen.findByText(/tries are used up/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    second.unmount();

    library.items = [item(0)];
    render(<StoryPage />);
    expect(await screen.findByText(/at least 3 words/)).toBeInTheDocument();
  });

  it("asks for nothing where AI is not offered", async () => {
    server.row = null;
    place.off = true;
    render(<StoryPage />);
    await settled(50);
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByText(/Yumi is writing/)).toBeNull();
  });

  it("is read from the phone with no signal, and says so where there is none on it", async () => {
    server.away = true;
    const { unmount } = render(<StoryPage />);
    expect(await screen.findByText(/needs a signal/)).toBeInTheDocument();
    unmount();
    keepStory({ ...sample, createdAt: now() });
    render(<StoryPage />);
    expect(await screen.findByRole("heading", { name: "The Blue Umbrella" })).toBeInTheDocument();
  });
});

describe("its door on the review page", () => {
  const words = (count: number) => {
    const due = sample.words.slice(0, count).map(({ id, term, meaning }) => ({ id, term, translation: meaning, termLanguage: "en", translationLanguage: "zh-TW", fresh: false, lastAsked: 0 }));
    return { due, all: due, met: 0 } as unknown as Parameters<typeof StoryDoor>[0]["words"];
  };
  it("says how many words, then that there is one, then that it has been read", () => {
    const { rerender } = render(<StoryDoor words={words(5)} href="/review/story" />);
    expect(screen.getByRole("link")).toHaveTextContent("5 of today’s words");
    keepStory({ ...sample, createdAt: now() });
    rerender(<StoryDoor words={words(5)} href="/review/story" key="2" />);
    expect(screen.getByRole("link")).toHaveTextContent("ready to read");
    keepStory({ ...sample, createdAt: now(), readAt: now() });
    rerender(<StoryDoor words={words(0)} href="/review/story" key="3" />);
    expect(screen.getByRole("link")).toHaveTextContent("You have read");
  });
  it("is not there with too few words, or where AI is not offered", () => {
    const { container, rerender } = render(<StoryDoor words={words(2)} href="/review/story" />);
    expect(container).toBeEmptyDOMElement();
    place.off = true;
    rerender(<StoryDoor words={words(6)} href="/review/story" key="2" />);
    expect(container).toBeEmptyDOMElement();
  });
});
