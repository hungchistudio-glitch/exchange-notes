import { existsSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import PetShowcase from "@/components/landing/sections/PetShowcase";
import { GHOST_PRESS } from "@/components/landing/sections/sectionLife";
import WordFeeder from "@/components/landing/sections/WordFeeder";
import { getTranslations } from "@/lib/i18n";
import type { FormChange } from "@/lib/landing/formChange";
import { metPet, rememberMetPet } from "@/lib/landing/metPet";
import type { PetHome } from "@/lib/landing/petHome";
import { PET_WORDS, type PetStage } from "@/lib/landing/petStage";
import { feastFor, petWordsFor } from "@/lib/landing/petWords";
import { LANGUAGE_CODES } from "@/lib/languages";
import { HATCHLING_ITEMS } from "@/lib/shop/companionCollection";
import { GROWS_AT } from "@/lib/shop/growth";

/* The landing page's egg (Chi, 2026-12-25): three words, somebody, a word asked. */

const stage = vi.hoisted(() => ({ made: null as null | { hatched: boolean; onHatched(): void }, ready: null as null | Promise<boolean>, feed: vi.fn(), open: vi.fn(), touch: vi.fn(), say: vi.fn(), pet: vi.fn() }));
vi.mock("@/lib/landing/petStage", () => ({
  PET_WORDS: 3,
  createPetStage: (_canvas: unknown, _id: string, options: { hatched: boolean; onHatched(): void }) => {
    stage.made = options;
    return { ready: stage.ready ?? Promise.resolve(true), feed: stage.feed, open: stage.open, touch: stage.touch, speak: vi.fn(), play: vi.fn(), dispose: vi.fn() } satisfies PetStage;
  },
}));
const home = vi.hoisted(() => ({ made: null as null | { stage: number }, worn: [] as number[], met: [] as number[], calm: null as null | (() => boolean), closer: vi.fn(), gape: vi.fn(), gulp: vi.fn(), look: vi.fn(), greet: vi.fn(), ripe: vi.fn() }));
vi.mock("@/lib/landing/petHome", () => ({
  createPetHome: (_canvas: unknown, _id: string, options: { stage: number }) => {
    home.made = options;
    return {
      ready: Promise.resolve(true), scene: () => null, wear: async (form: number) => { home.worn.push(form); }, meet: async (stages: readonly number[], calm: () => boolean) => { home.met = [...stages]; home.calm = calm; }, closer: home.closer, onIt: () => true,
      turn: vi.fn(), look: home.look, mouth: () => ({ x: 200, y: 160, r: 12, px: 0, py: 0 }) as never, touch: vi.fn(), greet: home.greet, attend: vi.fn(), speak: vi.fn(), gape: home.gape, gulp: home.gulp, ripe: home.ripe,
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
vi.mock("@/lib/sound/interfaceSounds", () => ({ interfaceSounds: { knock: vi.fn(), hatched: vi.fn(), piece: vi.fn(), capsule: vi.fn(), dress: vi.fn(), formed: vi.fn() }, listenToEgg: vi.fn(), wakeForPetVoice: vi.fn() }));
vi.mock("@/lib/yumi3d/skin/baked", async original => ({ ...await original<typeof import("@/lib/yumi3d/skin/baked")>(), loadSkin: async () => {} }));
/* The light it changes in: closed until told to open. */
const light = vi.hoisted(() => ({ on: false, begun: [] as string[], opened: 0, shut: [] as Array<() => void> }));
vi.mock("@/lib/landing/formChange", () => ({
  createFormChange: () => (light.on ? {
    begin: (_from: string, to: string) => { light.begun.push(to); for (const done of light.shut.splice(0)) done(); return new Promise<void>(done => { light.shut.push(done); }); },
    open: async () => { light.opened += 1; },
    dispose: () => {},
  } satisfies FormChange : null),
}));
vi.mock("@/lib/shop/petSpeech", () => ({ sayAsPet: stage.pet, watchPetSaying: () => () => {} }));
vi.mock("@/components/landing/listen", () => ({ useSpeaker: () => ({ say: stage.say }) }));

const counted = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics/track", () => ({ track: counted.track }));
const steps = () => new Set(counted.track.mock.calls.map(([event]) => event as string));

const t = getTranslations("english")!;
/** Always the one in the egg here (Chi, 2026-12-26: 小鹿當主角). */
const FAWN = "hatch-forest-fawn";
const show = async () => {
  render(<PetShowcase copy={t.landing.pets} family={t.family} language="english" cta={<button type="button">home</button>} />);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
};
/** Somebody met before, once Yumi's stage has taken over. */
const showAtHome = async () => {
  await show();
  await screen.findByRole("button", { name: t.family.look });
};
const tab = (one: keyof typeof t.landing.pets.tabs) => screen.getByRole("tab", { name: t.landing.pets.tabs[one] });
/** What was asked for a moment ago has been done: what is loaded on demand, and the form put on. */
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
const word = (index: number) => screen.getByRole("group", { name: t.landing.pets.wordsLabel }).querySelectorAll("button")[index];

beforeEach(() => {
  window.localStorage.clear();
  stage.made = null;
  stage.ready = null;
  home.made = null;
  home.worn = [];
  film.played = [];
  Object.assign(light, { on: false, begun: [], opened: 0, shut: [] });
  for (const spy of [stage.feed, stage.open, stage.touch, stage.say, stage.pet, home.closer, home.gape, home.gulp, home.look, home.greet, home.ripe, counted.track]) spy.mockClear();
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
    expect(metPet()).toBe(FAWN);
    expect(screen.getByText("home")).toBeTruthy();
    // Counted as opened, and as nothing it has not done yet.
    expect(steps()).toEqual(new Set(["egg_opened"]));
  });

  it("is the fawn's, whoever was met before, and says that the other six are waiting once it is out", async () => {
    rememberMetPet("hatch-dragon");
    await show();
    expect(stage.made?.hatched).toBe(false);
    const { waiting } = t.landing.pets;
    expect(screen.queryByText(waiting)).toBeNull();
    for (const index of [0, 1, 2]) fireEvent.click(word(index));
    act(() => stage.made!.onHatched());
    const shadows = [...screen.getByText(waiting).parentElement!.querySelectorAll<HTMLElement>("i")].map(one => one.style.getPropertyValue("--who"));
    expect(shadows).toHaveLength(6);
    expect(new Set(shadows).size).toBe(6);
    expect(shadows.join()).not.toContain(FAWN);
  });

  it("has Yumi's own stage begun from the first word on, but not beside the egg's while that is being made", async () => {
    let shown: (live: boolean) => void = () => {};
    stage.ready = new Promise<boolean>(resolve => { shown = resolve; });
    await show();
    fireEvent.click(word(0));
    await settle();
    expect(stage.made).not.toBeNull();
    expect(home.made).toBeNull();
    shown(true);
    await settle();
    expect(home.made?.stage).toBe(0);
  });

  it("is only stirred by the page's own demonstration finger: no word, no voice", async () => {
    await show();
    act(() => { word(0).dispatchEvent(new Event(GHOST_PRESS, { bubbles: true })); });
    expect(stage.touch).toHaveBeenCalledTimes(1);
    expect(stage.say).not.toHaveBeenCalled();
    expect(word(0).getAttribute("aria-pressed")).toBe("false");
  });

  it("has somebody met this week already at home on Yumi, who asks a word and is glad of an answer", async () => {
    rememberMetPet(FAWN);
    await showAtHome();
    expect(stage.made).toBeNull();
    expect(home.made?.stage).toBe(0);
    fireEvent.click(tab("talk"));
    await settle();
    expect(stage.pet.mock.calls[0].slice(0, 3)).toEqual([FAWN, "luna", "it-IT"]);
    expect(screen.getByRole("status").textContent).not.toContain("moon");
    fireEvent.click(screen.getByRole("button", { name: t.family.remembered }));
    expect(screen.getByRole("status").textContent).toContain("moon");
  });

  it("puts any form on it at once, and an open question away", async () => {
    rememberMetPet(FAWN);
    await showAtHome();
    fireEvent.click(tab("talk"));
    fireEvent.click(tab("forms"));
    fireEvent.click(screen.getByRole("button", { name: `${t.family.stages[4]} · 333 words` }));
    await settle();
    expect(screen.queryByRole("button", { name: t.family.remembered })).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("333 words");
    expect(home.worn).toEqual([4]);
  });

  it("changes form inside the light, and only into the last one asked for", async () => {
    light.on = true;
    rememberMetPet(FAWN);
    await showAtHome();
    fireEvent.click(tab("forms"));
    fireEvent.click(screen.getByRole("button", { name: `${t.family.stages[2]} · 33 words` }));
    await settle();
    expect(home.worn).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: `${t.family.stages[3]} · 99 words` }));
    await settle();
    expect(light.begun).toHaveLength(2);
    expect(home.worn).toEqual([]);
    home.greet.mockClear();
    light.shut.splice(0).forEach(done => done());
    await settle();
    expect(home.worn).toEqual([3]);
    expect(light.opened).toBe(1);
    expect(home.greet).toHaveBeenCalledTimes(1);
  });

  it("has its other forms made ready ahead, but never while the light is on", async () => {
    light.on = true;
    rememberMetPet(FAWN);
    await showAtHome();
    expect(home.met).toEqual(expect.arrayContaining([1, 2, 3, 4]));
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 60_000);
    try {
      expect(home.calm!()).toBe(true);
      fireEvent.click(tab("forms"));
      fireEvent.click(screen.getByRole("button", { name: `${t.family.stages[2]} · 33 words` }));
      expect(home.calm!()).toBe(false);
      light.shut.splice(0).forEach(done => done());
      // (On a busy machine the change takes longer than a `settle`, and than a second.)
      await waitFor(() => expect(home.calm!()).toBe(true), { timeout: 5_000 });
    } finally {
      now.mockRestore();
    }
  });

  it("shows one thing to do at a time, and moves between them by the arrow keys", async () => {
    rememberMetPet(FAWN);
    await showAtHome();
    expect(tab("feed").getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("group", { name: t.family.formsLabel })).toBeNull();
    fireEvent.keyDown(tab("feed"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(tab("forms"));
    expect(screen.getByRole("group", { name: t.family.formsLabel })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Keep/ })).toBeNull();
    fireEvent.keyDown(tab("forms"), { key: "ArrowLeft" });
    expect(tab("feed").getAttribute("aria-selected")).toBe("true");
    expect(screen.getAllByRole("tab").filter(one => one.tabIndex === 0)).toEqual([tab("feed")]);
  });

  it("comes up close on a tap, and goes back", async () => {
    rememberMetPet(FAWN);
    await showAtHome();
    fireEvent.click(screen.getByRole("button", { name: t.family.look }));
    expect(home.closer).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole("button", { name: t.family.back }));
    expect(home.closer).toHaveBeenLastCalledWith(false);
  });
});

