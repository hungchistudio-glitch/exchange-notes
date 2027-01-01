import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HangyumiGame from "@/components/hangyumi/HangyumiGame";
import type { HangyumiRound } from "@/lib/hangyumi/rules";
import { createPreviewHangyumi, type HangyumiService, type PracticeWord } from "@/lib/hangyumi/service";
import { SHOP_ITEMS } from "@/lib/shop/catalog";
import { MYTHIC_ITEMS } from "@/lib/shop/mythicCollection";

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
   Yumi Wordvault, the screen: Hangyumi's own (components/hangyumi/
   HangyumiGame), playing `game="wordvault"`. Its stage is WebGL, which
   jsdom does not have, so it is a stub that reports what it was handed.
   ========================================================= */

const reader = vi.hoisted(() => ({ language: "english" as "english" | "traditional-chinese" }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => reader.language }));
vi.mock("@/lib/speech", async (original) => ({
  ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn(), speechSupported: () => true, stopSpeech: vi.fn() }));
vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => undefined }));
/* The studios stand in: Yumi lands, or the line comes to rest, as soon as
   it can, unless a test holds it. */
const stage = vi.hoisted(() => ({ hold: false, land: null as null | (() => void) }));
vi.mock("@/components/hangyumi/HangyumiStage", async () => {
  const { useEffect } = await import("react");
  function Gallows({ dealt, onArrived }: { dealt: boolean; onArrived: () => void }) {
    useEffect(() => {
      stage.land = onArrived;
      if (dealt && !stage.hold) onArrived();
    }, [dealt, onArrived]);
    return <div data-testid="gallows" data-dealt={String(dealt)} />;
  }
  return { default: Gallows };
});
vi.mock("@/components/wordvault/WordvaultStage", async () => {
  const { useEffect } = await import("react");
  type Props = {
    round: HangyumiRound | null; outfit: unknown; dressed: boolean; dealt: boolean; onArrived: () => void; label: string;
    present?: { key: string; itemId: string } | null; onPresented?: () => void;
  };
  function Stage({ round, outfit, dressed, dealt, onArrived, label, present, onPresented }: Props) {
    useEffect(() => {
      stage.land = onArrived;
      if (dealt && dressed && !stage.hold) onArrived();
    }, [dealt, dressed, onArrived]);
    /* The chest sends the piece out at once here. */
    useEffect(() => { if (present) onPresented?.(); }, [present, onPresented]);
    return (
      <div
        data-testid="vault"
        data-round={round?.id ?? ""}
        data-guessed={round?.guessed.join("") ?? ""}
        data-outfit={JSON.stringify(outfit)}
        data-dressed={String(dressed)}
        data-dealt={String(dealt)}
        aria-label={label}
      />
    );
  }
  return { default: Stage };
});
/* No WebGL here: the reveal keeps the piece's shop picture. */
vi.mock("@/lib/starweaver/relicShowcase", () => ({ createRelicShowcase: () => null }));
vi.mock("@/components/shop/EnergyCookie", () => ({ default: () => <span aria-hidden="true" /> }));
vi.mock("@/components/shop/ShopThumb", () => ({ default: ({ item }: { item: { id: string } }) => <span data-testid="thumb" data-item={item.id} /> }));

const WORDS: PracticeWord[] = [
  { language: "fr", level: "C1", answer: "éphémère", partOfSpeech: "adj", clues: { en: "lasting a very short time" } },
  { language: "en", level: "C1", answer: "candid", partOfSpeech: "adj", clues: { en: "honest and direct" } },
];

function play(service: HangyumiService = createPreviewHangyumi({ words: WORDS, delayMs: 0 })) {
  const loadWallet = vi.fn(async () => ({ outfit: { head: "beret", neck: "pal-fox", charm: "hatch-dragon" }, balance: 240 }));
  render(<HangyumiGame service={service} defaultLanguage="fr" loadWallet={loadWallet} game="wordvault" />);
  return { service };
}

