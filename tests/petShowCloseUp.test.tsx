import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ShowSight, YumiSceneHandle } from "@/lib/yumi3d/scene";

/* A move on the close-up (Chi, 2027-01-01: 照推薦的做): the card folds away
   while it plays, one is over before the next, and there is always a way
   out of it. */

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "it", supportLanguage: "en" }) }));
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => ({ items: [], updateItem: vi.fn() }) }));
vi.mock("@/lib/spokenWords", async original => ({ ...(await original<typeof import("@/lib/spokenWords")>()), playSpoken: vi.fn(), stopSpoken: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
const sounds = vi.hoisted(() => ({ heard: vi.fn(), woken: vi.fn() }));
vi.mock("@/lib/sound/interfaceSounds", async original => ({ ...(await original<typeof import("@/lib/sound/interfaceSounds")>()), petShowSound: sounds.heard, wakeForPetVoice: sounds.woken, interfaceSounds: new Proxy({}, { get: () => () => {} }) }));

const PET = "pal-fox", DAY = 86_400_000;
const place = { x: 180, y: 300 };
const sightOf = (show: ShowSight["show"], more: Partial<ShowSight> = {}): ShowSight => ({
  show, s: 1, on: 1, waiting: false, waited: 0, touchedAt: -1, touching: false,
  middle: place, w: 70, h: 90, now: place, foot: { x: 180, y: 390 }, hand: { x: 240, y: 310 }, far: null,
  head: { x: 180, y: 240, r: 40 }, mouth: { x: 180, y: 260 }, her: { x: 300, y: 300, r: 90, squeeze: 1 }, ...more,
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance", "requestAnimationFrame", "cancelAnimationFrame"] });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  sounds.heard.mockClear();
  sounds.woken.mockClear();
  const { careForPreview } = await import("@/lib/shop/petCare");
  careForPreview({ day: "2027-01-01", pets: { [PET]: { name: null, bond: 400, helped: null, helpedWith: null, stroked: null, spots: [] } } });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

/** Its moves open, over a scene that plays what it is asked to. */
async function moves({ still = false }: { still?: boolean } = {}) {
  const { tellFamily, ripePets, heardNews } = await import("@/lib/shop/family");
  tellFamily({ companions: { [PET]: { since: Date.now() - 34 * DAY, words: 400 } }, friends: [], egg: null });
  ripePets().forEach(one => heardNews(one));
  const scene = { now: null as ShowSight | null };
  const her = {
    still, lookClosely: vi.fn(() => true), lookAt: vi.fn(), turnClose: vi.fn(), stirPiece: vi.fn(), speakPiece: vi.fn(), performPiece: vi.fn(), closeness: vi.fn(() => 0),
    playShow: vi.fn((_id: string, show: ShowSight["show"]) => { if (still) return false; scene.now = sightOf(show); return true; }),
    guideShow: vi.fn((_id: string, what: { lift?: number | null; end?: boolean }) => { if (what.end) scene.now = null; }),
    showSight: vi.fn(() => scene.now),
  };
  const { default: PieceCloseUp } = await import("@/components/family/PieceCloseUp");
  await Promise.all([import("@/components/family/PetMoves"), import("@/components/family/show/PetShow")]);
  const { shopItem } = await import("@/lib/shop/catalog");
  render(<PieceCloseUp piece={PET} outfit={{ [shopItem(PET)!.slot]: PET }} lend={() => ({ handle: her as unknown as YumiSceneHandle, giveBack: vi.fn() })} onGone={vi.fn()} />);
  await wait(50);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Bond 7|What you can do/ })); });
  // In the tap, and before any move: an iPhone starts sound in no other moment.
  expect(sounds.woken).toHaveBeenCalledTimes(1);
  await wait(50);
  return { her, scene };
}
const press = async (name: string) => { await act(async () => { fireEvent.click(screen.getByRole("button", { name, hidden: true })); }); await wait(60); };
const strip = () => document.querySelector<HTMLElement>("[data-pet-show]");
const card = () => document.querySelector<HTMLElement>("[class*=panel]")!;

