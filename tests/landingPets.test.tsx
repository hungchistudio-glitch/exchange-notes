import { existsSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import PetShowcase from "@/components/landing/sections/PetShowcase";
import { GHOST_PRESS } from "@/components/landing/sections/sectionLife";
import { getTranslations } from "@/lib/i18n";
import { metPet, rememberMetPet } from "@/lib/landing/metPet";
import type { PetHome } from "@/lib/landing/petHome";
import { PET_WORDS, type PetStage } from "@/lib/landing/petStage";
import { feastFor, petWordsFor } from "@/lib/landing/petWords";
import { LANGUAGE_CODES } from "@/lib/languages";
import { HATCHLING_ITEMS } from "@/lib/shop/companionCollection";
import { GROWS_AT } from "@/lib/shop/growth";

/* The landing page's egg (Chi, 2026-12-25): three words, somebody, a word asked. */

const stage = vi.hoisted(() => ({ made: null as null | { hatched: boolean; onHatched(): void }, feed: vi.fn(), open: vi.fn(), touch: vi.fn(), say: vi.fn(), pet: vi.fn() }));
vi.mock("@/lib/landing/petStage", () => ({
  PET_WORDS: 3,
  createPetStage: (_canvas: unknown, _id: string, options: { hatched: boolean; onHatched(): void }) => {
    stage.made = options;
    return { ready: Promise.resolve(true), feed: stage.feed, open: stage.open, touch: stage.touch, speak: vi.fn(), play: vi.fn(), dispose: vi.fn() } satisfies PetStage;
  },
}));
const home = vi.hoisted(() => ({ made: null as null | { stage: number }, worn: [] as number[], closer: vi.fn(), gulp: vi.fn(), ripe: vi.fn() }));
vi.mock("@/lib/landing/petHome", () => ({
  createPetHome: (_canvas: unknown, _id: string, options: { stage: number }) => {
    home.made = options;
    return {
      ready: Promise.resolve(true), scene: () => null, wear: async (form: number) => { home.worn.push(form); }, closer: home.closer, onIt: () => true,
      turn: vi.fn(), look: vi.fn(), mouth: () => null, touch: vi.fn(), greet: vi.fn(), attend: vi.fn(), speak: vi.fn(), gulp: home.gulp, ripe: home.ripe,
      night: vi.fn(), play: vi.fn(), dispose: vi.fn(),
    } satisfies PetHome;
  },
}));
vi.mock("@/lib/yumi3d/prepareWhenIdle", async original => ({ ...await original<typeof import("@/lib/yumi3d/prepareWhenIdle")>(), prepareWhenIdle: (task: () => Promise<unknown>) => { void task(); return () => {}; } }));
vi.mock("@/lib/yumi3d/evolution/prepare", () => ({ prepareEvolution: () => () => {} }));
const film = vi.hoisted(() => ({ played: [] as string[] }));
vi.mock("@/components/family/EvolutionStage", () => ({
  default: ({ from, to, onDone }: { from: number; to: number; onDone(played: boolean): void }) => <button type="button" onClick={() => { film.played.push(`${from}>${to}`); onDone(true); }}>film</button>,
}));
vi.mock("@/lib/sound/interfaceSounds", () => ({ interfaceSounds: { knock: vi.fn(), hatched: vi.fn(), piece: vi.fn() }, listenToEgg: vi.fn(), wakeForPetVoice: vi.fn() }));
vi.mock("@/lib/shop/petSpeech", () => ({ sayAsPet: stage.pet, watchPetSaying: () => () => {} }));
vi.mock("@/components/landing/listen", () => ({ useSpeaker: () => ({ say: stage.say }) }));

const t = getTranslations("english")!;
const show = async () => {
  render(<PetShowcase copy={t.landing.pets} family={t.family} language="english" cta={<button type="button">home</button>} />);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
};
/** Somebody met before, once Yumi's stage has taken over. */
const showAtHome = async () => {
  await show();
  await screen.findByRole("button", { name: t.family.look });
};
const word = (index: number) => screen.getByRole("group", { name: t.landing.pets.wordsLabel }).querySelectorAll("button")[index];

beforeEach(() => {
  window.localStorage.clear();
  stage.made = null;
  home.made = null;
  home.worn = [];
  film.played = [];
  for (const spy of [stage.feed, stage.open, stage.touch, stage.say, stage.pet]) spy.mockClear();
  vi.stubGlobal("IntersectionObserver", class {
    constructor(private seen: (entries: Array<{ isIntersecting: boolean }>) => void) {}
    observe() { this.seen([{ isIntersecting: true }]); }
    disconnect() {}
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("the landing page's egg", () => {
  it("opens on the third word, and remembers who came out", async () => {
    await show();
    expect(stage.made?.hatched).toBe(false);
    fireEvent.click(word(0));
    fireEvent.click(word(0));
    expect(screen.getByRole("status").textContent).toContain("2 words to go");
    fireEvent.click(word(1));
    expect(stage.open).not.toHaveBeenCalled();
    fireEvent.click(word(2));
    expect(stage.open).toHaveBeenCalledTimes(1);
    expect(metPet()).toBeNull();
    act(() => stage.made!.onHatched());
    expect(HATCHLING_ITEMS.map(item => item.id)).toContain(metPet());
    expect(screen.getByText("home")).toBeTruthy();
  });

  it("is only stirred by the page's own demonstration finger: no word, no voice", async () => {
    await show();
    act(() => { word(0).dispatchEvent(new Event(GHOST_PRESS, { bubbles: true })); });
    expect(stage.touch).toHaveBeenCalledTimes(1);
    expect(stage.say).not.toHaveBeenCalled();
    expect(word(0).getAttribute("aria-pressed")).toBe("false");
  });

  it("has somebody met this week already at home on Yumi, who asks a word and is glad of an answer", async () => {
    rememberMetPet("hatch-axolotl");
    await showAtHome();
    expect(stage.made).toBeNull();
    expect(home.made?.stage).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: t.family.listen }));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    expect(stage.pet.mock.calls[0].slice(0, 3)).toEqual(["hatch-axolotl", "luna", "it-IT"]);
    expect(screen.getByRole("status").textContent).not.toContain("moon");
    fireEvent.click(screen.getByRole("button", { name: t.family.remembered }));
    expect(screen.getByRole("status").textContent).toContain("moon");
  });

  it("puts any form on it at once, and an open question away", async () => {
    rememberMetPet("hatch-axolotl");
    await showAtHome();
    fireEvent.click(screen.getByRole("button", { name: t.family.listen }));
    fireEvent.click(screen.getByRole("button", { name: `${t.family.stages[4]} · 333 words` }));
    expect(screen.queryByRole("button", { name: t.family.remembered })).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("333 words");
    expect(home.worn).toEqual([4]);
  });

  it("comes up close on a tap, and goes back", async () => {
    rememberMetPet("hatch-dragon");
    await showAtHome();
    fireEvent.click(screen.getByRole("button", { name: t.family.look }));
    expect(home.closer).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole("button", { name: t.family.back }));
    expect(home.closer).toHaveBeenLastCalledWith(false);
  });
});

describe("raised on letter capsules", () => {
  const rack = () => within(screen.getByRole("group", { name: t.landing.pets.feedTitle })).getAllByRole("button");

  it("grows at the app's own counts, three capsules to each form, each in the app's own film, and once more from the start", async () => {
    rememberMetPet("hatch-dragon");
    await showAtHome();
    for (const to of [1, 2, 3, 4]) {
      const worth = (GROWS_AT[to - 1] - (to > 1 ? GROWS_AT[to - 2] : 0)) / 3;
      expect(Number.isInteger(worth)).toBe(true);
      expect(rack()).toHaveLength(3);
      expect(rack()[0].textContent).toContain(`+${worth}`);
      fireEvent.click(rack()[0]);
      fireEvent.click(rack()[1]);
      expect(screen.queryByRole("button", { name: t.family.evolveKey })).toBeNull();
      fireEvent.click(rack()[2]);
      expect(home.ripe).toHaveBeenLastCalledWith(true);
      fireEvent.click(screen.getByRole("button", { name: t.family.evolveKey }));
      fireEvent.click(await screen.findByRole("button", { name: "film" }));
      expect(film.played.at(-1)).toBe(`${to - 1}>${to}`);
      expect(screen.getByRole("status").textContent).toContain(`${GROWS_AT[to - 1]} words`);
    }
    fireEvent.click(screen.getByRole("button", { name: t.landing.pets.again }));
    expect(home.worn.at(-1)).toBe(0);
    expect(rack()).toHaveLength(3);
  });

  it("hands the focus on when the key that was pressed goes", async () => {
    rememberMetPet("hatch-dragon");
    await showAtHome();
    for (const capsule of rack()) { capsule.focus(); fireEvent.click(capsule); }
    expect(document.activeElement).toBe(screen.getByRole("button", { name: t.family.evolveKey }));
    fireEvent.click(document.activeElement!);
    const skip = await screen.findByRole("button", { name: "film" });
    skip.focus();
    fireEvent.click(skip);
    expect(document.activeElement).toBe(rack()[0]);
  });

  it("gives an eaten capsule only once, and goes back to the form it has reached", async () => {
    rememberMetPet("hatch-dragon");
    await showAtHome();
    fireEvent.click(screen.getByRole("button", { name: `${t.family.stages[3]} · 99 words` }));
    fireEvent.click(rack()[0]);
    expect(home.worn).toEqual([3, 0]);
    expect((rack()[0] as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("6 more words");
  });
});

describe("what it is made of", () => {
  it("has three words for every reader, none in their own language or giving itself away", () => {
    for (const code of LANGUAGE_CODES) {
      const words = petWordsFor(code);
      expect(words).toHaveLength(PET_WORDS);
      expect(new Set(words.map(one => one.text)).size).toBe(PET_WORDS);
      for (const one of words) {
        expect(one.language).not.toBe(code);
        expect(one.text).not.toBe(one.meaning);
      }
    }
  });

  it("has twelve more to raise it on, none in the reader's language or giving itself away", () => {
    for (const code of LANGUAGE_CODES) {
      const words = feastFor(code);
      expect(words).toHaveLength(12);
      expect(new Set(words.map(one => one.text)).size).toBe(12);
      expect(new Set(words.map(one => one.language)).size).toBeGreaterThan(3);
      for (const one of words) {
        expect(one.language).not.toBe(code);
        expect(one.text).not.toBe(one.meaning);
      }
    }
  });

  it("has a picture of each of the seven in each of its five forms", () => {
    for (const { id } of HATCHLING_ITEMS) for (const form of [0, 1, 2, 3, 4]) {
      expect(existsSync(join(process.cwd(), "public/landing-pets", `${id}-${form}.webp`)), `${id} ${form}`).toBe(true);
    }
  });
});
