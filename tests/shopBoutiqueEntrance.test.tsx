import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { YumiOutfit } from "@/lib/shop/catalog";
import { createPreviewWallet } from "@/lib/shop/wallet";

/* =========================================================
   The shop's boutique way in (Chi, 2026-12-03): glass doors that slide
   apart, the lights coming on row by row, and a velvet cloth lifted off
   Yumi's stand. jsdom lays nothing out and has no Web Animations, so the
   look of it is checked by eye in a browser; here, its rules.
   ========================================================= */

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }));
vi.mock("@/components/shop/ShopStage", () => ({
  default: ({ outfit, holdScene, arrival }: { outfit: YumiOutfit; holdScene?: boolean; arrival?: string }) => (
    <div data-testid="stand" data-shop-stage="" data-hold={holdScene ? "yes" : "no"} data-arrival={arrival} data-outfit={JSON.stringify(outfit)}>
      <canvas data-live="false" />
    </div>
  ),
}));
vi.mock("@/components/shop/EnergyCookie", () => ({ default: () => <span aria-hidden="true" /> }));
/* Counts the cards drawn: each has one picture. The egg and the friends' key have theirs, which are no cards. */
const cardDrawn = vi.hoisted(() => vi.fn());
vi.mock("@/components/shop/ShopThumb", () => ({
  default: ({ item, className }: { item: { id: string }; className: string }) => {
    if (/thumb|specimenLens/.test(className)) cardDrawn(item.id);
    return <span aria-hidden="true" />;
  },
}));
vi.mock("@/lib/shop/thumbnailQueue", () => ({
  cachedThumbnail: () => undefined,
  requestThumbnails: () => {},
  subscribeToThumbnails: () => () => {},
  shippedThumbnail: (id: string) => `/shop-thumbs/${id}.webp`,
  pauseThumbnails: () => {},
  thumbnailsPaused: () => false,
}));

const { default: YumiShop } = await import("@/components/shop/YumiShop");

const page = () => document.querySelector("[data-holo]");
const overlay = () => document.querySelector("[data-holo-overlay]");
const stand = () => document.querySelector("[data-testid='stand']");

/* A stand-in for Web Animations, so the entrance plays as it would in a browser. */
function withAnimations() {
  const animate = vi.fn(() => ({ cancel: vi.fn(), finished: Promise.resolve() }) as unknown as Animation);
  Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true, writable: true });
  return () => {
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe("the shop's way in", () => {
  it("opens with the doors closed over the shop and Yumi's stand under velvet", () => {
    const undo = withAnimations();
    try {
      render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
      expect(page()).toHaveAttribute("data-holo", "scan");
      expect(overlay()?.querySelectorAll("[data-door]")).toHaveLength(2);
      expect(overlay()?.querySelector("[data-velvet]")).not.toBeNull();
      // She waits only for what she wears, and comes by velvet, not by her beam.
      expect(stand()).toHaveAttribute("data-hold", "yes");
      expect(stand()).toHaveAttribute("data-arrival", "velvet");
    } finally {
      undo();
    }
  });

  it("builds her behind the doors as soon as what she wears is known (Chi, 2026-12-19: 門後先做好 Yumi)", async () => {
    const undo = withAnimations();
    try {
      render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
      await waitFor(() => expect(stand()).toHaveAttribute("data-hold", "no"));
      // The doors are still closed over her.
      expect(page()).toHaveAttribute("data-holo", "scan");
    } finally {
      undo();
    }
  });

  it("plays the whole way in on the day's first visit, a short one after (一天第一次完整，之後短版)", () => {
    const undo = withAnimations();
    const now = vi.spyOn(performance, "now");
    try {
      now.mockReturnValue(1e7);
      const first = render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
      expect(overlay()).toHaveAttribute("data-length", "full");
      first.unmount();
      now.mockReturnValue(1e7 + 5_000);
      render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
      expect(overlay()).toHaveAttribute("data-length", "short");
    } finally {
      undo();
    }
  });

  it("ends at the first tap", () => {
    const undo = withAnimations();
    try {
      render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
      act(() => { fireEvent.pointerDown(document.body); });
      expect(page()).toHaveAttribute("data-holo", "done");
      expect(overlay()).toBeNull();
    } finally {
      undo();
    }
  });

  it("simply opens where nothing could play it", async () => {
    render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
    await waitFor(() => expect(page()).toHaveAttribute("data-holo", "done"));
    expect(overlay()).toBeNull();
  });

  it("never runs under reduced motion", async () => {
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({
      matches: query.includes("reduce"), media: query, onchange: null,
      addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    }) as MediaQueryList);
    render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
    await waitFor(() => expect(page()).toHaveAttribute("data-holo", "done"));
    expect(overlay()).toBeNull();
  });

  it("leaves the way in out when asked (the review screen's ?entrance=0)", () => {
    render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview entrance={false} />);
    expect(page()).toHaveAttribute("data-holo", "done");
    expect(overlay()).toBeNull();
    expect(stand()).toHaveAttribute("data-arrival", "beam");
  });

  /* The finger that begins to scroll is what ends the way in, and the shop
     drew its two hundred cards again under it (Chi, 2027-01-01). */
  it("ends without drawing a single card again, and a card tried on draws only itself", async () => {
    const undo = withAnimations();
    try {
      const { container } = render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
      await waitFor(() => expect(stand()).toHaveAttribute("data-hold", "no"));
      const cards = container.querySelectorAll("[data-shop-catalog] li button").length;
      expect(cards).toBeGreaterThan(150);
      cardDrawn.mockClear();
      act(() => { fireEvent.pointerDown(document.body); });
      expect(page()).toHaveAttribute("data-holo", "done");
      expect(cardDrawn).not.toHaveBeenCalled();

      const card = container.querySelector<HTMLElement>("[data-coach-target='shop-item']:not([disabled])")!;
      act(() => { fireEvent.click(card); });
      expect(card).toHaveAttribute("aria-pressed", "true");
      // It stands on its department's shelf and perhaps among the new ones too.
      expect(cardDrawn.mock.calls.length).toBeGreaterThan(0);
      expect(cardDrawn.mock.calls.length).toBeLessThan(5);
    } finally {
      undo();
    }
  });

  /* A shelf off the screen is laid out only when somebody asks where its
     pieces are: asked of all seventeen, it held the doors (2027-01-01). */
  it("measures the pieces of the shelves on the screen, and of no other", () => {
    const undo = withAnimations();
    vi.spyOn(performance, "now").mockReturnValue(3e7);
    const measured = new Set<Element>();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      measured.add(this);
      const shelf = this.closest("[data-shop-catalog] section");
      const at = shelf ? Array.from(document.querySelectorAll("[data-shop-catalog] section")).indexOf(shelf) : 0;
      return DOMRect.fromRect({ x: 0, y: 300 + at * 300, width: 120, height: 200 });
    });
    try {
      render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
      expect(overlay()).toHaveAttribute("data-length", "full");
      const shelves = Array.from(document.querySelectorAll("[data-shop-catalog] section"));
      const inSight = shelves.filter((_, at) => 300 + at * 300 < window.innerHeight);
      const asked = Array.from(measured).filter(element => element.matches("[data-shop-catalog] section li"));
      expect(shelves.length).toBeGreaterThan(inSight.length);
      expect(asked.length).toBeGreaterThan(0);
      expect(asked.every(piece => inSight.includes(piece.closest("section")!))).toBe(true);
    } finally {
      undo();
    }
  });
});
