import { act, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StageComparison } from "@/components/shop/ShopStage";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { forgetShopView } from "@/lib/shop/rememberedView";
import { createPreviewWallet } from "@/lib/shop/wallet";

/* =========================================================
   The shop around the Living Specimens (Chi, 2026-12-07): the stand takes
   the light of the skin she wears (舞台跟著質感換光), two of her side by
   side (左右對照試穿), a search by name in any language (名稱搜尋) and the
   view kept for the next visit (記住篩選). The stand is WebGL, which jsdom
   has not: a stub reports what it is handed and offers the comparison's
   keys, which the real stand draws along its foot.
   ========================================================= */

vi.setConfig({ testTimeout: 20_000 });
// Every wait gets the time a whole-shop render needs on a busy machine.
configure({ asyncUtilTimeout: 5000 });

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }));
vi.mock("@/components/shop/ShopStage", () => ({
  default: ({ outfit, light, compare }: { outfit: YumiOutfit; light?: string | null; compare?: StageComparison | null }) => (
    <div data-testid="stand" data-outfit={JSON.stringify(outfit)} data-light={light ?? "off"}>
      {compare && (
        <div data-testid="comparison" data-left={JSON.stringify(compare.left)} data-right={JSON.stringify(compare.right)}>
          <button type="button" onClick={() => compare.onChoose("left")}>{compare.leftLabel}: {compare.labels.choose}</button>
          <button type="button" onClick={() => compare.onChoose("right")}>{compare.rightLabel}: {compare.labels.choose}</button>
          <button type="button" onClick={compare.onEnd}>{compare.labels.end}</button>
        </div>
      )}
    </div>
  ),
}));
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

beforeEach(() => forgetShopView());

const open = () => render(<YumiShop wallet={createPreviewWallet(50)} isCosmic={false} onToggleMode={() => {}} preview />);
/** The cards take taps once the wallet has answered, after a short pause.
    By selector: a label query walks all ~1,900 elements of the shop, and asked
    every 50 ms it starves the transition the wallet lands in. */
const ready = () => waitFor(() => expect(document.querySelector('[aria-label^="50 energy capsules"]')).not.toBeNull(), { timeout: 5000 });
const stand = () => screen.getByTestId("stand");
const outfit = (): YumiOutfit => JSON.parse(stand().getAttribute("data-outfit")!);
const cards = () => [...document.querySelectorAll<HTMLButtonElement>('button[data-coach-target="shop-item"]')];
const card = (name: string) => cards().find(button => [...button.querySelectorAll("span")].some(span => span.textContent === name))!;
const tab = (name: string) => within(screen.getByRole("navigation")).getByRole("button", { name: new RegExp(`^${name} [\\d,]+$`) });

describe("the Living Specimens' cards and stand", () => {
  it("shows each on its plate, with its catalogue number and instrument", () => {
    open();
    const plate = card("Coral iris fibre");
    expect(plate).toHaveAttribute("data-specimen", "iris");
    expect(plate).toHaveTextContent(/LV·\d\d/);
    expect(plate).toHaveTextContent("MACRO · 5:1");
    expect(plate).toHaveTextContent("Live");
  });

  it("lights the stand as the skin she wears, and turns it off with no skin on", async () => {
    open();
    await ready();
    expect(stand()).toHaveAttribute("data-light", "off");
    fireEvent.click(tab("Body finishes"));
    fireEvent.click(card("Bone-china SEM fur"));
    expect(outfit().material).toBe("lv-sem-bone");
    expect(stand()).toHaveAttribute("data-light", "sem");
    fireEvent.click(card("Bone-china SEM fur"));
    expect(stand()).toHaveAttribute("data-light", "off");
  });
});

