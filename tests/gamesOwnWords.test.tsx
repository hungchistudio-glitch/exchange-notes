import { readFileSync } from "node:fs";

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import GamesHub from "@/components/games/GamesHub";
import HangyumiGame, { type GameKind } from "@/components/hangyumi/HangyumiGame";
import { comesBack, ownWordsFirst, setOwnWordsFirst } from "@/lib/hangyumi/ownWords";
import { KEYBOARDS, readGuess, readRound, type HangyumiLevel, type HangyumiReview } from "@/lib/hangyumi/rules";
import { createPreviewHangyumi, createSupabaseHangyumi, type OwnPracticeWord, type PracticeWord } from "@/lib/hangyumi/service";
import type { LanguageCode } from "@/lib/languages";
import { ENERGY_LANDED_EVENT } from "@/lib/shop/energy";

/*
 * Whole-screen flows, played in real time (see hangyumiGame.test.tsx): they
 * get the time a busy machine needs.
 */
vi.setConfig({ testTimeout: 20_000 });

/* =========================================================
   The reader's own words in the games (Chi, 2026-12-28: 遊戲先出自己存的
   字，不夠再用內建字，猜對算記得，猜錯算忘記，玩遊戲就等於複習)

   Which word is dealt and what playing it does is the database's
   (supabase/tests/games_own_words.sql). Here: what the page asks for, what
   it shows of such a word, and what the library hears of it.
   ========================================================= */

const reader = vi.hoisted(() => ({ language: "english" as "english" | "traditional-chinese" }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => reader.language }));
vi.mock("@/lib/speech", async (original) => ({
  ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn(), speechSupported: () => true, stopSpeech: vi.fn() }));
vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => undefined }));
const stage = vi.hoisted(() => async () => {
  const { useEffect } = await import("react");
  function Stage({ dealt, onArrived }: { dealt: boolean; onArrived: () => void }) {
    useEffect(() => { if (dealt) onArrived(); }, [dealt, onArrived]);
    return null;
  }
  return { default: Stage };
});
vi.mock("@/components/hangyumi/HangyumiStage", () => stage());
vi.mock("@/components/wordvault/WordvaultStage", () => stage());
vi.mock("@/components/starweaver/StarweaverStage", () => stage());
vi.mock("@/lib/starweaver/relicShowcase", () => ({ createRelicShowcase: () => null }));
vi.mock("@/components/shop/EnergyCookie", () => ({ default: () => <span aria-hidden="true" /> }));

const BANK: PracticeWord[] = [
  { language: "es", level: "B1", answer: "manta", partOfSpeech: "noun", clues: { en: "it keeps you warm in bed" } },
];
const OWN: OwnPracticeWord[] = [
  { id: "new-word", partOfSpeech: null, texts: { es: "sol", en: "sun" } },
  { id: "met-word", met: true, partOfSpeech: "phrase", texts: { es: "al fin", en: "at last", "zh-TW": "終於" } },
];

const schedule = {
  status: "learning", next_review_at: "2026-12-29T10:00:00Z", last_reviewed_at: "2026-12-28T10:00:00Z", review_interval: 1,
  review_ease: 2.5, review_count: 1, correct_count: 1, review_repetitions: 1, review_lapses: 0, retention_score: 100,
};

function play(options: { own?: OwnPracticeWord[]; game?: GameKind; translate?: () => Promise<string | null> } = {}) {
  const service = createPreviewHangyumi({ words: BANK, delayMs: 0, own: options.own ?? OWN });
  const start = vi.spyOn(service, "start");
  const onReviewed = vi.fn<(review: HangyumiReview) => void>();
  const saveWord = vi.fn(async () => "saved" as const);
  render(
    <HangyumiGame
      service={service}
      defaultLanguage="es"
      loadWallet={async () => ({ outfit: {}, balance: 240 })}
      translate={options.translate}
      saveWord={saveWord}
      onReviewed={onReviewed}
      game={options.game}
    />,
  );
  return { start, onReviewed, saveWord };
}

async function guess(letters: string) {
  for (const char of letters) {
    const button = await screen.findByRole("button", { name: `Guess ${char}` });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(
      screen.queryByRole("button", { name: `${char}, already guessed` }) ?? screen.queryByRole("button", { name: "Next word" }),
    ).toBeInTheDocument());
  }
}

beforeEach(() => window.localStorage.clear());
afterEach(() => { reader.language = "english"; });

