import { act, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { toTraditional } from "@/lib/chinese/toTraditional";
import type { TranslationLanguage } from "@/lib/i18n/types";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { EGG_ID } from "@/lib/shop/companionCollection";
import { forgetShopView } from "@/lib/shop/rememberedView";
import { NO_CARE } from "@/lib/shop/petCare";
import { createPreviewWallet, type ShopWallet, type WardrobeState } from "@/lib/shop/wallet";


/*
 * Whole-screen flows, played in real time: the shop's sheets open and its
 * saves settle on the shop's own timers, and each test renders the whole
 * shop. Alone they take 0.4 to 2.8 s. When the whole suite runs, three
 * hundred files share the machine and they crossed the default 5 s and
 * failed though nothing was wrong (2026-11-16). They get the time a busy
 * machine needs, and so does every wait in them.
 */
vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 5000 });

/* =========================================================
   Trying on is free; buying asks first, charges once and dresses her

   The stand itself is WebGL, which jsdom does not have, so it is replaced
   by a stub that reports the outfit it was handed. Everything else is the
   real shop on the in-memory wallet the review screen uses.
   ========================================================= */

const navigation = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn() }));
const reader = vi.hoisted(() => ({ language: "english" as TranslationLanguage }));

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({
  default: () => reader.language,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
}));

vi.mock("@/components/shop/ShopStage", () => ({
  default: ({ outfit }: { outfit: YumiOutfit }) => (
    <div data-testid="stand" data-outfit={JSON.stringify(outfit)} />
  ),
}));

// Decorative SVGs are covered visually in the browser. Keep this suite
// focused on wardrobe transactions.
vi.mock("@/components/shop/EnergyCookie", () => ({ default: () => <span aria-hidden="true" /> }));
vi.mock("@/components/shop/ShopThumb", () => ({ default: () => <span aria-hidden="true" /> }));

vi.mock("@/lib/shop/thumbnailQueue", () => ({
  cachedThumbnail: () => undefined,
  requestThumbnails: () => {},
  subscribeToThumbnails: () => () => {},
  shippedThumbnail: (id: string) => `/shop-thumbs/${id}.webp`,
  pauseThumbnails: () => {},
  thumbnailsPaused: () => false,
}));

const { default: YumiShop } = await import("@/components/shop/YumiShop");

function stand(): YumiOutfit {
  return JSON.parse(screen.getByTestId("stand").getAttribute("data-outfit")!);
}

// Each test opens the shop as a first visit would: no view kept from the last.
beforeEach(() => forgetShopView());

/*
 * Found by selector, not by label or role. Those queries walk every element
 * and work out its name; over the shop's ~1,900 elements one takes more than
 * half a second in jsdom, and a waitFor that asks every 50 ms leaves the
 * transition the wallet lands in no time to render: it committed only when
 * React expired it at 5 s, after the wait had failed (2026-12-07).
 */
const capsules = (count: number) => document.querySelector(`[aria-label^="${count} energy capsules"]`);
const openSheet = () => document.querySelector('[role="dialog"]');
const wardrobeKey = (count: number) => [...document.querySelectorAll<HTMLButtonElement>("button[aria-pressed]")]
  .find(button => new RegExp(`^My wardrobe\\s*${count}$`).test(button.textContent ?? ""));