async function guess(char: string) {
  const button = await screen.findByRole("button", { name: `Guess ${char}` });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(
    screen.queryByRole("button", { name: `${char}, already guessed` }) ?? screen.queryByRole("button", { name: "Next word" }),
  ).toBeInTheDocument());
}

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("hangyumi-level", "C1");
});
afterEach(() => {
  reader.language = "english";
  stage.hold = false;
  stage.land = null;
});

describe("Wordvault's way in", () => {
  it("lays out the clue and the keys only once Yumi has landed, and takes no guess before", async () => {
    stage.hold = true;
    play();
    await screen.findByText("lasting a very short time");
    const page = () => document.querySelector("[data-arrival]");
    // She is sent for once the word is dealt and her wallet has answered.
    await waitFor(() => expect(screen.getByTestId("vault")).toHaveAttribute("data-dressed", "true"));
    expect(screen.getByTestId("vault")).toHaveAttribute("data-dealt", "true");
    expect(page()).toHaveAttribute("data-arrival", "waiting");
    fireEvent.click(screen.getByRole("button", { name: "Guess z" }));
    expect(screen.queryByRole("button", { name: "z, already guessed" })).toBeNull();
    act(() => stage.land?.());
    expect(page()).toHaveAttribute("data-arrival", "landing");
    await waitFor(() => expect(page()).toHaveAttribute("data-arrival", "done"), { timeout: 2000 });
    await guess("z");
    expect(screen.getByRole("button", { name: "z, already guessed" })).toBeInTheDocument();
  });

  it("holds Hangyumi's keys too, until its first line has come to rest (Chi, 2026-11-11)", async () => {
    stage.hold = true;
    const loadWallet = vi.fn(async () => ({ outfit: {}, balance: 0 }));
    render(<HangyumiGame service={createPreviewHangyumi({ words: WORDS, delayMs: 0 })} defaultLanguage="fr" loadWallet={loadWallet} />);
    await screen.findByText("lasting a very short time");
    const page = () => document.querySelector("[data-arrival]");
    await waitFor(() => expect(screen.getByTestId("gallows")).toHaveAttribute("data-dealt", "true"));
    expect(page()).toHaveAttribute("data-arrival", "waiting");
    fireEvent.click(screen.getByRole("button", { name: "Guess z" }));
    expect(screen.queryByRole("button", { name: "z, already guessed" })).toBeNull();
    act(() => stage.land?.());
    expect(page()).toHaveAttribute("data-arrival", "landing");
    await waitFor(() => expect(page()).toHaveAttribute("data-arrival", "done"), { timeout: 2000 });
  });
});

describe("Yumi Wordvault", () => {
  it("is Hangyumi's screen with its own sign, stage and words", async () => {
    play();
    expect(await screen.findByText("lasting a very short time")).toBeInTheDocument();
    // The full name is the heading; the sign, where it would not fit, says Wordvault.
    expect(screen.getByRole("heading", { level: 1, name: /Yumi Wordvault/ })).toBeInTheDocument();
    expect(screen.getByText("Wordvault")).toBeInTheDocument();
    expect(screen.queryByTestId("gallows")).toBeNull();
    // Yumi wears her own clothes from the start, not only once the word is won.
    await waitFor(() => expect(screen.getByTestId("vault")).toHaveAttribute("data-outfit", JSON.stringify({ head: "beret" })));
    expect(screen.getByTestId("vault")).toHaveAttribute("aria-label", "Yumi on the path to the chest: 0 of 3 copies sent out");
    fireEvent.click(screen.getByRole("button", { name: "How Yumi Wordvault works" }));
    expect(await screen.findByText(/shared with Hangyumi/)).toBeInTheDocument();
  });

  it("sends out her U, then I, then O", async () => {
    play();
    await screen.findByText("lasting a very short time");
    const chips = () => Array.from(document.querySelectorAll("[data-piece]"));
    expect(chips().map(chip => chip.textContent)).toEqual(["U", "I", "O"]);
    await guess("z");
    expect(chips().map(chip => chip.getAttribute("data-hung"))).toEqual(["true", "false", "false"]);
    expect(screen.getByTestId("vault")).toHaveAttribute("aria-label", "Yumi on the path to the chest: 1 of 3 copies sent out");
  });

  it("opens the vault when the word is found, and pays as Hangyumi does", async () => {
    play();
    await screen.findByText("lasting a very short time");
    for (const char of ["é", "p", "h", "m", "è", "r", "e"]) await guess(char);
    expect(await screen.findByRole("heading", { name: "The vault opens!" })).toBeInTheDocument();
    expect(screen.getByText("90 capsules this round.")).toBeInTheDocument();
    expect(screen.getByText("Word bonus +27")).toBeInTheDocument();
  });

  it("keeps its own word in progress, apart from Hangyumi's, at the same language and level", async () => {
    window.localStorage.setItem("hangyumi-round:fr:C1", "a-hangyumi-round");
    play();
    await screen.findByText("lasting a very short time");
    const id = window.localStorage.getItem("wordvault-round:fr:C1");
    expect(id).toBeTruthy();
    expect(id).not.toBe("a-hangyumi-round");
    expect(screen.getByTestId("vault")).toHaveAttribute("data-round", id);
    expect(window.localStorage.getItem("hangyumi-round:fr:C1")).toBe("a-hangyumi-round");
  });
});