describe("what the page asks the server for", () => {
  it("says which game it is, and whether the reader's own words come first", async () => {
    const rpc = vi.fn(async () => ({ data: { status: "missing", language: "en", level: "B1" }, error: null }));
    const live = createSupabaseHangyumi({ rpc } as never);
    await live.start({ roundId: "a", language: "en", level: "B1", hintLanguage: "en", game: "wordvault", own: true });
    await live.start({ roundId: "b", language: "en", level: "B1", hintLanguage: "en" });
    expect(rpc.mock.calls).toEqual([
      ["hangyumi_start", { p_round_id: "a", p_language: "en", p_level: "B1", p_hint_language: "en", p_game: "wordvault", p_own: true }],
      ["hangyumi_start", { p_round_id: "b", p_language: "en", p_level: "B1", p_hint_language: "en", p_game: "hangyumi", p_own: false }],
    ]);
  });

  it("spells a saved word with the letters the keyboard has", () => {
    const sql = readFileSync("supabase/migrations/20261228140000_games_deal_own_words.sql", "utf8");
    const [, base, es, fr, it] = /v_keys := '([a-z]+)' \|\| case p_language\s+when 'es' then '([^']+)' when 'fr' then '([^']+)' when 'it' then '([^']+)' else '' end/.exec(sql)!;
    const keys = (language: keyof typeof KEYBOARDS) => [...KEYBOARDS[language].letters, ...KEYBOARDS[language].accents].sort().join("");
    expect([keys("en"), keys("es"), keys("fr"), keys("it")])
      .toEqual([base, base + es, base + fr, base + it].map(letters => [...letters].sort().join("")));
  });
});

describe("reading a word of the reader's own", () => {
  const row = { id: "r", status: "won", language: "es", level: "B1", own: true, slots: [], guessed: [] };

  it("knows it from the bank's, with or without its kind", () => {
    expect(readRound(row)).toMatchObject({ own: true, partOfSpeech: null, review: null });
    expect(readRound({ ...row, partOfSpeech: "phrase" }).partOfSpeech).toBe("phrase");
    expect(readRound({ ...row, own: undefined })).toMatchObject({ own: false, partOfSpeech: "noun" });
  });

  it("holds the review it was only once the round is over, and only one it can read", () => {
    const review = { itemId: "w", energy: 3, schedule };
    expect(readRound({ ...row, review }).review).toEqual(review);
    expect(readRound({ ...row, review: { ...review, energy: null } }).review?.energy).toBeNull();
    expect(readRound({ ...row, status: "playing", review }).review).toBeNull();
    expect(readRound({ ...row, review: { ...review, schedule: { ...schedule, next_review_at: "soon" } } }).review).toBeNull();
    expect(readGuess({ ...row, review, paid: { letter: 0, word: 0, review: 3 }, balance: 9 }).paid.review).toBe(3);
  });

  it("says when it comes back in the reader's language", () => {
    const after = (hours: number) => ({ last_reviewed_at: "2026-12-28T10:00:00Z", next_review_at: new Date(Date.parse("2026-12-28T10:00:00Z") + hours * 3_600_000).toISOString() });
    expect([1 / 6, 5, 24, 144].map(hours => comesBack(after(hours), "en"))).toEqual(["in 10 minutes", "in 5 hours", "tomorrow", "in 6 days"]);
    expect([1 / 6, 24, 144].map(hours => comesBack(after(hours), "zh-TW"))).toEqual(["10 分鐘後", "明天", "6 天後"]);
    // Japanese writes its counts without the space Intl puts in.
    expect([1 / 6, 24, 144].map(hours => comesBack(after(hours), "ja"))).toEqual(["10分後", "明日", "6日後"]);
  });
});