describe("side by side", () => {
  it("sets the piece tried on beside how she stands now, then each tap beside the last", async () => {
    open();
    await ready();
    fireEvent.click(tab("Body finishes"));
    fireEvent.click(card("Ember point scan"));
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(await screen.findByText("Tap another piece to set it beside this one")).toBeInTheDocument();
    let comparison = screen.getByTestId("comparison");
    expect(JSON.parse(comparison.dataset.left!)).toEqual({});
    expect(JSON.parse(comparison.dataset.right!)).toEqual({ material: "lv-scan-ember" });

    // A tap while comparing is not a try-on: it stands beside the last one.
    fireEvent.click(card("Coral iris fibre"));
    comparison = screen.getByTestId("comparison");
    expect(JSON.parse(comparison.dataset.left!)).toEqual({ material: "lv-scan-ember" });
    expect(JSON.parse(comparison.dataset.right!)).toEqual({ material: "lv-iris-coral" });
    expect(stand()).toHaveAttribute("data-light", "iris");
    expect(card("Ember point scan")).toHaveAttribute("data-compared", "true");
    expect(card("Coral iris fibre")).toHaveAttribute("data-compared", "true");

    // Keeping a side puts that one on and ends the comparison.
    fireEvent.click(screen.getByRole("button", { name: "Ember point scan: Keep this one" }));
    expect(screen.queryByTestId("comparison")).toBeNull();
    expect(outfit()).toEqual({ material: "lv-scan-ember" });
    expect(stand()).toHaveAttribute("data-light", "scan");
  });

  it("starts from a long press, whose click is not a try-on, and ends leaving her as she was", async () => {
    open();
    await ready();
    fireEvent.click(tab("Body finishes"));
    const piece = card("Gilt point scan");
    fireEvent.pointerDown(piece, { pointerType: "touch", button: 0, clientX: 40, clientY: 40 });
    await act(() => new Promise(done => setTimeout(done, 520)));
    fireEvent.pointerUp(piece, { pointerType: "touch" });
    fireEvent.click(piece);
    expect(outfit()).toEqual({});
    expect(JSON.parse(screen.getByTestId("comparison").dataset.right!)).toEqual({ material: "lv-scan-gilt" });

    // A finger that moves is a scroll, not a press.
    const other = card("Abyss-blue point scan");
    fireEvent.pointerDown(other, { pointerType: "touch", button: 0, clientX: 40, clientY: 40 });
    fireEvent.pointerMove(other, { pointerType: "touch", clientX: 40, clientY: 90 });
    await act(() => new Promise(done => setTimeout(done, 520)));
    expect(JSON.parse(screen.getByTestId("comparison").dataset.right!)).toEqual({ material: "lv-scan-gilt" });

    fireEvent.click(screen.getByRole("button", { name: "End comparison" }));
    expect(screen.queryByTestId("comparison")).toBeNull();
    expect(outfit()).toEqual({});
  });
});

describe("searching by name", () => {
  it("finds pieces by any of their seven names, and says so when none is left", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Search by name" }));
    const field = screen.getByRole("searchbox", { name: "Search by name" });
    await waitFor(() => expect(field).toHaveFocus());

    // Chinese, in an English shop: the four point scans.
    fireEvent.change(field, { target: { value: "點陣掃描" } });
    const found = cards();
    expect(found).toHaveLength(4);
    expect(found.every(button => button.dataset.specimen === "scan")).toBe(true);

    fireEvent.change(field, { target: { value: "nothing like this" } });
    const none = screen.getByText("No pieces match").parentElement!;
    fireEvent.click(within(none).getByRole("button", { name: "Clear search" }));
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.getByRole("region", { name: /New arrivals/ })).toBeInTheDocument();
  });
});

describe("the view kept for the next visit", () => {
  it("opens where the reader left off, without the search", async () => {
    const first = open();
    fireEvent.click(tab("Eyes"));
    fireEvent.click(screen.getByRole("button", { name: "Not owned yet" }));
    fireEvent.click(screen.getByRole("button", { name: "Search by name" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "amber" } });
    first.unmount();

    open();
    await waitFor(() => expect(tab("Eyes")).toHaveAttribute("aria-pressed", "true"));
    expect(screen.getByRole("button", { name: "Not owned yet" })).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText("Back where you left off")).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(cards().length).toBe(28);
  });

  it("says nothing on a first visit", async () => {
    open();
    await act(() => new Promise(done => setTimeout(done, 50)));
    expect(screen.queryByText("Back where you left off")).toBeNull();
    expect(tab("All pieces")).toHaveAttribute("aria-pressed", "true");
  });
});
