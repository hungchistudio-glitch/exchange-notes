import { existsSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import PetShowcase from "@/components/landing/sections/PetShowcase";
import { GHOST_PRESS } from "@/components/landing/sections/sectionLife";
import { getTranslations } from "@/lib/i18n";
import { metPet, rememberMetPet } from "@/lib/landing/metPet";
import { PET_WORDS, type PetStage } from "@/lib/landing/petStage";
import { petWordsFor } from "@/lib/landing/petWords";
import { LANGUAGE_CODES } from "@/lib/languages";
import { HATCHLING_ITEMS } from "@/lib/shop/companionCollection";

/* The landing page's egg (Chi, 2026-12-25): three words, somebody, a word asked. */

const stage = vi.hoisted(() => ({ made: null as null | { hatched: boolean; onHatched(): void }, feed: vi.fn(), open: vi.fn(), touch: vi.fn(), say: vi.fn(), pet: vi.fn() }));
vi.mock("@/lib/landing/petStage", () => ({
  PET_WORDS: 3,
  createPetStage: (_canvas: unknown, _id: string, options: { hatched: boolean; onHatched(): void }) => {
    stage.made = options;
    return { ready: Promise.resolve(true), feed: stage.feed, open: stage.open, touch: stage.touch, speak: vi.fn(), play: vi.fn(), dispose: vi.fn() } satisfies PetStage;
  },
}));
vi.mock("@/lib/sound/interfaceSounds", () => ({ interfaceSounds: { knock: vi.fn(), hatched: vi.fn() }, listenToEgg: vi.fn() }));
vi.mock("@/lib/shop/petSpeech", () => ({ sayAsPet: stage.pet }));
vi.mock("@/components/landing/listen", () => ({ useSpeaker: () => ({ say: stage.say }) }));

const t = getTranslations("english")!;
const show = async () => {
  render(<PetShowcase copy={t.landing.pets} family={t.family} language="english" cta={<button type="button">home</button>} />);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
};
const word = (index: number) => screen.getByRole("group", { name: t.landing.pets.wordsLabel }).querySelectorAll("button")[index];

beforeEach(() => {
  window.localStorage.clear();
  stage.made = null;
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

  it("has somebody met this week still there, who asks a word and is glad of an answer", async () => {
    rememberMetPet("hatch-axolotl");
    await show();
    expect(stage.made?.hatched).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: t.family.listen }));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    expect(stage.pet.mock.calls[0].slice(0, 3)).toEqual(["hatch-axolotl", "luna", "it-IT"]);
    expect(screen.queryByText("moon")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: t.family.remembered }));
    expect(screen.getByText("moon")).toBeTruthy();
  });

  it("puts an open question away when a later form is looked at", async () => {
    rememberMetPet("hatch-axolotl");
    await show();
    fireEvent.click(screen.getByRole("button", { name: t.family.listen }));
    fireEvent.click(screen.getByRole("button", { name: `${t.family.stages[4]} · 333 words` }));
    expect(screen.queryByRole("button", { name: t.family.remembered })).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("333 words");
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

  it("has a picture of each of the seven in each of its five forms", () => {
    for (const { id } of HATCHLING_ITEMS) for (const form of [0, 1, 2, 3, 4]) {
      expect(existsSync(join(process.cwd(), "public/landing-pets", `${id}-${form}.webp`)), `${id} ${form}`).toBe(true);
    }
  });
});
