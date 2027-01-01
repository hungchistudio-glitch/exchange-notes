import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HangyumiGame from "@/components/hangyumi/HangyumiGame";
import type { HangyumiCard } from "@/lib/hangyumi/rules";
import { createPreviewHangyumi, type PracticeWord, type SaveWord } from "@/lib/hangyumi/service";

/*
 * Whole-screen flows, played in real time: the cookies land 640 ms after a
 * paid guess, Yumi's arrival settles in 900 ms and the page's entrance takes
 * a second, and each test renders the whole game (or shop). Alone they take
 * 0.2 to 2.8 s. When the whole suite runs, three hundred files share the
 * machine and they crossed the default 5 s and failed though nothing was
 * wrong (2026-11-16). They get the time a busy machine needs.
 */
vi.setConfig({ testTimeout: 20_000 });

/* =========================================================
   Hangyumi, the screen

   Played against the in-memory service the review screen uses, which
   keeps the server's rules. The studio is WebGL, which jsdom does not
   have, so it is a stub that reports the pose it was handed.
   ========================================================= */

const speech = vi.hoisted(() => ({ speak: vi.fn() }));
const reader = vi.hoisted(() => ({ language: "english" as "english" | "traditional-chinese" }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => reader.language }));
vi.mock("@/lib/speech", async (original) => ({
  ...(await original<typeof import("@/lib/speech")>()), speak: speech.speak, speechSupported: () => true, stopSpeech: vi.fn() }));
vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => undefined }));
/* The page waits for the first line to come to rest: the stand-in's is at
   rest as soon as the word is dealt. */
vi.mock("@/components/hangyumi/HangyumiStage", async () => {
  const { useEffect } = await import("react");
  type Props = {
    misses: number; status: string; outfit: unknown; dealt: boolean; onArrived: () => void; label: string;
    present?: { key: string; itemId: string } | null; onPresented?: () => void;
  };
  function Stage({ misses, status, outfit, dealt, onArrived, label, present, onPresented }: Props) {
    useEffect(() => { if (dealt) onArrived(); }, [dealt, onArrived]);
    /* The line lowers the piece at once here. */
    useEffect(() => { if (present) onPresented?.(); }, [present, onPresented]);
    return <div data-testid="stage" data-misses={misses} data-status={status} data-outfit={JSON.stringify(outfit)} aria-label={label} />;
  }
  return { default: Stage };
});
/* No WebGL here: the reveal keeps the piece's shop picture. */
vi.mock("@/lib/starweaver/relicShowcase", () => ({ createRelicShowcase: () => null }));
vi.mock("@/components/shop/EnergyCookie", () => ({ default: () => <span aria-hidden="true" /> }));

const WORDS: PracticeWord[] = [
  { language: "fr", level: "C1", answer: "éphémère", partOfSpeech: "adj", clues: { en: "lasting a very short time", "zh-TW": "只存在很短的時間" } },
  { language: "fr", level: "B1", answer: "fête", partOfSpeech: "noun", clues: { en: "a party", "zh-TW": "派對" } },
  { language: "zh-TW", level: "B1", answer: "旅行", partOfSpeech: "noun", clues: { en: "a trip for pleasure" } },
];

function play(options: { language?: "fr" | "zh-TW"; earnedToday?: number; saveWord?: SaveWord } = {}) {
  const service = createPreviewHangyumi({ words: WORDS, delayMs: 0, earnedToday: options.earnedToday });
  const loadOutfit = vi.fn(async () => ({ outfit: { head: "beret", neck: "pal-fox", charm: "hatch-dragon" }, balance: 240 }));
  render(
    <HangyumiGame
      service={service}
      defaultLanguage={options.language ?? "fr"}
      loadWallet={loadOutfit}
      saveWord={options.saveWord}
    />,
  );
  return { service, loadOutfit };
}

