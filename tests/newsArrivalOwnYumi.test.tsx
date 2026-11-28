import { act, cleanup, render, waitFor } from "@testing-library/react";
import { useLayoutEffect, useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NewsWind, { landingKeyframes } from "@/components/discover/NewsWind";
import Yumi3DFigure from "@/components/yumi3d/Yumi3DFigure";
import { prepareNewsWind } from "@/lib/discover/newsWindDay";
import type { YumiOutfit } from "@/lib/shop/catalog";
import { getWornOutfit, useWornOutfitKnown, wearForPreview } from "@/lib/shop/wornOutfit";
import { holdIdleWork, whenQuiet } from "@/lib/yumi3d/prepareWhenIdle";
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

describe("smooth enough to be believed (Chi: 卡卡的)", () => {
  const moves = (frames: Keyframe[]) =>
    frames.map((frame) => {
      const [, x, y, r] = String(frame.transform).match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\) rotate\((-?[\d.]+)deg\)/) ?? [];
      return { x: Number(x), y: Number(y), r: Number(r), at: Number(frame.offset) };
    });

  it("lands every piece exactly in its place", () => {
    for (const weight of ["heavy", "medium", "light"] as const) {
      const frames = moves(landingKeyframes(weight, 1, 1));
      expect(frames[0].x).toBeLessThan(-20);
      expect(frames.at(-1)).toMatchObject({ x: 0, y: 0, r: 0, at: 1 });
    }
  });

  it("hops a light piece along its line, slides a heavy one", () => {
    const light = moves(landingKeyframes("light", 1, 1));
    // Coming down, then up again in a second, lower arc before it rests.
    const rise = light.findIndex((frame, i) => i > 1 && frame.y < light[i - 1].y - 0.5);
    expect(rise).toBeGreaterThan(0);
    expect(Math.min(...light.slice(rise).map((frame) => frame.y))).toBeGreaterThan(light[0].y);
    // It slides a little past its place and comes back.
    expect(Math.max(...light.map((frame) => frame.x))).toBeGreaterThan(1);
    const heavy = moves(landingKeyframes("heavy", 1, 1));
    // Never lifted again once it is coming down, and no step past its place.
    expect(heavy.every((frame, i) => i === 0 || frame.y >= heavy[i - 1].y - 0.01)).toBe(true);
    expect(Math.max(...heavy.map((frame) => frame.x))).toBeLessThan(1);
  });

  it("makes no Yumi while the wind holds the frames, and lets go", async () => {
    vi.useFakeTimers();
    try {
      const release = holdIdleWork(5_000);
      let made = false;
      void whenQuiet().then(() => { made = true; });
      await Promise.resolve();
      expect(made).toBe(false);
      release();
      await Promise.resolve();
      expect(made).toBe(true);

      // A hold nobody releases lets go by itself.
      holdIdleWork(1_000);
      let late = false;
      void whenQuiet().then(() => { late = true; });
      vi.advanceTimersByTime(1_000);
      await Promise.resolve();
      expect(late).toBe(true);
    } finally {
      vi.useRealTimers();
    }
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