describe("a language picked in the middle of a word", () => {
  it("waits for the word, as a level does, so the streak is never lost by switching", async () => {
    play();
    await screen.findByText("lasting a very short time");
    await guess("é");
    fireEvent.click(screen.getByRole("button", { name: "Fr, Learning language: French" }));
    fireEvent.click(await screen.findByRole("radio", { name: /English/ }));
    // Still the French word, with what comes next said over the studio.
    expect(screen.getByText("lasting a very short time")).toBeInTheDocument();
    expect(screen.getByText("The next word will be in English.")).toBeInTheDocument();
    for (const char of ["p", "h", "m", "è", "r", "e"]) await guess(char);
    fireEvent.click(await screen.findByRole("button", { name: /Next word/ }));
    expect(await screen.findByText("honest and direct")).toBeInTheDocument();
    expect(screen.queryByText("The next word will be in English.")).toBeNull();
  });

  it("switches at once when no letter has been guessed yet", async () => {
    play();
    await screen.findByText("lasting a very short time");
    fireEvent.click(screen.getByRole("button", { name: "Fr, Learning language: French" }));
    fireEvent.click(await screen.findByRole("radio", { name: /English/ }));
    expect(await screen.findByText("honest and direct")).toBeInTheDocument();
  });
});

describe("a word in play on another device", () => {
  it("is picked up here, and this device keeps its round from then on", async () => {
    const service = createPreviewHangyumi({ words: WORDS, delayMs: 0 });
    // Dealt and half-guessed on the phone; this device has never seen it.
    await service.start({ roundId: "the-phone-round", language: "fr", level: "C1", hintLanguage: "en", game: "wordvault" });
    await service.guess("the-phone-round", "é");
    play(service);
    await screen.findByText("lasting a very short time");
    await waitFor(() => expect(screen.getByTestId("vault")).toHaveAttribute("data-round", "the-phone-round"));
    expect(screen.getByTestId("vault")).toHaveAttribute("data-guessed", "é");
    expect(window.localStorage.getItem("wordvault-round:fr:C1")).toBe("the-phone-round");
  });
});

