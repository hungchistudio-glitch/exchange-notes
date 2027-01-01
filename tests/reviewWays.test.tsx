import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* The ways a review card asks its word (Chi, 2026-12-31: 複習換花樣): the
   round itself, with what it saves stood in for. */

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: ReactNode; href: string }) => <a href={href} {...props}>{children}</a>,
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/contexts/InterfaceModeContext", () => ({ useInterfaceMode: () => ({ isCosmic: false }) }));
vi.mock("@/components/foundation/layout/Screen", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/cosmic/MissionLaunchStage", () => ({ default: () => null }));
vi.mock("@/components/cosmic/MissionCompleteStage", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/pronunciation/PronunciationBlock", () => ({ default: () => null }));
const voice = vi.hoisted(() => ({ hears: true }));
vi.mock("@/lib/speech", async (original) => ({ ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn(), unlockSpeech: vi.fn(), canHear: () => voice.hears }));
const said = vi.hoisted(() => ({ playSpoken: vi.fn() }));
vi.mock("@/lib/spokenWords", async (original) => ({ ...(await original<typeof import("@/lib/spokenWords")>()), ...said }));
const words = vi.hoisted(() => ({ due: [] as unknown[], all: [] as unknown[], met: 0 }));
vi.mock("@/lib/review/getTodaysReview", () => ({ getReviewWords: vi.fn(async () => words) }));
const saving = vi.hoisted(() => ({ gradeCard: vi.fn(async (...given: unknown[]) => { void given; return { update: {} }; }), beginReviewRound: vi.fn(async () => undefined) }));
vi.mock("@/lib/review/saveReviewResult", () => saving);

import ReviewPage from "@/app/(protected)/review/page";
import { chooseWay, chosenWay, forgetWayForTests } from "@/lib/review/chosenWay";

const word = (term: string, translation: string, termExample: string | null = null) =>
  ({ id: term, term, termLanguage: "en", translation, translationLanguage: "zh-TW", termExample, fresh: false, lastAsked: 0 });

const capsule = (letter: string) => {
  const key = within(screen.getByRole("group", { name: "Letters" })).getAllByRole("button", { name: letter }).find((each) => !(each as HTMLButtonElement).disabled);
  expect(key).toBeDefined();
  return key!;
};
const spell = (letters: string) => { for (const letter of letters) fireEvent.click(capsule(letter)); };
const marked = () => screen.getAllByRole("button").filter((key) => key.hasAttribute("data-suggested")).map((key) => key.textContent?.split(" ")[0].toLowerCase());
const way = (name: string) => screen.getByRole("button", { name });
const begin = async () => { fireEvent.click(await screen.findByRole("button", { name: /Start review/ })); await screen.findByText("1 / 2"); };

beforeEach(() => {
  voice.hears = true;
  window.localStorage.clear();
  forgetWayForTests();
  saving.gradeCard.mockClear();
  said.playSpoken.mockClear();
  words.due = [word("bus", "公車", "The bus is late again."), word("window", "窗戶")];
  words.all = [...words.due, word("honest", "誠實的"), word("kitchen", "廚房"), word("harbour", "港口")];
});
afterEach(() => act(() => chooseWay("flip")));

describe("how a review card asks its word", () => {
  it("is turned over, as it always was, until the reader chooses; the choice is kept", async () => {
    render(<ReviewPage />);
    await begin();
    expect(screen.getByRole("button", { name: "Flip", pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reveal answer" })).toBeInTheDocument();
    fireEvent.click(way("Spell"));
    expect(screen.queryByRole("button", { name: "Reveal answer" })).toBeNull();
    expect(screen.queryByText("bus")).toBeNull();
    expect(chosenWay()).toBe("spell");
    forgetWayForTests();
    expect(chosenWay()).toBe("spell");
  });

  it("spelled right at once, it turns over by itself with Good marked, and the grade is still the reader's", async () => {
    render(<ReviewPage />);
    await begin();
    fireEvent.click(way("Spell"));
    spell("bus");
    await screen.findByText("Right first time", undefined, { timeout: 3_000 });
    expect(marked()).toEqual(["good"]);
    fireEvent.click(screen.getByRole("button", { name: /^Easy/ }));
    await waitFor(() => expect(saving.gradeCard).toHaveBeenCalledWith(expect.objectContaining({ id: "bus" }), "easy", expect.anything()));
    // The next card asks the same way.
    expect(await screen.findByText("2 / 2")).toBeInTheDocument();
    expect(screen.getByText("Spell the word")).toBeInTheDocument();
    expect(marked()).toEqual([]);
  });

  it("wrong, what is in its place stays and the rest goes back; right in the end is Hard", async () => {
    render(<ReviewPage />);
    await begin();
    fireEvent.click(way("Spell"));
    spell("bsu");
    expect(await screen.findByRole("group", { name: "The word so far: b__" }, { timeout: 3_000 })).toBeInTheDocument();
    // A letter taken back leaves its place free again.
    spell("s");
    fireEvent.click(screen.getByRole("button", { name: "Take back s" }));
    spell("us");
    await screen.findByText("Got there in the end", undefined, { timeout: 3_000 });
    expect(marked()).toEqual(["hard"]);
  });

  it("is typed on a keyboard, and not while something else is open", async () => {
    render(<ReviewPage />);
    await begin();
    fireEvent.click(way("Spell"));
    for (const key of "bx") fireEvent.keyDown(document.body, { key });
    expect(screen.getByRole("group", { name: "The word so far: b__" })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "Backspace" });
    expect(screen.getByRole("group", { name: "The word so far: ___" })).toBeInTheDocument();
    const sheet = document.createElement("div");
    sheet.setAttribute("aria-modal", "true");
    document.body.append(sheet);
    fireEvent.keyDown(document.body, { key: "b" });
    sheet.remove();
    expect(screen.getByRole("group", { name: "The word so far: ___" })).toBeInTheDocument();
  });

  it("goes back into its own example, and a word without one is spelled and says so", async () => {
    render(<ReviewPage />);
    await begin();
    fireEvent.click(way("Fill in"));
    expect(document.querySelector("[data-review-sentence]")).toHaveTextContent("The empty place is late again.");
    spell("bus");
    fireEvent.click(await screen.findByRole("button", { name: /^Good/ }, { timeout: 3_000 }));
    expect(await screen.findByText("This word has no example with it in, so it is spelled instead.")).toBeInTheDocument();
  });

  it("said, and which of four it means: one choice, and the word is nowhere written", async () => {
    render(<ReviewPage />);
    await begin();
    fireEvent.click(way("Listen"));
    await waitFor(() => expect(said.playSpoken).toHaveBeenCalledWith(expect.objectContaining({ text: "bus", lang: "en-US" })), { timeout: 3_000 });
    expect(document.body.innerHTML).not.toMatch(/\bbus\b/);
    const choices = within(screen.getByRole("group", { name: "Which meaning do you hear?" })).getAllByRole("button");
    expect(choices).toHaveLength(4);
    fireEvent.click(choices.find((choice) => choice.textContent !== "公車")!);
    fireEvent.click(choices.find((choice) => choice.textContent === "公車")!);
    await screen.findByText("Not this one yet", undefined, { timeout: 4_000 });
    expect(marked()).toEqual(["again"]);
  });

  it("gives up on it from the foot of the screen, and a device without the voice turns it over", async () => {
    const page = render(<ReviewPage />);
    await begin();
    fireEvent.click(way("Spell"));
    fireEvent.click(screen.getByRole("button", { name: "I can’t recall it, show me" }));
    await screen.findByText("Here it is; see it again soon");
    expect(marked()).toEqual(["again"]);
    page.unmount();

    voice.hears = false;
    act(() => chooseWay("listen"));
    render(<ReviewPage />);
    await begin();
    expect(screen.getByText("This device has no voice for this language, so this card is flipped.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reveal answer" })).toBeInTheDocument();
  });
});