const key = (char: string) => screen.getByRole("button", { name: `Guess ${char}` });
async function guess(char: string) {
  const button = await screen.findByRole("button", { name: `Guess ${char}` });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  // Taken, or the round is over and the keyboard has given way to the result.
  await waitFor(() => expect(
    screen.queryByRole("button", { name: `${char}, already guessed` }) ?? screen.queryByRole("button", { name: "Next word" }),
  ).toBeInTheDocument());
}

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("hangyumi-level", "C1");
});
afterEach(() => {
  speech.speak.mockReset();
  reader.language = "english";
});

describe("a round of Hangyumi", () => {
  it("deals a word in the level chosen, with its clue in the reader's language and no answer", async () => {
    play();
    expect(await screen.findByText("lasting a very short time")).toBeInTheDocument();
    // The difficulty is one chip until it is tapped.
    const chip = screen.getByRole("button", { name: "Difficulty C1" });
    expect(chip).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Difficulty B1" })).toBeNull();
    fireEvent.click(chip);
    expect(screen.getAllByRole("radio")).toHaveLength(4);
    expect(screen.getByRole("radio", { name: "Difficulty C1" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("radiogroup", { name: "Difficulty" })).toBeNull();
    expect(screen.getByText("adjective")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "The word" })).getAllByText("a hidden letter")).toHaveLength(8);
    expect(screen.queryByText("éphémère")).toBeNull();
    // French has its accents as keys of their own.
    expect(key("é")).toBeInTheDocument();
    expect(key("è")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/home");
  });

  it("hangs a piece for each wrong guess and reveals every place a right one goes", async () => {
    play();
    await screen.findByText("lasting a very short time");
    await guess("z");
    expect(screen.getByTestId("stage")).toHaveAttribute("data-misses", "1");
    expect(screen.getByText("2 wrong guesses left")).toBeInTheDocument();
    await guess("é");
    const word = screen.getByRole("group", { name: "The word" });
    expect(within(word).getAllByText("é")).toHaveLength(2);
    expect(within(word).queryByText("e")).toBeNull();
    expect(screen.getByText("+9 this round")).toBeInTheDocument();
  });

  it("frees Yumi on the last letter, dresses her, pays the bonus and says the word", async () => {
    const { loadOutfit } = play();
    await screen.findByText("lasting a very short time");
    for (const char of ["é", "p", "h", "m", "è", "r", "e"]) await guess(char);
    expect(await screen.findByRole("heading", { name: "You freed Yumi!" })).toBeInTheDocument();
    expect(screen.getByText("90 capsules this round.")).toBeInTheDocument();
    expect(screen.getByText("Word bonus +27")).toBeInTheDocument();
    expect(screen.getByTestId("stage")).toHaveAttribute("data-status", "won");
    expect(loadOutfit).toHaveBeenCalled();
    expect(screen.getByTestId("stage")).toHaveAttribute("data-outfit", JSON.stringify({ head: "beret" }));
    // Never spoken on its own (iOS would leave every speaker mute); its
    // own speaker says it, inside the tap.
    expect(speech.speak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Listen: éphémère" }));
    expect(speech.speak).toHaveBeenCalledWith("éphémère", "fr-FR", expect.any(Object));
    // The word card's second side: the clue stands in where no translation is to be had.
    expect(within(screen.getByRole("heading", { name: "You freed Yumi!" }).closest("section")!)
      .getByRole("button", { name: "Listen: lasting a very short time" })).toBeInTheDocument();
    // Today's count moves once the cookies have landed.
    expect(await screen.findByText("90 of 333 capsules today", {}, { timeout: 2000 })).toBeInTheDocument();
  });

  it("ends on the third miss and keeps what was won", async () => {
    play();
    await screen.findByText("lasting a very short time");
    await guess("p");
    for (const char of ["x", "y", "z"]) await guess(char);
    expect(await screen.findByRole("heading", { name: "Yumi is hung" })).toBeInTheDocument();
    expect(screen.getByText("You keep the 9 capsules you won.")).toBeInTheDocument();
    expect(screen.getByText("éphémère")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guess a" })).toBeNull();
  });

  it("pays only what is left of today's 333", async () => {
    play({ earnedToday: 331 });
    await screen.findByText("lasting a very short time");
    await guess("é");
    expect(await screen.findByText("Only 2 left today, so that is what it paid.")).toBeInTheDocument();
  });

  it("finishes the word in hand before changing level, and says so", async () => {
    play();
    await screen.findByText("lasting a very short time");
    await guess("z");
    fireEvent.click(screen.getByRole("button", { name: "Difficulty C1" }));
    fireEvent.click(screen.getByRole("radio", { name: "Difficulty B1" }));
    // Over the studio, not a row of its own that would shrink it.
    expect(screen.getByText("The next word will be B1.").closest("section")).toContainElement(screen.getByTestId("stage"));
    // Folded again, the chip shows what comes next.
    expect(screen.getByRole("button", { name: "Difficulty B1" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("lasting a very short time")).toBeInTheDocument();
  });

  it("deals only the saved level, never B1 on the way to it", async () => {
    const service = createPreviewHangyumi({ words: WORDS, delayMs: 0 });
    const start = vi.spyOn(service, "start");
    render(<HangyumiGame service={service} defaultLanguage="fr" />);
    await screen.findByText("lasting a very short time");
    expect(start.mock.calls.map(([input]) => input.level)).toEqual(["C1"]);
  });

  it("says when a level has no approved words, and never deals another level", async () => {
    window.localStorage.setItem("hangyumi-level", "C2");
    play();
    expect(await screen.findByText("No C2 words in French have been approved yet.")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Letters" })).toBeNull();
  });

  it("takes letters from a real keyboard too", async () => {
    play();
    await screen.findByText("lasting a very short time");
    /* The game takes no guess until its stage has said it arrived, which
       can come a moment after the clue is on screen (npm run
       test:late-react): a key pressed before then is rightly ignored. */
    await waitFor(() =>
      expect(document.querySelector("[data-own-arrival]")).not.toHaveAttribute("data-arrival", "waiting"),
    );
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "P" }));
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "p, already guessed" })).toBeInTheDocument());
  });

  it("switches the language it deals in, and only that", async () => {
    play();
    await screen.findByText("lasting a very short time");
    fireEvent.click(screen.getByRole("button", { name: "Fr, Learning language: French" }));
    fireEvent.click(await screen.findByRole("radio", { name: /中文/ }));
    expect(window.localStorage.getItem("hangyumi-language")).toBe("zh-TW");
    // Chinese at C1 has no practice word: it says so rather than falling back.
    expect(await screen.findByText(/No C1 words in .* have been approved yet\./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Difficulty C1" }));
    fireEvent.click(screen.getByRole("radio", { name: "Difficulty B1" }));
    // The clue stays in the interface language, whatever is played.
    expect(await screen.findByText("a trip for pleasure")).toBeInTheDocument();
  });

  it("gives the clue in the app's display language", async () => {
    reader.language = "traditional-chinese";
    play();
    expect(await screen.findByText("只存在很短的時間")).toBeInTheDocument();
  });

  it("keeps the finished word in the vocabulary, once", async () => {
    const saveWord = vi.fn<SaveWord>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce("saved");
    play({ saveWord });
    await screen.findByText("lasting a very short time");
    await guess("p");
    for (const char of ["x", "y", "z"]) await guess(char);
    const keep = await screen.findByRole("button", { name: "Save to vocabulary" });
    fireEvent.click(keep);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save. Try again.");
    fireEvent.click(screen.getByRole("button", { name: "Save to vocabulary" }));
    expect(await screen.findByRole("button", { name: "Saved" })).toBeDisabled();
    expect(saveWord).toHaveBeenLastCalledWith({
      answer: "éphémère", language: "fr", partOfSpeech: "adj", hint: "lasting a very short time", hintLanguage: "en",
    });
  });

  it("says when the word was already in the vocabulary", async () => {
    play({ saveWord: vi.fn<SaveWord>(async () => "duplicate") });
    await screen.findByText("lasting a very short time");
    for (const char of ["x", "y", "z"]) await guess(char);
    fireEvent.click(await screen.findByRole("button", { name: "Save to vocabulary" }));
    expect(await screen.findByRole("button", { name: "Already in your vocabulary" })).toBeDisabled();
  });

  it("leaves the keyboard to a sheet open over the game", async () => {
    play();
    await screen.findByText("lasting a very short time");
    fireEvent.click(screen.getByRole("button", { name: "How Hangyumi works" }));
    await screen.findByRole("dialog");
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "p" }));
    });
    expect(screen.queryByRole("button", { name: "p, already guessed", hidden: true })).toBeNull();
  });

  it("lets Enter on a button press only that button, and elsewhere deal the next word", async () => {
    const saveWord = vi.fn<SaveWord>(async () => "saved");
    play({ saveWord });
    await screen.findByText("lasting a very short time");
    for (const char of ["x", "y", "z"]) await guess(char);
    const keep = await screen.findByRole("button", { name: "Save to vocabulary" });
    keep.focus();
    await act(async () => {
      fireEvent.keyDown(keep, { key: "Enter" });
      // Long enough for a next word to have been dealt, had one been asked for.
      await new Promise(resolve => setTimeout(resolve, 60));
    });
    // Still the finished round: Enter on the button did not deal a word.
    expect(screen.getByRole("heading", { name: "Yumi is hung" })).toBeInTheDocument();
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    });
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Yumi is hung" })).toBeNull());
  });

  it("lets the game's own language give way when the app's learning language changes", async () => {
    const service = createPreviewHangyumi({ words: WORDS, delayMs: 0 });
    const { rerender } = render(<HangyumiGame service={service} defaultLanguage="fr" />);
    await screen.findByText("lasting a very short time");
    fireEvent.click(screen.getByRole("button", { name: "Fr, Learning language: French" }));
    fireEvent.click(await screen.findByRole("radio", { name: /中文/ }));
    expect(window.localStorage.getItem("hangyumi-language")).toBe("zh-TW");
    expect(window.localStorage.getItem("hangyumi-language-base")).toBe("fr");

    rerender(<HangyumiGame service={service} defaultLanguage="es" />);
    expect(await screen.findByRole("button", { name: "Es, Learning language: Spanish" })).toBeInTheDocument();
    expect(window.localStorage.getItem("hangyumi-language")).toBeNull();
  });

  it("forgets a game language chosen while the app learnt something else", async () => {
    window.localStorage.setItem("hangyumi-language", "zh-TW");
    window.localStorage.setItem("hangyumi-language-base", "it");
    play();
    expect(await screen.findByRole("button", { name: "Fr, Learning language: French" })).toBeInTheDocument();
    expect(window.localStorage.getItem("hangyumi-language")).toBeNull();
  });

  it("shows the cookies there are to spend, and adds what a guess pays", async () => {
    play();
    expect(await screen.findByText("240 energy capsules to spend")).toBeInTheDocument();
    await screen.findByText("lasting a very short time");
    await guess("é");
    expect(await screen.findByText("249 energy capsules to spend", {}, { timeout: 2000 })).toBeInTheDocument();
  });

  it("glosses the finished word in the reader's language, and keeps that gloss when saving", async () => {
    const service = createPreviewHangyumi({ words: WORDS, delayMs: 0 });
    const translate = vi.fn(async () => "ephemeral");
    const saveWord = vi.fn<SaveWord>(async () => "saved");
    render(<HangyumiGame service={service} defaultLanguage="fr" translate={translate} saveWord={saveWord} />);
    await screen.findByText("lasting a very short time");
    for (const char of ["x", "y", "z"]) await guess(char);
    expect(await screen.findByRole("button", { name: "Listen: ephemeral" })).toBeInTheDocument();
    expect(translate).toHaveBeenCalledWith("éphémère", "fr", "en");
    fireEvent.click(screen.getByRole("button", { name: "Save to vocabulary" }));
    await waitFor(() => expect(saveWord).toHaveBeenCalledWith(expect.objectContaining({ translation: "ephemeral", translationLanguage: "en" })));
  });

  it("shows the word in the app's display language from its card, with every side's reading, and asks for no translation", async () => {
    const card: HangyumiCard = {
      reading: { ipa: "/efemɛʁ/" },
      translations: {
        en: { text: "ephemeral", reading: { ipa: "/ɪˈfɛmərəl/" } },
        "zh-TW": { text: "短暫的", reading: { pinyin: "duǎn zàn de", zhuyin: "ㄉㄨㄢˇ ㄗㄢˋ ˙ㄉㄜ" } },
      },
    };
    const service = createPreviewHangyumi({ words: [{ ...WORDS[0], card }], delayMs: 0 });
    const translate = vi.fn(async () => "fleeting");
    const saveWord = vi.fn<SaveWord>(async () => "saved");
    render(<HangyumiGame service={service} defaultLanguage="fr" translate={translate} saveWord={saveWord} nativeLanguage="zh-TW" />);
    await screen.findByText("lasting a very short time");
    for (const char of ["x", "y", "z"]) await guess(char);
    // English, the display language, though the reader's native one is Chinese.
    expect(await screen.findByRole("button", { name: "Listen: ephemeral" })).toBeInTheDocument();
    expect(screen.getByText("/efemɛʁ/")).toBeInTheDocument();
    expect(screen.getByText("/ɪˈfɛmərəl/")).toBeInTheDocument();
    expect(translate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save to vocabulary" }));
    await waitFor(() => expect(saveWord).toHaveBeenCalledWith(expect.objectContaining({ translation: "ephemeral", translationLanguage: "en" })));
  });

  it("guesses Chinese from a set of characters that holds the answer's", async () => {
    window.localStorage.setItem("hangyumi-level", "B1");
    play({ language: "zh-TW" });
    expect(await screen.findByText("a trip for pleasure")).toBeInTheDocument();
    const keys = within(screen.getByRole("group", { name: "Characters" })).getAllByRole("button");
    expect(keys).toHaveLength(16);
    expect(keys.map(button => button.textContent)).toEqual(expect.arrayContaining(["旅", "行"]));
    await guess("旅");
    await guess("行");
    expect(await screen.findByRole("heading", { name: "You freed Yumi!" })).toBeInTheDocument();
  });
});

