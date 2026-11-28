import { act, cleanup, render, waitFor } from "@testing-library/react";
import { useLayoutEffect, useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NewsWind from "@/components/discover/NewsWind";
import Yumi3DFigure from "@/components/yumi3d/Yumi3DFigure";
import { prepareNewsWind } from "@/lib/discover/newsWindDay";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { getWornOutfit, useWornOutfitKnown, wearForPreview } from "@/lib/shop/wornOutfit";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";

/* =========================================================
   The news page, the second pass (Chi, 2026-11-28): the refresh key is the
   reader's own Yumi, as in the games (自己的yumi，像是遊戲頁裡的yumi一樣),
   never shown bare first; the arrival starts on a second visit too; and
   the shortwave radio stays silent where the interface's sounds are off.
   ========================================================= */

const create = vi.hoisted(() => vi.fn());
vi.mock("@/lib/yumi3d/scene", () => ({ createYumiScene: create }));
const server = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@/lib/shop/wallet", () => ({ createSupabaseWallet: () => ({ load: server.load }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

beforeEach(() => {
  create.mockReset();
  vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

async function settle() {
  await act(async () => {
    await vi.dynamicImportSettled();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await Promise.resolve();
  });
}

describe("the refresh key's Yumi is the reader's own", () => {
  it("knows what she wears once the server answers, and not before", async () => {
    let answer!: (value: { outfit: YumiOutfit }) => void;
    server.load.mockImplementation(() => new Promise((done) => { answer = done; }));
    function Key() {
      return <span>{useWornOutfitKnown() ? "known" : "waiting"}</span>;
    }
    const { container } = render(<Key />);
    expect(container.textContent).toBe("waiting");
    await waitFor(() => expect(server.load).toHaveBeenCalled());
    await act(async () => answer({ outfit: { head: "beret" } }));
    expect(container.textContent).toBe("known");
    expect(getWornOutfit()).toEqual({ head: "beret" });
  });

  it("is never seen bare: the ring stays until she is dressed", async () => {
    let compiled!: () => void;
    const scene = {
      frame: vi.fn(),
      dispose: vi.fn(),
      resize: vi.fn(),
      setScreenAnchor: vi.fn(),
      setOutfit: vi.fn(),
      outfitReady: vi.fn(() => new Promise<void>((done) => { compiled = done; })),
    };
    create.mockReturnValue(scene);
    const loader = (root: HTMLElement) => root.querySelector("[data-yumi-loading]");
    const { container, rerender } = render(<Yumi3DFigure interactive={false} dressedFirst />);
    await settle();
    // Made, but her outfit is not known yet.
    expect(loader(container)).toHaveAttribute("data-yumi-loading", "loading");
    expect(scene.setOutfit).not.toHaveBeenCalled();

    rerender(<Yumi3DFigure interactive={false} dressedFirst outfit={{ head: "beret" }} />);
    await settle();
    expect(scene.setOutfit).toHaveBeenCalledWith({ head: "beret" });
    // Her pieces are still compiling.
    expect(loader(container)).toHaveAttribute("data-yumi-loading", "loading");

    await act(async () => compiled());
    await settle();
    expect(loader(container)).toHaveAttribute("data-yumi-loading", "done");
  });

  it("wears a review screen's wardrobe without keeping it on the device", () => {
    wearForPreview({ head: "beret" });
    expect(getWornOutfit()).toEqual({ head: "beret" });
    expect(window.localStorage.getItem("exchange-notes:yumi-outfit")).toBeNull();
  });
});

describe("the arrival", () => {
  it("starts when the wind mounts in the same commit as its page (a second visit)", () => {
    function Page() {
      const stage = useRef<HTMLDivElement | null>(null);
      useLayoutEffect(() => {
        if (stage.current) prepareNewsWind(stage.current);
      }, []);
      return (
        <div ref={stage} data-news-stage="">
          <NewsWind stageRef={stage} ready={false} glyphs="Today's news" gustKey={0} cosmic={false} />
        </div>
      );
    }
    const { container } = render(<Page />);
    const canvas = document.querySelector<HTMLCanvasElement>("[data-news-wind-canvas]");
    expect(container.querySelector("[data-news-stage]")).toHaveAttribute("data-news-wind", "gust");
    // The wind is blowing over the hidden page, not waiting for the fail-safe.
    expect(canvas?.style.display).toBe("block");
  });
});

describe("the radio", () => {
  it("is silent, and safe to lock and stop, where no sound may play", () => {
    const radio = interfaceSounds.radio(false);
    expect(() => {
      radio.lock();
      radio.stop();
      interfaceSounds.thud(1);
      interfaceSounds.gust(1);
    }).not.toThrow();
  });
});