describe("a word of the reader's own on the screen", () => {
  it("comes before the bank's, the one met before first, and wears its mark", async () => {
    const { start } = play();
    expect(await screen.findByText("at last")).toBeInTheDocument();
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ own: true }));
    expect(screen.getByText("Your word")).toBeInTheDocument();
    expect(screen.getByText("phrase")).toBeInTheDocument();
    await guess("alfin");
    fireEvent.click(await screen.findByRole("button", { name: "Next word" }));
    // A new one, whose kind it was never told.
    expect(await screen.findByText("sun")).toBeInTheDocument();
    expect(screen.queryByText("noun")).toBeNull();
    await guess("sol");
    fireEvent.click(await screen.findByRole("button", { name: "Next word" }));
    expect(await screen.findByText("it keeps you warm in bed")).toBeInTheDocument();
    expect(screen.queryByText("Your word")).toBeNull();
    expect(screen.getByText("noun")).toBeInTheDocument();
  });

  it("guessed, was a review remembered: said once with when it comes back and what it paid, and told to the library", async () => {
    const landed = vi.fn();
    const listen = (event: Event) => landed((event as CustomEvent<{ amount: number }>).detail.amount);
    window.addEventListener(ENERGY_LANDED_EVENT, listen);
    const translate = vi.fn(async () => "never asked");
    const { onReviewed, saveWord } = play({ translate });
    await screen.findByText("at last");
    await guess("alfin");
    expect(await screen.findByText("Also reviewed: remembered")).toBeInTheDocument();
    expect(screen.getByText("It comes back in 6 days")).toBeInTheDocument();
    expect(screen.getByText(/Review \+3/)).toBeInTheDocument();
    // The library has it already: no key to keep it, and its own other side
    // for its card, which is asked for once the round is over.
    await waitFor(() => expect(screen.getAllByText("at last").length).toBeGreaterThan(1));
    expect(screen.queryByRole("button", { name: /Save|Keep/ })).toBeNull();
    expect(saveWord).not.toHaveBeenCalled();
    expect(translate).not.toHaveBeenCalled();
    expect(onReviewed).toHaveBeenCalledTimes(1);
    expect(onReviewed.mock.calls[0][0]).toMatchObject({ itemId: "met-word", energy: 3, schedule: { review_count: 2, correct_count: 2 } });
    // The last letter's 3, the word's 9, and the review's own 3.
    expect(landed).toHaveBeenLastCalledWith(15);
    window.removeEventListener(ENERGY_LANDED_EVENT, listen);
  });

  it("missed, was a review forgotten, and back in minutes; and it pays all the same", async () => {
    const { onReviewed } = play();
    await screen.findByText("at last");
    await guess("zxw");
    expect(await screen.findByText("Also reviewed: forgotten")).toBeInTheDocument();
    expect(screen.getByText("It comes back in 10 minutes")).toBeInTheDocument();
    expect(screen.getByText("Review +3")).toBeInTheDocument();
    expect(onReviewed.mock.calls[0][0].schedule).toMatchObject({ review_lapses: 1, review_repetitions: 0 });
  });

  it("is dealt in the other two games as well", async () => {
    const { start } = play({ game: "starweaver" });
    expect(await screen.findByText("at last")).toBeInTheDocument();
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ game: "starweaver", own: true }));
    expect(screen.getByText("Your word")).toBeInTheDocument();
  });

  it("can be turned off in the rules: the word on screen stays, the next is the bank's, and it is remembered", async () => {
    const { start } = play();
    await screen.findByText("at last");
    fireEvent.click(screen.getByRole("button", { name: "How Hangyumi works" }));
    const sheet = await screen.findByRole("dialog", { name: "How Hangyumi works" });
    expect(within(sheet).getByText(/Your own words due today come first/)).toBeInTheDocument();
    const own = within(sheet).getByRole("switch", { name: /My words first/ });
    expect(own).toHaveAttribute("aria-checked", "true");
    fireEvent.click(own);
    expect(own).toHaveAttribute("aria-checked", "false");
    expect(ownWordsFirst()).toBe(false);
    expect(start).toHaveBeenCalledTimes(1);
    expect(screen.getByText("at last")).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await guess("alfin");
    fireEvent.click(await screen.findByRole("button", { name: "Next word" }));
    expect(await screen.findByText("it keeps you warm in bed")).toBeInTheDocument();
    expect(start).toHaveBeenLastCalledWith(expect.objectContaining({ own: false }));
  });

  it("stays off the next time the game is opened", async () => {
    setOwnWordsFirst(false);
    const { start } = play();
    expect(await screen.findByText("it keeps you warm in bed")).toBeInTheDocument();
    expect(start).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ own: false }));
  });
});

describe("the games hub", () => {
  const hub = () => render(
    <GamesHub loadToday={async () => 0} hrefs={{ hangyumi: "/hangyumi", wordvault: "/wordvault", starweaver: "/starweaver" }} backHref="/home" />,
  );
  const line = "Your words due today come first, so playing is reviewing.";

  it("says playing is reviewing, unless the reader turned that off", async () => {
    const { unmount } = hub();
    await act(async () => undefined);
    expect(screen.getByText(line)).toBeInTheDocument();
    unmount();
    setOwnWordsFirst(false);
    hub();
    await waitFor(() => expect(screen.queryByText(line)).toBeNull());
  });
});

describe("the preview service", () => {
  it("clues a word in a language it is known in, and has no more of them than it was given", async () => {
    const service = createPreviewHangyumi({ words: [{ ...BANK[0], level: "C1" }], delayMs: 0, own: OWN });
    // A level each: a word in play goes on until it is finished.
    const deal = (level: HangyumiLevel, hintLanguage: LanguageCode) =>
      service.start({ roundId: level, language: "es", level, hintLanguage, own: true });
    expect(await deal("B1", "zh-TW")).toMatchObject({ own: true, hint: "終於", hintLanguage: "zh-TW" });
    expect(await deal("B2", "zh-TW")).toMatchObject({ own: true, hint: "sun", hintLanguage: "en" });
    expect(await deal("C1", "en")).toMatchObject({ own: false, hint: "it keeps you warm in bed" });
  });
});