describe("a move, played out", () => {
  it("folds the card away, says what it is, and brings the card back with the key under the finger", async () => {
    const { her, scene } = await moves();
    const key = screen.getByRole("button", { name: "Spin" });
    key.focus();
    await press("Spin");
    expect(her.playShow).toHaveBeenCalledWith(PET, "spin", expect.objectContaining({ x: expect.any(Number), h: expect.any(Number) }));
    expect(strip()).toHaveAttribute("data-pet-show", "spin");
    expect(strip()).toHaveTextContent("Spin");
    expect(card()).toHaveAttribute("data-away", "true");
    expect(card()).toHaveAttribute("inert");
    expect(screen.getByRole("button", { name: "Skip" })).toHaveFocus();
    expect(sounds.heard).toHaveBeenCalledWith("rush", expect.any(Number));
    scene.now = null;
    await wait(60);
    expect(strip()).toBeNull();
    expect(card()).not.toHaveAttribute("data-away");
    expect(key).toHaveFocus();
  });
  it("is over before another begins", async () => {
    const { her } = await moves();
    await press("Spin");
    await press("Sing");
    expect(her.playShow).toHaveBeenCalledTimes(1);
    expect(strip()).toHaveAttribute("data-pet-show", "spin");
  });
  it("two keys at once begin one", async () => {
    const { her } = await moves();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Spin" })); fireEvent.click(screen.getByRole("button", { name: "Flip over" })); });
    await wait(60);
    expect(her.playShow).toHaveBeenCalledTimes(1);
  });
  for (const way of ["Skip", "Escape"]) it(`${way} ends it there, and nothing more of it is heard`, async () => {
    const { her } = await moves();
    await press("Keep watch");
    if (way === "Skip") await press("Skip"); else { await act(async () => { fireEvent.keyDown(window, { key: "Escape" }); }); }
    expect(her.guideShow).toHaveBeenCalledWith(PET, { end: true });
    const heard = sounds.heard.mock.calls.length;
    await wait(700);
    expect(strip()).toBeNull();
    expect(sounds.heard.mock.calls.length).toBe(heard);
    // The moves are still open: Escape went one step back, not two.
    expect(screen.getByRole("button", { name: "Keep watch" })).toBeInTheDocument();
  });
  it("holds out a hand, and a key takes it where no finger can", async () => {
    const { her, scene } = await moves();
    await press("Shake hands");
    expect(strip()).not.toHaveTextContent("Put your finger on the ring");
    scene.now = sightOf("hand", { s: 1.5, waiting: true, waited: 0.4 });
    await wait(40);
    const hint = screen.getByRole("button", { name: "Put your finger on the ring" });
    await act(async () => { fireEvent.click(hint); });
    expect(her.guideShow).toHaveBeenCalledWith(PET, { lift: 0 });
    await wait(1_200);
    // Shaken, up and down, and let go.
    const lifts = her.guideShow.mock.calls.map(([, what]) => what.lift);
    expect(lifts.some(lift => (lift ?? 0) > 0.5)).toBe(true);
    expect(lifts.some(lift => (lift ?? 0) < -0.3)).toBe(true);
    expect(lifts.at(-1)).toBeNull();
  });
  it("catches the one who only plays asleep", async () => {
    const { her, scene } = await moves();
    await press("Play asleep");
    scene.now = sightOf("doze", { s: 4.7, waiting: true, waited: 0.2 });
    await wait(40);
    const touch = document.querySelector<HTMLElement>("[class*=touch][data-waits]")!;
    // Far from it is not it.
    fireEvent.pointerDown(touch, { pointerId: 1, button: 0, clientX: 20, clientY: 740 });
    expect(her.guideShow).not.toHaveBeenCalled();
    fireEvent.pointerDown(touch, { pointerId: 1, button: 0, clientX: 185, clientY: 300 });
    expect(her.guideShow.mock.calls.map(([, what]) => what)).toEqual([{ lift: 0 }, { lift: null }]);
  });
  it("sings with its own mouth, and shuts it at the end", async () => {
    const { her, scene } = await moves();
    await press("Sing");
    expect(her.speakPiece).toHaveBeenCalledWith(PET, expect.any(Number), expect.anything());
    scene.now = null;
    await wait(40);
    expect(her.speakPiece).toHaveBeenLastCalledWith(PET, 0, null);
  });
  it("says whose stars those were, once they have been seen to the end", async () => {
    const { scene } = await moves();
    await press("Scatter stars");
    scene.now = null;
    await wait(60);
    expect(screen.getByText(/constellation/i, { selector: "[class*=told]" })).toHaveTextContent("1");
  });
  it("is one picture where nothing may move, and is put away by itself", async () => {
    const { her } = await moves({ still: true });
    await press("Scatter stars");
    expect(her.performPiece).toHaveBeenCalledWith(PET, "stars");
    expect(strip()).toHaveAttribute("data-pet-show", "stars");
    expect(document.querySelector("canvas[data-still]")).not.toBeNull();
    await wait(3_000);
    expect(strip()).toBeNull();
    expect(sounds.heard).not.toHaveBeenCalled();
  });
});
