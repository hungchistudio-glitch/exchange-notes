import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   Feeding her on Cosmic's Home (Chi, 2026-12-30: 餵食就是複習, 一般版和
   星際版都做). The cores are the library's tray, set out round her; what is
   the bridge's own is tried here: how many, that she asks first, looks and
   bites, when her row is read, and that they step aside.
   ========================================================= */

const pet = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn(), user: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/supabase/sessionUser", () => ({ getSessionUser: pet.user }));
vi.mock("@/lib/pet/repository", async (original) => ({
  ...(await original<typeof import("@/lib/pet/repository")>()), getOrCreatePetState: pet.read, saveFedProgress: pet.save,
}));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "en", supportLanguage: "zh-TW" }) }));
vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => null }));
vi.mock("@/lib/speech", async (original) => ({
  ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn(), stopSpeech: vi.fn() }));
vi.mock("@/lib/review/saveReviewResult", () => ({
  gradeCard: vi.fn(async (word, grade) => ({ update: nextReview(word, grade), energy: 3 })),
}));

import DeckCapsules, { type DeckLibrary } from "@/components/cosmic/DeckCapsules";
import { reviewWords } from "@/components/home/yumi/reviewWords";
import english from "@/lib/i18n/en";
import type { HerStage } from "@/lib/cosmic/coresRound";
import { subscribeToHomeMoments } from "@/lib/home/homeMoments";
import type { PetState } from "@/lib/pet/types";
import { gradeCard } from "@/lib/review/saveReviewResult";
import { nextReview } from "@/lib/review/schedule";

const copy = english.capsules;
const ROW: PetState = { user_id: "reader", fed_word_ids: ["old"], total_cookies_fed: 4, last_fed_at: null, last_opened_at: null, created_at: "", updated_at: "" };
/** A phone's stage, with nobody beside her. */
const STAGE: HerStage = { width: 358, height: 303, her: { x: 179, y: 142.4, r: 87.9 }, littleOnes: [] };

const cores = () => [...document.querySelectorAll<HTMLElement>("[data-yumi-cookie]")];
const reveal = () => fireEvent.click(screen.getByRole("button", { name: copy.reveal }));
const answer = (name: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));

/** The bridge's stage, with the library as the page has it. */
function bridge(more: Partial<DeckLibrary> = {}, who: () => HerStage | null = () => STAGE) {
  const stageRef = createRef<HTMLElement>(), stageNow = { current: who };
  const gazes: Array<{ x: number; y: number } | null> = [], bites = vi.fn();
  const page: { aside: (aside: boolean) => void } = { aside: () => {} };
  function Stage() {
    const [items, setItems] = useState(more.items ?? reviewWords);
    const [aside, setAside] = useState(false);
    page.aside = setAside;
    return (
      <section ref={stageRef}>
        <DeckCapsules
          library={{ items, updateItem: (item) => setItems((rows) => rows.map((row) => (row.id === item.id ? item : row))), ...("save" in more ? { save: more.save } : {}) }}
          stageRef={stageRef}
          stageNow={stageNow}
          aside={aside}
        />
      </section>
    );
  }
  const view = render(<Stage />);
  stageRef.current!.addEventListener("yumi-cookie-gaze", (event) => gazes.push((event as CustomEvent).detail));
  stageRef.current!.addEventListener("yumi-cookie-bite", bites);
  return { ...view, page, stageNow, gazes, bites, box: view.container.querySelector<HTMLElement>("[data-deck-capsules]")! };
}