describe("the game's finish", () => {
  it("hangs the shop's signboard over the game", async () => {
    play();
    await screen.findByText("lasting a very short time");
    expect(screen.getByRole("heading", { level: 1, name: "Hangyumi" })).toBeInTheDocument();
    // The cookies to spend ride on the sign, under the name.
    expect(screen.getByText("240")).toBeInTheDocument();
    expect(screen.getByText("240 energy capsules to spend")).toBeInTheDocument();
  });

  it("moves only the key and the places of the letter just guessed", async () => {
    play();
    await screen.findByText("lasting a very short time");
    await guess("z");
    expect(screen.getByRole("button", { name: "z, already guessed" })).toHaveAttribute("data-latest", "true");
    // A miss blushes the screen's edge (with no WebGL here, the overlay's stand-in).
    expect(document.querySelector("[class*='liquidGlow'][data-kind='miss'][data-on='true']")).not.toBeNull();
    await guess("é");
    expect(screen.getByRole("button", { name: "z, already guessed" })).toHaveAttribute("data-latest", "false");
    expect(screen.getByRole("button", { name: "é, already guessed" })).toHaveAttribute("data-latest", "true");
    const word = screen.getByRole("group", { name: "The word" });
    const fresh = within(word).getAllByText("é").map(letter => letter.closest("[data-fresh]")!);
    expect(fresh.map(slot => slot.getAttribute("data-fresh"))).toEqual(["true", "true"]);
    // Each a beat after the one before.
    expect(fresh.map(slot => (slot as HTMLElement).style.getPropertyValue("--flip-delay"))).toEqual(["0ms", "90ms"]);
    expect(word.querySelectorAll("[data-fresh='true']")).toHaveLength(2);
  });

  it("lets the sound effects be switched off, and remembers it", async () => {
    play();
    await screen.findByText("lasting a very short time");
    fireEvent.click(screen.getByRole("button", { name: "How Hangyumi works" }));
    const toggle = await screen.findByRole("switch", { name: "Sound effects" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(window.localStorage.getItem("hangyumi-sound")).toBe("off");
  });
});

/* Nightscale (Chi, 2026-11-11): every third word won in Hangyumi unlocks
   one of 24 pieces, counted by the server; a loss takes nothing away. */
describe("Nightscale in Hangyumi", () => {
  function playToward(wins: number) {
    const service = createPreviewHangyumi({ words: WORDS, delayMs: 0, wins, pick: () => "ns-fang-drop" });
    const loadWallet = vi.fn(async () => ({ outfit: { head: "beret", neck: "pal-fox", charm: "hatch-dragon" }, balance: 240 }));
    const wearPiece = vi.fn(async (id: string) => ({ head: "beret", earrings: id }));
    render(<HangyumiGame service={service} defaultLanguage="fr" loadWallet={loadWallet} wearPiece={wearPiece} />);
    return { wearPiece };
  }
  const progress = () => screen.getByRole("img", { name: /towards the next Nightscale piece/ });

  it("shows this word's place in its three and the pieces held, from the first", async () => {
    playToward(1);
    await screen.findByText("lasting a very short time");
    expect(progress()).toHaveAccessibleName("1 of 3 words won towards the next Nightscale piece; 0 of 24 unlocked.");
    expect(within(progress()).getByText("Nightscale 0 / 24")).toBeInTheDocument();
  });

  it("unlocks a piece on the third word won, shows it whole, and puts it on when asked", async () => {
    const { wearPiece } = playToward(2);
    await screen.findByText("lasting a very short time");
    for (const char of ["é", "p", "h", "m", "è", "r", "e"]) await guess(char);
    // Lowered on the line, then shown whole: its number, name and a line about it.
    const dialog = await screen.findByRole("dialog", { name: "Fang Drop" });
    expect(dialog).toHaveAttribute("data-collection", "nightscale");
    expect(within(dialog).getByText("No. 19 · Nightscale")).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription("One curved fang in black enamel, tipped with gold. One strike is enough.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Wear it" }));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Wearing it" })).toBeDisabled());
    expect(wearPiece).toHaveBeenCalledWith("ns-fang-drop");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    // Under it, the card stays, and the count has moved on.
    expect(screen.getByText("Unlocked by your third word")).toBeInTheDocument();
    expect(screen.getByText("Nightscale · New in your wardrobe")).toBeInTheDocument();
    expect(within(progress()).getByText("Nightscale 1 / 24")).toBeInTheDocument();
  });

  it("carries on to the next word from the reveal", async () => {
    playToward(2);
    await screen.findByText("lasting a very short time");
    for (const char of ["é", "p", "h", "m", "è", "r", "e"]) await guess(char);
    const dialog = await screen.findByRole("dialog", { name: "Fang Drop" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Carry on" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(screen.queryByText("Unlocked by your third word")).toBeNull());
  });

  it("counts nothing for a word lost, and unlocks nothing before the third", async () => {
    playToward(2);
    await screen.findByText("lasting a very short time");
    for (const char of ["z", "x", "w"]) await guess(char);
    expect(screen.queryByText("Unlocked by your third word")).toBeNull();
    expect(progress()).toHaveAccessibleName("2 of 3 words won towards the next Nightscale piece; 0 of 24 unlocked.");
  });

  it("says how pieces are unlocked in the rules", async () => {
    playToward(0);
    await screen.findByText("lasting a very short time");
    fireEvent.click(screen.getByRole("button", { name: "How Hangyumi works" }));
    expect(await screen.findByText(/Every third word you win unlocks one of 24 Nightscale pieces/)).toBeInTheDocument();
  });
});