describe("a guess answered after the reader moved on", () => {
  it("never replaces the new language's word with the old one's", async () => {
    const base = createPreviewHangyumi({ words: WORDS, delayMs: 0 });
    let release: (() => void) | null = null;
    const service: HangyumiService = {
      ...base,
      guess: (id, letter) => new Promise(resolve => { release = () => resolve(base.guess(id, letter)); }),
    };
    play(service);
    await screen.findByText("lasting a very short time");
    /* No guess is taken until the stage has said it arrived, which can be
       a moment after the clue is drawn (npm run test:late-react). */
    await waitFor(() => expect(document.querySelector("[data-arrival]")).not.toHaveAttribute("data-arrival", "waiting"));
    fireEvent.click(screen.getByRole("button", { name: "Guess é" }));
    await waitFor(() => expect(release).not.toBeNull());
    // While it is out, the reader switches to English.
    fireEvent.click(screen.getByRole("button", { name: "Fr, Learning language: French" }));
    fireEvent.click(await screen.findByRole("radio", { name: /English/ }));
    expect(await screen.findByText("honest and direct")).toBeInTheDocument();
    release!();
    await new Promise(resolve => setTimeout(resolve, 30));
    expect(screen.getByText("honest and direct")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "The word" })).getAllByText("a hidden letter")).toHaveLength(6);
    expect(screen.queryByRole("button", { name: "Guess é" })).toBeNull();
  });
});

describe("Wordvault's chests on the screen", () => {
  it("shows the streak and the chest this word holds, and what it gave once won", async () => {
    play(createPreviewHangyumi({ words: WORDS, delayMs: 0, streak: 3, pick: ids => ids[0] }));
    await screen.findByText("lasting a very short time");
    expect(screen.getByRole("img", { name: /^3 words won in a row/ })).toBeInTheDocument();
    expect(screen.getByText("Medium chest ×2")).toBeInTheDocument();
    for (const char of ["é", "p", "h", "m", "è", "r", "e"]) await guess(char);
    expect(await screen.findByRole("heading", { name: "The vault opens!" })).toBeInTheDocument();
    expect(screen.getByText("+90 capsules, beyond today's 333")).toBeInTheDocument();
    // The piece is shown whole first; under the reveal, the card names it too.
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Close" }));
    expect(screen.getByText(SHOP_ITEMS[0].names.english)).toBeInTheDocument();
    expect(screen.getByTestId("thumb")).toHaveAttribute("data-item", SHOP_ITEMS[0].id);
    expect(screen.getByRole("img", { name: /^4 words won in a row/ })).toBeInTheDocument();
  });

  it("names a Mythic Vault piece as one", async () => {
    play(createPreviewHangyumi({ words: WORDS, delayMs: 0, streak: 6, pick: ids => ids[0] }));
    await screen.findByText("lasting a very short time");
    expect(screen.getByText("Premium chest ×3")).toBeInTheDocument();
    for (const char of ["é", "p", "h", "m", "è", "r", "e"]) await guess(char);
    expect(await screen.findByText("+180 capsules, beyond today's 333")).toBeInTheDocument();
    // Out of the chest, shown whole first: its origin, its name, a line about it.
    const dialog = await screen.findByRole("dialog", { name: MYTHIC_ITEMS[0].names.english });
    expect(dialog).toHaveAttribute("data-collection", "mythic");
    expect(within(dialog).getByText("Greek myth · The Mythic Vault")).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription(MYTHIC_ITEMS[0].intro.english);
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText(MYTHIC_ITEMS[0].names.english)).toBeInTheDocument();
    expect(screen.getByText(/From the Mythic Vault/)).toBeInTheDocument();
  });

  it("shows a medium chest's piece from the shelves whole too (Chi, 2026-11-12)", async () => {
    play(createPreviewHangyumi({ words: WORDS, delayMs: 0, streak: 3, pick: ids => ids[0] }));
    await screen.findByText("lasting a very short time");
    for (const char of ["é", "p", "h", "m", "è", "r", "e"]) await guess(char);
    expect(await screen.findByText(/beyond today's 333/)).toBeInTheDocument();
    const piece = SHOP_ITEMS[0];
    const dialog = await screen.findByRole("dialog", { name: piece.names.english });
    expect(dialog).toHaveAttribute("data-collection", "chest");
    expect(within(dialog).getByText("Medium chest · Yumi Shop")).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription("The chest brought you a piece from the shop’s shelves. It’s in your wardrobe now.");
  });
});
