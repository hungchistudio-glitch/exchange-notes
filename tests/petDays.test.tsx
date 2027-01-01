import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { COMPANION_ITEMS, HATCHLING_ITEMS } from "@/lib/shop/companionCollection";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

/* The days with them (Chi, 2026-12-31): 今天的小狀況, 出門帶明信片 and
   好幾天沒來，開心撲上來. Each keeps its own state in a module, so each
   test has its own. */

const services = vi.hoisted(() => ({ postcard: vi.fn(), threw: vi.fn(), called: vi.fn() }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "es", supportLanguage: "en" }) }));
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => ({ items: [] }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/shop/wallet", () => ({ createSupabaseWallet: () => ({ postcard: services.postcard }), ShopClosedError: class extends Error {} }));
vi.mock("@/components/family/usePetting", () => ({ throwHearts: services.threw }));
vi.mock("@/lib/sound/interfaceSounds", () => ({ petCall: services.called, interfaceSounds: new Proxy({}, { get: () => () => {} }) }));

const PETS = [...COMPANION_ITEMS.filter(item => item.id.startsWith("pal-")), ...HATCHLING_ITEMS].map(item => item.id);
const NOON = new Date(2026, 11, 31, 10).getTime(), DAY = 86_400_000;
const DRY = { hour: 10, rain: 0, snow: 0 };

beforeEach(async () => {
  vi.resetModules();
  const [{ primeTranslations }, { default: en }] = await Promise.all([import("@/lib/i18n"), import("@/lib/i18n/en")]);
  primeTranslations("english", en);
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.useFakeTimers({ now: NOON });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("今天的小狀況", () => {
  it("is one a day, for one of those beside her, and the same however often it is asked", async () => {
    const { chooseDayThing } = await import("@/lib/shop/petSituations");
    const first = chooseDayThing(["pal-fox", "hatch-dragon", "pal-bat"], DRY, NOON);
    expect(["pal-fox", "hatch-dragon", "pal-bat"]).toContain(first!.id);
    // Later, in the rain, and whoever is named first: still this morning's.
    expect(chooseDayThing(["pal-bat", "pal-fox", "hatch-dragon"], { hour: 22, rain: 1, snow: 0 }, NOON + 3_600_000)).toBe(first);
    expect(chooseDayThing([], DRY, NOON)).toBeNull();
  });
  it("is over for the day once any of them has been helped", async () => {
    const [{ chooseDayThing }, { careForPreview }] = await Promise.all([import("@/lib/shop/petSituations"), import("@/lib/shop/petCare")]);
    careForPreview({ day: "2026-12-31", pets: { "pal-bat": { name: null, bond: 1, helped: "2026-12-31", helpedWith: null, stroked: null, spots: [] } } });
    expect(chooseDayThing(["pal-fox", "pal-bat"], DRY, NOON)).toBeNull();
    expect(chooseDayThing(["pal-fox", "pal-bat"], DRY, NOON + DAY)).not.toBeNull();
  });
  it("is something that can happen to that one, whatever the hour and the weather", async () => {
    const { fits, likely, SITUATION, SITUATIONS } = await import("@/lib/shop/petSituations");
    for (const id of PETS) for (let hour = 0; hour < 24; hour += 1) for (const [rain, snow] of [[0, 0], [1, 0], [0, 1]]) {
      const kinds = likely(id, { hour, rain, snow });
      expect(kinds.length, `${id} at ${hour}`).toBeGreaterThan(0);
      for (const kind of kinds) expect(fits(kind, id), `${id}: ${kind}`).toBe(true);
    }
    expect(likely("pal-fox", { hour: 10, rain: 1, snow: 0 })).toContain("wet");
    expect(fits("wet", "pal-goldfish")).toBe(false);
    for (const kind of SITUATIONS) expect(existsSync(join(process.cwd(), "public/pet-care", `${SITUATION[kind].tool}.webp`)), kind).toBe(true);
  });
  it("says a word the reader does not have yet, while there is one", async () => {
    const { SITUATION, wordOfHelp } = await import("@/lib/shop/petSituations");
    const [towel, raindrop, puddle] = SITUATION.wet.words;
    expect(wordOfHelp("wet", () => false)).toBe(towel);
    expect(wordOfHelp("wet", word => word === towel)).toBe(raindrop);
    expect([towel, raindrop, puddle]).toContain(wordOfHelp("wet", () => true));
  });
});

describe("出門帶明信片", () => {
  it("has a picture for every card, and none twice before the book is full", async () => {
    const { CARDS, cardOf, nextCard } = await import("@/lib/shop/postcards");
    expect(CARDS).toHaveLength(42);
    for (const id of CARDS) expect(existsSync(join(process.cwd(), "public", cardOf(id)!.picture)), id).toBe(true);
    const had: string[] = [];
    for (let day = 0; day < 42; day += 1) had.push(nextCard(had, "fr", `day-${day}`)!);
    expect(new Set(had).size).toBe(42);
    // Where the language being learned is spoken comes first.
    expect(had.slice(0, 6).every(id => cardOf(id)!.place.speaks === "fr")).toBe(true);
    expect(nextCard(had, "fr", "one more")).toBeNull();
    expect(cardOf("atlantis-morning")).toBeNull();
  });
  it("sends whoever rests at home before those beside her, and nobody on the day they came", async () => {
    const { whoWent } = await import("@/lib/shop/postcards");
    expect(whoWent(["pal-bat"], ["pal-fox"], () => true, "d")).toBe("pal-bat");
    expect(whoWent(["pal-bat"], ["pal-fox"], id => id === "pal-fox", "d")).toBe("pal-fox");
    expect(whoWent([], ["pal-fox"], () => false, "d")).toBeNull();
  });
  it("says today who will be back tomorrow, and it is so", async () => {
    vi.useRealTimers();
    const [{ collectPost, outToday }, { tellCare, NO_CARE }] = await Promise.all([import("@/lib/shop/postcardPost"), import("@/lib/shop/petCare")]);
    tellCare(NO_CARE);
    services.postcard.mockResolvedValue({ arrived: true, care: NO_CARE });
    const house = { beside: ["pal-fox"], resting: ["pal-bat", "pal-snail", "hatch-dragon"], since: () => 0, learning: "ja" as const };
    const out = outToday(house, NOON);
    expect(house.resting).toContain(out);
    await collectPost(house, NOON + DAY);
    // Asked for once a day, however many homes are opened.
    await collectPost(house, NOON + DAY + 60_000);
    expect(services.postcard).toHaveBeenCalledExactlyOnceWith(out, expect.stringMatching(/^(miyajima|fuji)-/), "2027-01-01");
  });
});

describe("the note that one is home with a postcard", () => {
  it("waits for a tip to be read, and steps aside for one", async () => {
    const [{ default: PostcardNote }, { careForPreview }, coach] = await Promise.all([import("@/components/family/PostcardNote"), import("@/lib/shop/petCare"), import("@/lib/home/tutorialCoach")]);
    coach.setCoachStep(coach.COACH_FINISHED);
    coach.setShownTip("home");
    careForPreview({ day: "2026-12-31", pets: {}, cards: [{ card: "fuji-dusk", item: "pal-fox", on: "2026-12-31", read: false }] });
    render(<PostcardNote shown onRead={() => {}} />);
    const note = () => document.querySelector("[data-postcard-note]");
    await act(async () => { await vi.advanceTimersByTimeAsync(3_000); });
    expect(note()).toBeNull();
    act(() => coach.setShownTip(null));
    expect(note()).not.toBeNull();
    act(() => coach.setShownTip("feed"));
    expect(note()).toBeNull();
    act(() => { coach.setShownTip(null); coach.setCoachStep(1); });
    expect(note()).toBeNull();
  });
});

describe("好幾天沒來", () => {
  it("counts the days between two visits, once, by the calendar", async () => {
    const { homeAgain } = await import("@/lib/home/lastHome");
    expect(homeAgain(NOON)).toBe(0);
    expect(homeAgain(NOON + 3_600_000)).toBe(0);
    expect(homeAgain(NOON + 3 * DAY)).toBe(3);
    expect(homeAgain(NOON + 3 * DAY)).toBe(0);
  });

  const head = { x: 100, y: 300, hx: 100, hy: 280, r: 20 };
  function home(drawn: () => boolean) {
    const scene = { performPiece: vi.fn(() => true), setMoods: vi.fn(), mouthOf: () => head, pieceDrawn: drawn };
    return { scene, get: () => scene as unknown as YumiSceneHandle };
  }
  it("they run up once they can be seen, one after another, and not before", async () => {
    const [{ default: HomeCare }, { awayForPreview }] = await Promise.all([import("@/components/family/HomeCare"), import("@/lib/home/lastHome")]);
    let here = false;
    const { scene, get } = home(() => here);
    awayForPreview(3);
    render(<HomeCare beside={["pal-fox", "hatch-dragon"]} resting={[]} scene={get} shown onHelp={() => {}} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(4_000); });
    expect(scene.performPiece).not.toHaveBeenCalled();
    here = true;
    await act(async () => { await vi.advanceTimersByTimeAsync(2_000); });
    expect(scene.performPiece.mock.calls.map(([id, move]: unknown[]) => [id, move])).toEqual([["pal-fox", "leap"], ["hatch-dragon", "leap"]]);
  });
  it("nobody runs up to whoever was here yesterday", async () => {
    const [{ default: HomeCare }, { awayForPreview }] = await Promise.all([import("@/components/family/HomeCare"), import("@/lib/home/lastHome")]);
    const { scene, get } = home(() => true);
    awayForPreview(1);
    render(<HomeCare beside={["pal-fox"]} resting={[]} scene={get} shown onHelp={() => {}} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(6_000); });
    expect(scene.performPiece).not.toHaveBeenCalled();
  });
  it("the day's thing is over its head, called by its name, and leads up to it", async () => {
    const [{ default: HomeCare }, { careForPreview }, { dayThingForPreview }] = await Promise.all([import("@/components/family/HomeCare"), import("@/lib/shop/petCare"), import("@/lib/shop/petSituations")]);
    careForPreview({ day: "2026-12-31", pets: { "pal-fox": { name: "Mochi", bond: 1, helped: null, helpedWith: null, stroked: null, spots: [] } } });
    dayThingForPreview("pal-fox", "wet");
    const { familyForPreview } = await import("@/lib/shop/family");
    familyForPreview({ companions: { "pal-fox": { since: NOON - 30 * DAY, words: 4 } } });
    const onHelp = vi.fn(), { scene, get } = home(() => true);
    render(<HomeCare beside={["pal-fox"]} resting={[]} scene={get} shown onHelp={onHelp} />);
    expect(scene.setMoods).toHaveBeenCalledWith({ "pal-fox": "shiver" });
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    fireEvent.click(screen.getByRole("button", { name: "Mochi · It got caught in the rain", hidden: true }));
    expect(onHelp).toHaveBeenCalledExactlyOnceWith("pal-fox");
    // Helped: nothing is left over its head.
    act(() => careForPreview({ day: "2026-12-31", pets: { "pal-fox": { name: "Mochi", bond: 2, helped: "2026-12-31", helpedWith: null, stroked: null, spots: [] } } }));
    expect(screen.queryByRole("button", { name: /caught in the rain/, hidden: true })).toBeNull();
  });
});