/** A department's key in the bar: its name, then how many pieces it holds. */
function tab(name: string) {
  const exactly = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} [\\d,.]+$`);
  return within(screen.getByRole("navigation")).getByRole("button", { name: exactly });
}

/** Opens a department's full grid; the shop window shows only a shelf of each. */
function department(name: string) {
  fireEvent.click(tab(name));
}

function card(name: string) {
  // The catalogue's cards are the toggles; the tag on a worn card comes first.
  return [...document.querySelectorAll<HTMLButtonElement>('button[data-coach-target="shop-item"]')].find(button =>
    button.hasAttribute("data-coach-target") && [...button.querySelectorAll("span")].some(span => span.textContent === name))!;
}

describe("the Yumi shop", () => {
  it("tries on for free, buys after confirming, and puts the piece on", async () => {
    render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
    // The preview wallet answers after a short pause; a busy machine stretches it.
    await waitFor(() => expect(capsules(50)).not.toBeNull(), { timeout: 5000 });

    // Too dear: on the stand at once, and the bar says how far short.
    department("Body finishes");
    fireEvent.click(card("Ember point scan"));
    expect(stand()).toEqual({ material: "lv-scan-ember" });
    expect(screen.getByText("100 capsules short")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Buy" })).toBeDisabled();

    // Affordable: nothing is charged until the sheet is confirmed.
    department("Eyewear");
    fireEvent.click(card("Brass monocle"));
    expect(stand()).toEqual({ material: "lv-scan-ember", eyewear: "monocle" });
    fireEvent.click(screen.getByRole("button", { name: "Buy" }));
    const sheet = await screen.findByRole("dialog", {}, { timeout: 5000 });
    expect(within(sheet).getByText("Buy Brass monocle?")).toBeInTheDocument();
    expect(capsules(50)).not.toBeNull();

    fireEvent.click(within(sheet).getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(screen.getByText("Yumi is wearing Brass monocle")).toBeInTheDocument(), { timeout: 5000 });
    expect(capsules(5)).not.toBeNull();
    expect(card("Brass monocle")).toHaveTextContent("Owned");

    // The skin she never bought stays on the stand only; reset takes it off.
    expect(stand()).toEqual({ material: "lv-scan-ember", eyewear: "monocle" });
    fireEvent.click(screen.getByRole("button", { name: "Reset outfit" }));
    expect(stand()).toEqual({ eyewear: "monocle" });
  }, 15_000);

  it("speaks the display language, in Traditional Chinese only", async () => {
    reader.language = "traditional-chinese";
    const { container } = render(<YumiShop wallet={createPreviewWallet(10)} isCosmic={false} onToggleMode={() => {}} preview />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Yumi 商店" })).toBeInTheDocument(), { timeout: 5000 });
    expect(tab("全部商品")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "已穿上" })).not.toBeInTheDocument();
    department("身體材質");
    expect(card("珊瑚虹膜纖維")).toBeDefined();
    const text = container.textContent ?? "";
    expect(toTraditional(text)).toBe(text);
    reader.language = "english";
  });
});

function wardrobeWallet(outfit: YumiOutfit, owned: string[]) {
  let state: WardrobeState = { earned: 500, paid: 0, game: 0, spent: 0, balance: 500, owned, outfit, egg: null, companions: {}, friends: [], formsSeen: {} };
  const wallet: ShopWallet = {
    load: vi.fn(async () => state),
    buy: vi.fn(async id => { state = { ...state, owned: [...state.owned, id] }; return { status: "bought" as const, state }; }),
    wear: vi.fn(async next => { state = { ...state, outfit: next }; return state; }),
    hatch: vi.fn(async () => ({ item: null, state })),
    meet: vi.fn(async () => []),
    see: vi.fn(async (_id: string, stage: number) => stage),
    name: vi.fn(async () => NO_CARE),
    care: vi.fn(async () => ({ closer: false, care: NO_CARE })),
    postcard: vi.fn(async () => ({ arrived: false, care: NO_CARE })),
  };
  return wallet;
}

describe("keeping purchased outfits", () => {
  it("automatically saves an owned try-on and restores it when the shop is reopened", async () => {
    const wallet = wardrobeWallet({}, ["monocle"]);
    const first = render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview />);
    department("Eyewear");
    await waitFor(() => expect(card("Brass monocle")).not.toBeDisabled());
    fireEvent.click(card("Brass monocle"));
    await waitFor(() => expect(wallet.wear).toHaveBeenCalledWith({ eyewear: "monocle" }));
    await screen.findByText("Yumi has her new look on");
    first.unmount();
    render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview />);
    await waitFor(() => expect(stand()).toEqual({ eyewear: "monocle" }));
  }, 15_000);

  it("preserves saved clothing under an unbought trial when buying a different slot", async () => {
    const wallet = wardrobeWallet({ material: "jade" }, ["jade"]);
    render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview />);
    await waitFor(() => expect(stand()).toEqual({ material: "jade" }), { timeout: 5000 });
    department("Body finishes");
    fireEvent.click(card("Coral iris fibre"));
    department("Eyewear");
    fireEvent.click(card("Brass monocle"));
    fireEvent.click(screen.getByRole("button", { name: "Buy" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(wallet.wear).toHaveBeenCalledWith({ material: "jade", eyewear: "monocle" }));
  }, 15_000);

  it("keeps an originally empty slot empty after a free trial", async () => {
    const wallet = wardrobeWallet({}, []);
    render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview />);
    department("Body finishes");
    await waitFor(() => expect(card("Ember point scan")).not.toBeDisabled());
    fireEvent.click(card("Ember point scan"));
    fireEvent.click(card("Ember point scan"));
    expect(stand()).toEqual({});
    expect(wallet.wear).not.toHaveBeenCalled();
  }, 15_000);

  it("saves explicit removal and waits for a pending save before leaving", async () => {
    const wallet = wardrobeWallet({ eyewear: "monocle" }, ["monocle"]);
    let resolve!: (state: WardrobeState) => void;
    wallet.wear = vi.fn(() => new Promise<WardrobeState>(done => { resolve = done; }));
    render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview />);
    await waitFor(() => expect(stand()).toEqual({ eyewear: "monocle" }));
    navigation.back.mockClear(); navigation.push.mockClear();
    department("Eyewear");
    fireEvent.click(card("Brass monocle"));
    expect(wallet.wear).toHaveBeenCalledWith({});
    expect(card("Brass monocle")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(navigation.back).not.toHaveBeenCalled(); expect(navigation.push).not.toHaveBeenCalled();
    await act(async () => resolve({ ...(await wallet.load()), outfit: {} }));
    expect(navigation.back.mock.calls.length + navigation.push.mock.calls.length).toBe(1);
  }, 15_000);

  it("keeps a failed save out of the wardrobe and allows retry", async () => {
    const wallet = wardrobeWallet({}, ["monocle"]);
    const wear = vi.spyOn(wallet, "wear").mockRejectedValueOnce(new Error("offline"));
    render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview />);
    department("Eyewear");
    await waitFor(() => expect(card("Brass monocle")).not.toBeDisabled());
    fireEvent.click(card("Brass monocle"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Put on" })).not.toBeDisabled());
    expect((await wallet.load()).outfit).toEqual({});
    fireEvent.click(screen.getByRole("button", { name: "Put on" }));
    await waitFor(() => expect(wear).toHaveBeenCalledTimes(2));
    await waitFor(async () => expect((await wallet.load()).outfit).toEqual({ eyewear: "monocle" }));
  }, 15_000);
});

it("keeps the shop open when an in-flight save fails during exit", async () => {
  const wallet = wardrobeWallet({}, ["monocle"]);
  let reject!: (error: Error) => void;
  wallet.wear = vi.fn(() => new Promise<WardrobeState>((_, fail) => { reject = fail; }));
  render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview />);
  department("Eyewear");
  await waitFor(() => expect(card("Brass monocle")).not.toBeDisabled());
  navigation.back.mockClear(); navigation.push.mockClear();
  fireEvent.click(card("Brass monocle"));
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  await act(async () => reject(new Error("network failed")));
  expect(navigation.back).not.toHaveBeenCalled(); expect(navigation.push).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Put on" })).not.toBeDisabled();
}, 15_000);

it("filters by collection from chips always in view, without losing the department", () => {
  reader.language = "english";
  render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
  const chips = screen.getByRole("group", { name: "Explore the collections" });
  fireEvent.click(within(chips).getByRole("button", { name: /Deep Space Treasures/ }));
  expect(document.getElementById("shop-collection-story")).toHaveTextContent("dark technology");
  const shown = () => [...document.querySelectorAll<HTMLElement>('[data-coach-target="shop-item"]')];
  expect(shown().every(card => card.dataset.collection === "collection03")).toBe(true);

  // A department's full grid: Collection 03's and Collection 04's deep-space earrings.
  department("Earrings");
  const filtered = shown().length;
  expect(filtered).toBeGreaterThan(12);
  expect(filtered).toBeLessThan(39);
  fireEvent.click(screen.getByRole("button", { name: /Explore all collections/ }));
  expect(tab("Earrings")).toHaveAttribute("aria-pressed", "true");
  expect(shown()).toHaveLength(39);
}, 15_000);

it("opens on the shop window: the new arrivals, then a shelf of each department", () => {
  reader.language = "english";
  render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
  const windowShelf = screen.getByRole("region", { name: /New arrivals/ });
  const newCards = within(windowShelf).getAllByRole("button", { pressed: false }).filter(button => button.hasAttribute("data-coach-target"));
  expect(newCards).toHaveLength(14);
  // The companions, each with a soul; a shelf of each department follows.
  expect(newCards.every(card => card.dataset.collection === "companion" && card.dataset.alive === "soul")).toBe(true);
  expect(screen.getByRole("region", { name: /^Earrings/ })).toBeInTheDocument();

  fireEvent.click(within(windowShelf).getByRole("button", { name: "See all 14" }));
  expect(document.querySelectorAll('[data-coach-target="shop-item"]')).toHaveLength(14);
  fireEvent.click(screen.getByRole("button", { name: /Close/ }));
  expect(screen.getByRole("region", { name: /New arrivals/ })).toBeInTheDocument();

  // "See all" on a shelf opens that department.
  fireEvent.click(within(screen.getByRole("region", { name: /^Eyes/ })).getByRole("button", { name: /See all/ }));
  expect(tab("Eyes")).toHaveAttribute("aria-pressed", "true");
  expect(document.querySelectorAll('[data-coach-target="shop-item"]')).toHaveLength(28);
}, 15_000);

it("opens the personal wardrobe with all owned items, retired skins too, and saves dressing from it", async () => {
  const wallet = wardrobeWallet({}, ["monocle", "jade"]);
  render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview startCollection="collection03" />);
  await waitFor(() => expect(wardrobeKey(2)).toBeDefined(), { timeout: 5000 });
  const wardrobe = wardrobeKey(2)!;
  fireEvent.click(wardrobe);
  expect(document.querySelectorAll('[data-coach-target="shop-item"]')).toHaveLength(2);
  expect(card("Brass monocle")).toBeDefined();
  // No longer sold, but hers: Jade is in her wardrobe and nowhere in the shop.
  expect(card("Jade")).toBeDefined();
  expect(card("Ember point scan")).toBeUndefined();
  fireEvent.click(card("Brass monocle"));
  await waitFor(() => expect(wallet.wear).toHaveBeenCalledWith({ eyewear: "monocle" }));
  fireEvent.click(screen.getByRole("button", { name: "Shop" }));
  expect(screen.getByRole("region", { name: /New arrivals/ })).toBeInTheDocument();
  expect(card("Jade")).toBeUndefined();
  expect(stand()).toEqual({ eyewear: "monocle" });
});

it("filters from the sheet: nothing changes until its key is pressed, and each choice comes off on its own", async () => {
  reader.language = "english";
  render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
  department("Earrings");
  // The bands are cut from the earrings' own prices: the specimens' is not among them.
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  const bands = within(await screen.findByRole("dialog", {}, { timeout: 5000 }));
  expect(bands.getByRole("button", { name: /^≤ 45/ })).toBeEnabled();
  expect(bands.queryByRole("button", { name: /^150\+/ })).toBeNull();
  fireEvent.click(within(screen.getByRole("dialog")).getAllByRole("button", { name: "Close" })[0]);
  await waitFor(() => expect(openSheet()).toBeNull());
  const prices = () => [...document.querySelectorAll('[data-coach-target="shop-item"]')].map(card => card.textContent ?? "");
  const before = prices().length;

  // Chosen but not applied: closing the sheet leaves the catalogue alone.
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  let sheet = await screen.findByRole("dialog", {}, { timeout: 5000 });
  fireEvent.click(within(sheet).getByRole("button", { name: /^54 \d/ }));
  fireEvent.click(within(sheet).getAllByRole("button", { name: "Close" })[0]);
  await waitFor(() => expect(openSheet()).toBeNull());
  expect(prices()).toHaveLength(before);

  // Applied: the key says how many, and the catalogue shows exactly those.
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  sheet = await screen.findByRole("dialog", {}, { timeout: 5000 });
  const middle = within(sheet).getByRole("button", { name: /^54 \d/ });
  expect(middle).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(middle);
  // Colour is folded until opened.
  const colour = within(sheet).getByRole("button", { name: /^Colour/ });
  expect(colour).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(colour);
  expect(colour).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(within(sheet).getByRole("button", { name: /Gold & amber/ }));
  const apply = within(sheet.parentElement!).getByRole("button", { name: /^Show \d+ piece/ });
  const promised = Number(apply.textContent!.match(/\d+/)![0]);
  fireEvent.click(apply);
  await waitFor(() => expect(openSheet()).toBeNull());
  expect(prices()).toHaveLength(promised);
  expect(promised).toBeLessThan(before);
  expect(screen.getByRole("button", { name: "Filters" })).toHaveTextContent("2");

  // Each applied choice is a chip that takes itself off.
  fireEvent.click(screen.getByRole("button", { name: "Remove Gold & amber" }));
  expect(prices().length).toBeGreaterThanOrEqual(promised);
  fireEvent.click(screen.getByRole("button", { name: "Remove 54" }));
  expect(prices()).toHaveLength(before);
}, 20_000);

describe("an egg (Chi, 2026-12-10)", () => {
  const eggShelf = () => document.querySelector<HTMLElement>('[data-egg="true"]')!;

  it("is bought from its own shelf, after asking, and then counts its words", async () => {
    reader.language = "english";
    vi.spyOn(Math, "random").mockReturnValue(0);
    // Two have hatched, so this one takes 27 words; 20 of them are in.
    render(<YumiShop wallet={createPreviewWallet(200, ["hatch-axolotl", "hatch-parrot"], 20)} isCosmic={false} onToggleMode={() => {}} preview />);
    await waitFor(() => expect(capsules(200)).not.toBeNull(), { timeout: 5000 });
    // Seven places, none with a name or a try-on until someone has hatched.
    expect(eggShelf().querySelectorAll('[data-hatchling="sealed"]')).toHaveLength(5);
    expect(eggShelf()).toHaveTextContent("Keep 27 words");
    expect(eggShelf().textContent).not.toContain("dragonling");

    fireEvent.click(within(eggShelf()).getByRole("button", { name: /^Get an egg/ }));
    const sheet = await screen.findByRole("dialog", {}, { timeout: 5000 });
    fireEvent.click(within(sheet).getByRole("button", { name: "Buy" }));
    await waitFor(() => expect(capsules(101)).not.toBeNull(), { timeout: 5000 });
    expect(within(eggShelf()).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "20");
    expect(within(eggShelf()).getByRole("progressbar")).toHaveAttribute("aria-valuemax", "27");
    expect(eggShelf()).toHaveTextContent("7");
    expect(within(eggShelf()).queryByRole("button", { name: "Hatch it" })).toBeNull();
    // Two thirds in: their colour is on the shell and they can be heard, and still no name.
    expect(eggShelf().querySelector("[data-egg-tone]")).toHaveAttribute("data-egg-tone", "#cf2f3c");
    expect(within(eggShelf()).getByRole("button", { name: "Listen" })).toBeInTheDocument();
    expect(eggShelf().textContent).not.toContain("dragonling");
    vi.restoreAllMocks();
  });

  it("hatches into someone new, shown whole, who can be worn at once", async () => {
    reader.language = "english";
    vi.spyOn(Math, "random").mockReturnValue(0);
    const wallet = createPreviewWallet(50, [EGG_ID], 3);
    const wear = vi.spyOn(wallet, "wear");
    render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview />);
    await waitFor(() => expect(eggShelf().querySelector('[data-state="ready"]')).not.toBeNull(), { timeout: 10_000 });
    fireEvent.click(within(eggShelf()).getByRole("button", { name: "Hatch it" }));
    // Until the egg opens, nothing on the page behind it or its own name says who is inside.
    const reveal = await screen.findByRole("dialog", { name: "Hatching…" }, { timeout: 5000 });
    expect(screen.getByRole("button", { name: "Hatch it" })).toBeInTheDocument();
    expect(eggShelf().querySelectorAll('[data-hatchling="sealed"]')).toHaveLength(7);
    expect(eggShelf().textContent).not.toContain("dragonling");
    /* The reveal names it once its 3D egg is in, or after twelve seconds whatever happens
       (RelicReveal's `late`). Here three.js and every builder load on the first hatch, and with
       nineteen pets' forms that alone took eleven seconds (2026-12-13), so wait as long as it would. */
    await screen.findByRole("dialog", { name: "Smoke-ring dragonling" }, { timeout: 15_000 });
    fireEvent.click(await within(reveal).findByRole("button", { name: "Wear it" }, { timeout: 8000 }));
    await waitFor(() => expect(wear).toHaveBeenCalledWith({ charm: "hatch-dragon" }));
    await waitFor(() => expect(stand()).toEqual({ charm: "hatch-dragon" }));
    // The shell is gone, one place is filled, and the next egg can be bought.
    fireEvent.click(within(reveal).getByRole("button", { name: /Close/ }));
    expect(eggShelf().querySelectorAll('[data-hatchling="sealed"]')).toHaveLength(6);
    expect(within(eggShelf()).getByRole("button", { name: /^Get an egg/ })).toBeInTheDocument();
    vi.restoreAllMocks();
  }, 45_000);

  /* The key is there a moment before the page has taken in that it is hers: pressed then, she kept what she had on, and it said she wore it (2026-12-28). */
  it("is worn even when its key is pressed the moment it is there", async () => {
    reader.language = "english";
    vi.spyOn(Math, "random").mockReturnValue(0);
    const wallet = createPreviewWallet(50, [EGG_ID], 3);
    const wear = vi.spyOn(wallet, "wear");
    render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview />);
    await waitFor(() => expect(eggShelf().querySelector('[data-state="ready"]')).not.toBeNull(), { timeout: 10_000 });
    let pressed = 0;
    const press = () => {
      const key = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"]:not([data-waiting]) button')].find(button => button.textContent?.startsWith("Wear it"));
      if (key && !pressed) { pressed += 1; key.click(); }
    };
    const watch = new MutationObserver(press);
    watch.observe(document.body, { subtree: true, childList: true, attributes: true });
    try {
      fireEvent.click(within(eggShelf()).getByRole("button", { name: "Hatch it" }));
      await waitFor(() => expect(pressed).toBe(1), { timeout: 20_000 });
    } finally {
      watch.disconnect();
    }
    await waitFor(() => expect(wear).toHaveBeenCalled());
    expect(wear.mock.calls).toEqual([[{ charm: "hatch-dragon" }]]);
    await waitFor(() => expect(stand()).toEqual({ charm: "hatch-dragon" }));
    vi.restoreAllMocks();
  }, 45_000);
});

it("says no piece matches only when a choice was made", async () => {
  reader.language = "english";
  const wallet = wardrobeWallet({}, []);
  render(<YumiShop wallet={wallet} isCosmic={false} onToggleMode={() => {}} preview />);
  await waitFor(() => expect(wardrobeKey(0)).toBeDefined(), { timeout: 5000 });
  fireEvent.click(wardrobeKey(0)!);
  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  const sheet = await screen.findByRole("dialog", {}, { timeout: 5000 });
  // In the wardrobe, ownership is not a question.
  expect(within(sheet).queryByRole("button", { name: /^Ownership/ })).toBeNull();
  expect(within(sheet.parentElement!).getByRole("button", { name: "Show 0 pieces" })).toBeDisabled();
}, 15_000);