beforeEach(() => {
  pet.user.mockReset().mockResolvedValue({ id: "reader" });
  pet.read.mockReset().mockResolvedValue(ROW);
  pet.save.mockReset().mockImplementation(async (_, state: PetState) => state);
  vi.mocked(gradeCard).mockClear();
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe("the cores on the bridge", () => {
  it("stands three round her, each in a place of its own, and reads nothing of hers until she is fed", () => {
    bridge();
    expect(cores()).toHaveLength(3);
    const places = cores().map((core) => `${core.style.getPropertyValue("--at-x")} ${core.style.getPropertyValue("--at-y")}`);
    expect(new Set(places).size).toBe(3);
    expect(places.join()).toMatch(/^[\d.]+px [\d.]+px,/);
    expect(pet.read).not.toHaveBeenCalled();
  });

  it("stands nowhere until she says where she is, and stays put while she is being turned", () => {
    vi.useFakeTimers();
    let now: HerStage | null = null;
    const { stageNow } = bridge({}, () => now);
    act(() => vi.advanceTimersByTime(1_000));
    expect(cores()).toHaveLength(0);
    now = STAGE;
    act(() => vi.advanceTimersByTime(100));
    expect(cores()).toHaveLength(3);
    const before = cores().map((core) => core.style.cssText);
    stageNow.current = () => null;
    act(() => vi.advanceTimersByTime(2_000));
    expect(cores().map((core) => core.style.cssText)).toEqual(before);
  });

  it("asks its word first, and only one that is remembered is eaten", async () => {
    const fed = vi.fn(), stop = subscribeToHomeMoments((moment) => { if (moment === "word-fed") fed(); });
    const { gazes, bites } = bridge();
    const [first] = cores(), word = first.getAttribute("aria-label")!.split(",")[0];
    fireEvent.click(first);
    expect(await screen.findByRole("dialog")).toHaveTextContent(word);
    // She looks at it, at her mouth, and nothing has been eaten yet.
    await waitFor(() => expect(gazes.at(-1)).toEqual({ x: expect.any(Number), y: expect.any(Number) }));
    expect(fed).not.toHaveBeenCalled();

    reveal();
    answer(copy.remembered);
    expect(bites).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(fed).toHaveBeenCalledTimes(1));
    expect(vi.mocked(gradeCard).mock.calls[0][1]).toBe("good");
    expect(gazes.at(-1)).toBeNull();
    // Counted in her row, which was read meanwhile.
    await waitFor(() => expect(pet.save).toHaveBeenCalledTimes(1));
    expect(pet.save.mock.calls[0][1]).toMatchObject({ total_cookies_fed: 5, last_fed_at: expect.any(String) });
    expect(pet.read).toHaveBeenCalledTimes(1);
    // The next word has its place.
    await waitFor(() => expect(cores()).toHaveLength(3));
    expect(cores().every((core) => !core.getAttribute("aria-label")!.startsWith(`${word},`))).toBe(true);
    stop();
  });

  it("lets a forgotten one float back, resting, and she has eaten nothing", async () => {
    const fed = vi.fn(), stop = subscribeToHomeMoments((moment) => { if (moment === "word-fed") fed(); });
    const { bites } = bridge();
    fireEvent.click(cores()[0]);
    await screen.findByRole("dialog");
    reveal();
    answer(copy.forgot);
    await waitFor(() => expect(document.querySelectorAll("[data-yumi-cookie][data-resting]")).toHaveLength(1));
    expect(bites).not.toHaveBeenCalled();
    expect(fed).not.toHaveBeenCalled();
    expect(pet.save).not.toHaveBeenCalled();
    stop();
  });

  it("steps aside for the six rooms and the console, out of the keyboard's way too", () => {
    const { box, page } = bridge();
    expect(box).not.toHaveAttribute("inert");
    act(() => page.aside(true));
    expect(box).toHaveAttribute("inert");
    expect(box).toHaveAttribute("data-aside");
    act(() => page.aside(false));
    expect(box).not.toHaveAttribute("inert");
  });

  it("moves one over when something comes to stand where it is", () => {
    vi.useFakeTimers();
    const { stageNow } = bridge();
    const at = () => cores().map((core) => core.style.getPropertyValue("--at-x"));
    const before = at();
    const x = parseFloat(before[0]), y = parseFloat(cores()[0].style.getPropertyValue("--at-y"));
    stageNow.current = () => ({ ...STAGE, littleOnes: [{ left: x - 30, top: y - 30, right: x + 30, bottom: y + 30 }] });
    act(() => vi.advanceTimersByTime(600));
    expect(at()[0]).not.toBe(before[0]);
    expect(at().slice(1)).toEqual(before.slice(1));
  });

  it("keeps nothing of a review screen's", async () => {
    const save = vi.fn(async (word, grade) => ({ update: nextReview(word, grade), energy: 3 }));
    bridge({ save });
    fireEvent.click(cores()[0]);
    await screen.findByRole("dialog");
    reveal();
    answer(copy.remembered);
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 400)); });
    expect(gradeCard).not.toHaveBeenCalled();
    expect(pet.read).not.toHaveBeenCalled();
    expect(pet.save).not.toHaveBeenCalled();
  });
});
