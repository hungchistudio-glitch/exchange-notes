import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   The first words, kept with a tap each, and the egg they hatch
   (Chi, 2026-12-28: 每個新帳號都送第一顆蛋 · 導覽第一步直接給字卡，點一下就存，
   存滿 3 個字當場孵化)
   ========================================================= */

const door = vi.hoisted(() => ({
  items: [] as unknown[],
  keep: vi.fn(),
  fetch: vi.fn(),
  load: vi.fn(),
  knock: vi.fn(),
}));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "es", supportLanguage: "en" }) }));
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => ({ items: door.items }) }));
vi.mock("@/lib/vocabulary/keepBrought", () => ({ keepBrought: door.keep }));
vi.mock("@/lib/shop/petWords", async original => ({ ...(await original<typeof import("@/lib/shop/petWords")>()), fetchBrought: door.fetch }));
vi.mock("@/lib/shop/wallet", async original => ({ ...(await original<typeof import("@/lib/shop/wallet")>()), createSupabaseWallet: () => ({ load: door.load }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/sound/interfaceSounds", () => ({ interfaceSounds: { knock: door.knock, egg: vi.fn() } }));

const { default: CoachWords } = await import("@/components/tutorial/CoachWords");
const { tellFamily } = await import("@/lib/shop/family");
const { takePointing } = await import("@/lib/shop/eggMoment");
const { subscribeToHomeMoments } = await import("@/lib/home/homeMoments");
const { subscribeToWordSaved } = await import("@/lib/pet/wordSaved");
const { cameHome, whoCameHomeWasSaid } = await import("@/lib/landing/metPet");
const { resetTipsForTests } = await import("@/components/tutorial/PageTip");

type Egg = { id: string; words: number; needed: number } | null;
/** What the shop's database answers. */
const account = (egg: Egg, companions = {}) => ({ companions, friends: [], egg, formsSeen: {} }) as never;
const firstEgg = (words: number): Egg => ({ id: "egg-1", words, needed: 3 });

const cards = () => within(document.querySelector<HTMLElement>("[data-test-card]")!).queryAllByRole("button", { name: /^(Keep “|“)/ });
const card = (word: string) => screen.getByRole("button", { name: new RegExp(`“${word}”`) });
const tap = async (word: string) => { await act(async () => { fireEvent.click(card(word)); }); };
const heard: string[] = [];
let stop: Array<() => void> = [];

function show(label: string | undefined = "Getting started · 1/3") {
  return render(<div data-test-card=""><CoachWords label={label} keys={<button type="button">Later</button>} /></div>);
}

beforeEach(() => {
  window.localStorage.clear();
  resetTipsForTests();
  door.items = [];
  for (const spy of [door.keep, door.fetch, door.load, door.knock]) spy.mockReset();
  door.keep.mockResolvedValue(true);
  door.fetch.mockResolvedValue([]);
  door.load.mockResolvedValue(account(firstEgg(0)));
  cameHome(null);
  takePointing();
  tellFamily(account(firstEgg(0)));
  heard.length = 0;
  stop = [
    subscribeToHomeMoments(moment => heard.push(moment)),
    subscribeToWordSaved(({ term, duplicate }) => heard.push(`${duplicate ? "again" : "saved"} ${term}`)),
  ];
});
afterEach(() => { for (const one of stop) one(); vi.useRealTimers(); });

describe("the word cards", () => {
  it("are six everyday words with their meanings, and say what the egg is", () => {
    show();
    expect(cards()).toHaveLength(6);
    expect(card("café")).toHaveTextContent("coffee");
    expect(card("café")).toHaveAccessibleName("Keep “café” coffee");
    expect(card("fin de semana")).toHaveTextContent("weekend");
    expect(screen.getByText(/This egg is my gift. Pick 3 words/)).toBeInTheDocument();
    expect(screen.getByText("Getting started · 1/3")).toBeInTheDocument();
    // Known already: nothing had to be asked.
    expect(door.load).not.toHaveBeenCalled();
    expect(door.fetch).not.toHaveBeenCalled();
  });

  it("leave out what the library has, whatever its accents, and fill up from the dictionary", async () => {
    door.items = ["CAFE", "paraguas", "ventana"].map((word, i) => ({ id: `w${i}`, word, word_language: "es" }) as unknown as VocabularyItem);
    door.fetch.mockResolvedValue([{ term: "receta", translation: "recipe", termLanguage: "es", translationLanguage: "en", partOfSpeech: "noun", category: "objects", level: "B1" }]);
    show();
    await waitFor(() => expect(cards()).toHaveLength(6));
    expect(screen.queryByRole("button", { name: /“café”/ })).toBeNull();
    expect(card("receta")).toBeInTheDocument();
  });

  it("change those the library turns out to have where they lie, once it has come, but for one tapped here", async () => {
    const own = (word: string) => ({ id: word, word, word_language: "es" }) as unknown as VocabularyItem;
    const word = (term: string) => ({ term, translation: `${term}-en`, termLanguage: "es", translationLanguage: "en", partOfSpeech: "noun", category: "objects", level: "A2" });
    const onTable = () => cards().map(one => one.querySelector("[lang=es]")!.textContent);
    const first = ["café", "paraguas", "ventana", "desayuno", "amigo", "fin de semana"];
    const { rerender } = show();
    const again = () => rerender(<div data-test-card=""><CoachWords label="Getting started · 1/3" keys={<button type="button">Later</button>} /></div>);
    expect(onTable()).toEqual(first);
    await tap("paraguas");

    // Without a signal they stay.
    door.items = ["café", "paraguas"].map(own);
    await act(async () => { again(); });
    await waitFor(() => expect(door.fetch).toHaveBeenCalledTimes(1));
    expect(onTable()).toEqual(first);

    door.fetch.mockResolvedValue(["amigo", "receta", "abrigo", "puerta"].map(word));
    door.items = ["café", "paraguas", "amigo"].map(own);
    await act(async () => { again(); });
    await waitFor(() => expect(onTable()).toEqual(["receta", "paraguas", "ventana", "desayuno", "abrigo", "fin de semana"]));
    expect(card("paraguas")).toHaveAttribute("data-state", "kept");
    expect(screen.getByText("2 more words, and it hatches.")).toBeInTheDocument();
    expect(door.fetch).toHaveBeenCalledTimes(2);
  });

  it("keep a word with one tap, and count it before the account has", async () => {
    show();
    await tap("café");
    expect(door.keep.mock.calls[0][0]).toMatchObject({ term: "café", translation: "coffee", termLanguage: "es", translationLanguage: "en" });
    expect(card("café")).toHaveAttribute("data-state", "kept");
    expect(card("café")).toHaveAccessibleName("“café” is kept coffee");
    expect(screen.getByText("2 more words, and it hatches.")).toBeInTheDocument();
    expect(heard).toEqual(["saved café"]);
    expect(door.knock).toHaveBeenCalledTimes(1);

    // Kept is kept: tapped again, nothing.
    await tap("café");
    expect(door.keep).toHaveBeenCalledTimes(1);
  });

  it("fill the egg on the third, ask the account at once, and point at the egg beside Yumi", async () => {
    show();
    await tap("café");
    await tap("amigo");
    expect(screen.getByText("1 more word, and it hatches.")).toBeInTheDocument();
    expect(takePointing()).toBe(false);
    door.load.mockResolvedValue(account(firstEgg(3)));
    await tap("ventana");
    await waitFor(() => expect(screen.getByText("It’s ready! Tap the egg beside me.")).toBeInTheDocument());
    expect(door.load).toHaveBeenCalledTimes(1);
    expect(takePointing()).toBe(true);
    expect(cards()).toHaveLength(0);
    // Opening it is the step, not filling it.
    expect(heard).not.toContain("words-kept");
  });

  it("start from the words the egg has already", () => {
    act(() => tellFamily(account(firstEgg(1))));
    show();
    expect(screen.getByText(/This egg is my gift. Pick 2 words/)).toBeInTheDocument();
    act(() => tellFamily(account(firstEgg(2))));
    expect(screen.getByText("1 more word, and it hatches.")).toBeInTheDocument();
  });

  it("ask for another when the account counts one fewer, rather than wait for ever", async () => {
    vi.useFakeTimers();
    show();
    for (const word of ["café", "amigo", "ventana"]) await tap(word);
    door.load.mockResolvedValue(account(firstEgg(2)));
    for (let i = 0; i < 30; i++) await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(screen.getByText("1 more word, and it hatches.")).toBeInTheDocument();
    expect(cards().length).toBeGreaterThan(0);

    door.load.mockResolvedValue(account(firstEgg(3)));
    await tap("paraguas");
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(screen.getByText("It’s ready! Tap the egg beside me.")).toBeInTheDocument();
  });

  it("do not count a word the library turned out to have", async () => {
    door.keep.mockResolvedValue(false);
    show();
    await tap("café");
    expect(card("café")).toHaveAttribute("data-state", "kept");
    expect(screen.getByText(/Pick 3 words/)).toBeInTheDocument();
    expect(heard).toEqual([]);
  });

  it("say so when one could not be saved, and take it on the next tap", async () => {
    door.keep.mockRejectedValueOnce(new Error("no signal"));
    show();
    await tap("café");
    expect(screen.getByText("That one wasn’t saved. Tap it again.")).toBeInTheDocument();
    expect(card("café")).toHaveAttribute("data-state", "failed");
    await tap("café");
    expect(card("café")).toHaveAttribute("data-state", "kept");
    expect(screen.getByText("2 more words, and it hatches.")).toBeInTheDocument();
  });

  it("give harder ones when asked, harder each time, and keep theirs without a signal", async () => {
    const word = (term: string) => ({ term, translation: `${term}-en`, termLanguage: "es", translationLanguage: "en", partOfSpeech: "noun", category: "objects", level: "B1" });
    door.fetch.mockResolvedValue(["uno", "dos", "tres", "cuatro", "cinco", "seis", "siete"].map(word));
    show();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Harder words" })); });
    expect(door.fetch).toHaveBeenLastCalledWith(expect.objectContaining({ stage: 0, learning: "es", support: "en" }));
    expect(cards()).toHaveLength(6);
    expect(card("uno")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /“café”/ })).toBeNull();

    door.fetch.mockResolvedValue([]);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Harder words" })); });
    expect(door.fetch).toHaveBeenLastCalledWith(expect.objectContaining({ stage: 1 }));
    expect(card("uno")).toBeInTheDocument();
  });
});

describe("whose egg it is", () => {
  it("asks for the egg given as the account was set up, when what is known is from before", async () => {
    act(() => tellFamily(account(null)));
    show();
    // Not known to be missing: the egg is expected.
    expect(screen.getByText(/This egg is my gift/)).toBeInTheDocument();
    await waitFor(() => expect(door.load).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/This egg is my gift/)).toBeInTheDocument();
  });

  it("names whoever came home from the landing page, in it", () => {
    act(() => { cameHome("hatch-parrot"); tellFamily(account(firstEgg(1))); });
    show();
    expect(screen.getByText("The parrot is inside this egg. Pick 2 more words, and you meet again.")).toBeInTheDocument();
    // The note that would say it has nothing left to say.
    expect(whoCameHomeWasSaid()).toBe(true);
  });

  it("is the words alone for a reader whose first egg was opened long ago", async () => {
    door.load.mockResolvedValue(account(null, { "hatch-parrot": { since: 0, words: 9 } }));
    act(() => tellFamily(account(null, { "hatch-parrot": { since: 0, words: 9 } })));
    show();
    expect(screen.getByText(/Start with 3: tap words to keep/)).toBeInTheDocument();
    for (const word of ["café", "amigo"]) await tap(word);
    expect(heard).not.toContain("words-kept");
    await tap("ventana");
    expect(heard).toContain("words-kept");
  });

  it("is the words alone with no signal, once the account could not be asked", async () => {
    door.load.mockRejectedValue(new Error("no signal"));
    act(() => tellFamily(account(null)));
    show();
    await waitFor(() => expect(screen.getByText(/Start with 3: tap words to keep/)).toBeInTheDocument());
  });

  it("puts Home's tip about the same egg away only when the tour shows it", async () => {
    const tip = show("");
    await waitFor(() => expect(window.localStorage.getItem("yumi-tips-seen")).toContain("egg"));
    tip.unmount();
    window.localStorage.clear();
    resetTipsForTests();
    render(<div data-test-card=""><CoachWords /></div>);
    await act(async () => { await new Promise(done => setTimeout(done, 30)); });
    expect(window.localStorage.getItem("yumi-tips-seen")).toBeNull();
  });
});