describe("raised on the words kept", () => {
  const keep = () => screen.getByRole("button", { name: /^Keep “/ });

  it("grows at the app's own counts, three words to each form, each in the app's own film, and once more from the start", async () => {
    rememberMetPet(FAWN);
    await showAtHome();
    const given: string[] = [];
    for (const to of [1, 2, 3, 4]) {
      const from = to > 1 ? GROWS_AT[to - 2] : 0, worth = (GROWS_AT[to - 1] - from) / 3;
      expect(Number.isInteger(worth)).toBe(true);
      expect(screen.getByText(t.landing.pets.feedHint.replace("{count}", String(worth)))).toBeTruthy();
      for (const nth of [0, 1, 2]) {
        expect(screen.queryByRole("button", { name: t.family.evolveKey })).toBeNull();
        expect(screen.getByText(`${from + worth * nth} / ${GROWS_AT[to - 1]}`)).toBeTruthy();
        given.push(keep().getAttribute("aria-label")!);
        fireEvent.click(keep());
      }
      expect(home.ripe).toHaveBeenLastCalledWith(true);
      fireEvent.click(screen.getByRole("button", { name: t.family.evolveKey }));
      fireEvent.click(await screen.findByRole("button", { name: "film" }));
      expect(film.played.at(-1)).toBe(`${to - 1}>${to}`);
      expect(screen.getByRole("status").textContent).toContain(`${GROWS_AT[to - 1]} words`);
    }
    expect(new Set(given).size).toBe(12);
    // Somebody met on an earlier visit opened no egg today.
    expect(steps()).toEqual(new Set(["pet_fed", "pet_evolved"]));
    fireEvent.click(screen.getByRole("button", { name: t.landing.pets.again }));
    await settle();
    expect(home.worn.at(-1)).toBe(0);
    expect(screen.getByText("0 / 9")).toBeTruthy();
  });

  it("hands the focus on when the key that was pressed goes", async () => {
    rememberMetPet(FAWN);
    await showAtHome();
    for (let i = 0; i < 3; i += 1) { keep().focus(); fireEvent.click(keep()); }
    expect(document.activeElement).toBe(screen.getByRole("button", { name: t.family.evolveKey }));
    fireEvent.click(document.activeElement!);
    const skip = await screen.findByRole("button", { name: "film" });
    skip.focus();
    fireEvent.click(skip);
    expect(document.activeElement).toBe(keep());
  });

  it("is fed in the form it has reached, whichever was looked at", async () => {
    rememberMetPet(FAWN);
    await showAtHome();
    fireEvent.click(tab("forms"));
    fireEvent.click(screen.getByRole("button", { name: `${t.family.stages[3]} · 99 words` }));
    await settle();
    fireEvent.click(tab("feed"));
    fireEvent.click(keep());
    await settle();
    expect(home.worn).toEqual([3, 0]);
    expect(screen.getByRole("status").textContent).toContain("6 more words");
  });

  it("looks back at the reader when another tab is chosen with a capsule on its way", async () => {
    Element.prototype.animate = vi.fn(() => ({ cancel() {} })) as never;
    try {
      rememberMetPet(FAWN);
      await showAtHome();
      fireEvent.click(keep());
      expect(home.look.mock.lastCall![0]).not.toBeNull();
      fireEvent.click(tab("forms"));
      expect(home.look).toHaveBeenLastCalledWith(null);
      expect(home.gulp).not.toHaveBeenCalled();
      fireEvent.click(tab("feed"));
      expect(screen.getByText("0 / 9")).toBeTruthy();
    } finally {
      delete (Element.prototype as { animate?: unknown }).animate;
    }
  });

  it("folds the word into a capsule that flies to its open mouth, one at a time", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    const animate = vi.fn(() => ({ cancel() {} }) as unknown as Animation);
    Element.prototype.animate = animate as never;
    try {
      let mouth = { x: 200, y: 100 };
      const onKeep = vi.fn(), onWait = vi.fn(), onPath = vi.fn(), onLanded = vi.fn();
      const [one] = feastFor("en");
      render(<WordFeeder word={one} index={0} first still={false} keep="Keep" keepLabel="Keep it" target={() => mouth} onKeep={onKeep} onWait={onWait} onPath={onPath} onLanded={onLanded} />);
      const key = screen.getByRole("button", { name: "Keep it" });
      fireEvent.click(key);
      fireEvent.click(key);
      expect(onKeep).toHaveBeenCalledTimes(1);
      expect(key.getAttribute("aria-disabled")).toBe("true");
      expect(animate).toHaveBeenCalledTimes(2);
      await act(async () => { await vi.advanceTimersByTimeAsync(450); });
      expect(onWait).toHaveBeenCalledTimes(1);
      const capsule = document.querySelector<HTMLElement>("[data-tone]")!;
      expect(capsule.style.transform).toBe("");
      await act(async () => { await vi.advanceTimersByTimeAsync(900); });
      expect(capsule.style.opacity).toBe("1");
      expect(onLanded).not.toHaveBeenCalled();
      // It swings: the capsule comes to where its mouth is by then.
      mouth = { x: 260, y: 120 };
      await act(async () => { await vi.advanceTimersByTimeAsync(500); });
      expect(capsule.style.transform).toContain("translate3d(260.0px, 120.0px, 0)");
      expect(onLanded).toHaveBeenCalledTimes(1);
      expect(onPath).toHaveBeenLastCalledWith(null);
      expect(key.getAttribute("aria-disabled")).toBeNull();
    } finally {
      delete (Element.prototype as { animate?: unknown }).animate;
      vi.useRealTimers();
    }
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
