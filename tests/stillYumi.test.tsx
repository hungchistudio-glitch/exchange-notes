import { existsSync } from "node:fs";
import { join } from "node:path";

import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { YumiSceneHandle, YumiSceneOptions } from "@/lib/yumi3d/scene";

/* Home on a phone that draws no 3D (Chi, 2026-12-29: 手機畫不出 3D 時，首頁也
   能查字和複習 · 甲：放 Yumi 的照片): lib/home/stillYumi.ts. The walk opens
   it in a browser without WebGL (tests/walk/flows.ts); here is what it does
   with what the homes tell it. */

const scene = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/lib/yumi3d/scene", () => ({ createYumiScene: scene.create }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/contexts/LexiconSearchContext", () => ({ useLexiconSearchSheet: () => ({ openSearch: vi.fn() }) }));

const decode = vi.fn(async () => {});
const FAWN = "hatch-forest-fawn", LAMB = "hatch-cloud-lamb", FOX = "pal-fox";
const DRESSED = { charm: FAWN, pin: LAMB, neck: FOX };

beforeEach(() => {
  scene.create.mockReset().mockReturnValue(null);
  decode.mockReset().mockResolvedValue(undefined);
  // jsdom loads no pictures.
  Object.defineProperty(HTMLImageElement.prototype, "decode", { configurable: true, value: decode });
});
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
});

/** A phone's canvas, 390 by 664, with whatever is said about it. */
function canvasIn(host: HTMLElement = document.body, at: { left?: number; top?: () => number } = {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "hers";
  host.append(canvas);
  for (const [name, value] of Object.entries({ offsetWidth: 390, offsetHeight: 664, offsetLeft: at.left ?? 0 })) Object.defineProperty(canvas, name, { value });
  Object.defineProperty(canvas, "offsetTop", { get: at.top ?? (() => 0) });
  return canvas;
}
async function stand(options: YumiSceneOptions = {}, look: "standard" | "yumi-cosmic" = "standard") {
  const { createStillYumi } = await import("@/lib/home/stillYumi");
  const canvas = canvasIn();
  const handle = await createStillYumi(canvas, options, look);
  handle.setScreenAnchor(195, 300, 72);
  handle.frame(0);
  const layer = document.querySelector<HTMLElement>("[data-still-yumi]")!;
  return { handle, canvas, layer, pets: () => [...layer.querySelectorAll<HTMLImageElement>("[data-yumi-protected]")] };
}
const place = (layer: HTMLElement) => {
  const [, x, y, scale] = /translate3d\(([-\d.]+)px, ?([-\d.]+)px, ?0(?:px)?\) scale\(([\d.]+)\)/.exec(layer.querySelector("img")!.parentElement!.parentElement!.parentElement!.lastElementChild!.getAttribute("style")!)!;
  return { x: Number(x), y: Number(y), scale: Number(scale) };
};
const named = (image: HTMLImageElement) => image.getAttribute("src")!.replace(/^.*\/|\.webp.*$/g, "");

describe("what stands on Home where there is no 3D", () => {
  const wanted = () => true;
  const ask = async (still = wanted) => (await import("@/lib/yumi3d/prepareWhenIdle")).makeHomeYumi(canvasIn(), {}, "standard", still);

  it("is her scene wherever it can be drawn, and her photo is not asked for", async () => {
    const drawn = { frame: vi.fn() } as unknown as YumiSceneHandle;
    scene.create.mockReturnValue(drawn);
    expect(await ask()).toBe(drawn);
    expect(decode).not.toHaveBeenCalled();
    expect(document.querySelector("[data-still-yumi]")).toBeNull();
  });

  it("is her photo where the browser gives no WebGL, or her scene cannot be made", async () => {
    expect((await ask())?.still).toBe(true);
    scene.create.mockImplementation(() => { throw new Error("context lost"); });
    expect((await ask())?.still).toBe(true);
  });

  it("does not send for her scene in a browser that has not WebGL 2 at all", async () => {
    vi.stubGlobal("WebGL2RenderingContext", undefined);
    Reflect.deleteProperty(window, "WebGL2RenderingContext");
    expect((await ask())?.still).toBe(true);
    expect(scene.create).not.toHaveBeenCalled();
  });

  it("is nothing for a home left meanwhile, and says so when the photo cannot be had", async () => {
    expect(await ask(() => false)).toBeNull();
    decode.mockRejectedValue(new Error("no signal"));
    await expect(ask()).rejects.toThrow("no signal");
  });

  it("has its pictures: her two photos, and every little one in each of its forms", async () => {
    const [{ photoName }, { COMPANION_ITEMS, HATCHLING_ITEMS }, { formPicture, shippedThumbnail }] = await Promise.all([import("@/lib/home/stillYumi"), import("@/lib/shop/companionCollection"), import("@/lib/shop/pictures")]);
    const urls = [shippedThumbnail(photoName("standard")), shippedThumbnail(photoName("yumi-cosmic")), ...[...HATCHLING_ITEMS, ...COMPANION_ITEMS.filter(({ id }) => id.startsWith("pal-"))].flatMap(({ id }) => [0, 1, 2, 3, 4].map(form => formPicture(id, form)))];
    expect(urls.filter(url => !existsSync(join(process.cwd(), "public", url.split("?")[0])))).toEqual([]);
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe("her photo", () => {
  it("is where she is told to be at once, and glides from there to the next place", async () => {
    const { handle, layer } = await stand();
    expect(place(layer)).toEqual({ x: 195, y: 300, scale: 0.8372 });
    expect(handle.eyeScreenPosition()).toEqual({ x: 195, y: 300 });
    handle.setScreenAnchor(195, 120, 48);
    handle.frame(16);
    expect(place(layer).y).toBeGreaterThan(250);
    expect(place(layer).y).toBeLessThan(300);
    expect(handle.resting?.()).toBe(false);
    for (let time = 32; time < 3_000; time += 16) handle.frame(time);
    expect(place(layer)).toEqual({ x: 195, y: 120, scale: 0.5581 });
    expect(handle.resting?.()).toBe(true);
  });

  it("is there in one step for a reader who asked for less motion", async () => {
    const { handle, layer } = await stand({ reducedMotion: true });
    handle.setScreenAnchor(195, 120, 48);
    handle.frame(16);
    expect(place(layer)).toMatchObject({ x: 195, y: 120 });
  });

  /* Laid in the page before it was measured, it pushed Cosmic's canvas down by
     a whole stage and stood there itself, behind the console (2026-12-30). */
  it("is out of the page's flow before the canvas is measured", async () => {
    const { createStillYumi } = await import("@/lib/home/stillYumi");
    const host = document.createElement("div");
    document.body.append(host);
    const canvas = canvasIn(host, { left: -16, top: () => (host.querySelector<HTMLElement>("[data-still-yumi]")?.style.position === "absolute" ? -114 : 146) });
    (await createStillYumi(canvas, {}, "yumi-cosmic")).frame(0);
    const layer = host.querySelector<HTMLElement>("[data-still-yumi]")!;
    expect(layer.style).toMatchObject({ position: "absolute", top: "-114px", left: "-16px", width: "390px", height: "664px", pointerEvents: "none" });
    expect(layer.nextElementSibling).toBe(canvas);
    expect(layer).toHaveAttribute("aria-hidden", "true");
    // As visible as she would be: it wears the canvas's own class.
    expect(layer.className).toBe("hers");
  });

  it("is mirrored in the floor she stands on, and only where there is one", async () => {
    const { handle, layer } = await stand();
    const floor = layer.firstElementChild!.firstElementChild as HTMLElement;
    expect(floor.style.display).toBe("none");
    handle.setGround?.({ kind: "reflection", floorY: 376 } as Parameters<NonNullable<YumiSceneHandle["setGround"]>>[0]);
    handle.frame(16);
    expect(floor.style).toMatchObject({ display: "", top: "376px" });
    // Upside down, and as far under the line as she is over it.
    expect((floor.firstElementChild as HTMLElement).style.transform).toMatch(/translate3d\(195\.00px, ?76\.00px, ?0(px)?\) scale\(0\.8372, ?-0\.8372\)/);
    handle.setGround?.(null);
    expect(floor.style.display).toBe("none");
  });

  it("is the one taken in each home's light", async () => {
    const { handle, layer } = await stand();
    const photos = () => [...layer.querySelectorAll("img")].map(named).filter(name => name.startsWith("yumi"));
    expect(photos()).toEqual(["yumi", "yumi"]);
    handle.setCosmicLevel?.(1);
    expect(photos()).toEqual(["yumi-cosmic", "yumi-cosmic"]);
    handle.setCosmicLevel?.(0);
    expect(photos()).toEqual(["yumi", "yumi"]);
  });

  it("opens the menu at a tap on her, or a pull on her eye, and at nothing else", async () => {
    const onTap = vi.fn(), onPullOpen = vi.fn();
    const { handle } = await stand({ onTap, onPullOpen });
    const finger = (from: [number, number], to: [number, number] = from) => { handle.pointerDown(...from); handle.pointerMove(...to); handle.pointerUp(); };
    finger([195, 300]);
    expect(onTap).toHaveBeenLastCalledWith(null);
    finger([195, 300], [240, 330]);
    expect(onPullOpen).toHaveBeenCalledOnce();
    // Neither a tap nor a pull; and one the system took back.
    finger([195, 300], [205, 310]);
    handle.pointerDown(195, 300);
    handle.pointerCancel?.();
    handle.pointerUp();
    expect(onTap).toHaveBeenCalledOnce();
    expect(onPullOpen).toHaveBeenCalledOnce();
  });

  it("goes with its canvas, and leaves nothing behind", async () => {
    const { handle, canvas, layer } = await stand();
    const slot = document.createElement("div");
    document.body.append(slot);
    slot.append(canvas);
    handle.frame(16);
    expect(layer.parentElement).toBe(slot);
    handle.dispose();
    expect(document.querySelector("[data-still-yumi]")).toBeNull();
  });
});

describe("those beside her photo", () => {
  const family = async (words: number) => (await import("@/lib/shop/family")).familyForPreview({ companions: { [FAWN]: { since: 0, words } }, seen: {} });

  it("stand on either side of her, and all on one while the egg has the other", async () => {
    await family(0);
    const { handle, pets } = await stand();
    handle.setOutfit?.({ ...DRESSED, head: "beret" });
    // Three at most, and nothing of what she wears.
    expect(pets().map(named).sort()).toEqual([`${FAWN}-0`, `${LAMB}-0`, `${FOX}-0`].sort());
    const sides = () => pets().map(pet => Math.sign(parseFloat(pet.style.left) + parseFloat(pet.style.width) / 2));
    expect(sides().sort()).toEqual([-1, -1, 1]);
    handle.setBeside?.({ id: "egg" } as unknown as Parameters<NonNullable<YumiSceneHandle["setBeside"]>>[0]);
    expect(sides()).toEqual([-1, -1, -1]);
    // Each a different way out, none on top of another.
    expect(new Set(pets().map(pet => pet.style.left)).size).toBe(3);
    handle.setBeside?.(null);
    expect(sides().sort()).toEqual([-1, -1, 1]);
    handle.setOutfit?.({});
    expect(pets()).toEqual([]);
  });

  it("are in the form they have, and in the next one once it is theirs", async () => {
    await family(0);
    const { handle, pets } = await stand();
    handle.setOutfit?.({ charm: FAWN });
    expect(pets().map(named)).toEqual([`${FAWN}-0`]);
    await family(9);
    await handle.catchUp?.();
    expect(pets().map(named)).toEqual([`${FAWN}-1`]);
  });

  it("are tapped, and come up close as a picture of that one alone", async () => {
    await family(0);
    const onTap = vi.fn();
    const { handle, layer, pets } = await stand({ onTap });
    handle.setOutfit?.({ charm: FAWN });
    const x = 195 - 1.2 * 72, y = 300 + 0.59 * 72;
    expect(handle.petUnder?.(x, y)).toBe(FAWN);
    expect(handle.petUnder?.(195, 300)).toBeNull();
    handle.pointerDown(x, y);
    handle.pointerUp();
    expect(onTap).toHaveBeenLastCalledWith(FAWN);
    const [home, close] = [...layer.children] as HTMLElement[];
    expect(handle.lookClosely?.({ id: FAWN, x: 195, y: 200, r: 90 })).toBe(true);
    expect(named(close as HTMLImageElement)).toBe(`${FAWN}-0`);
    expect(close.style).toMatchObject({ left: "105px", top: "110px", width: "180px", opacity: "" });
    expect(home.style.opacity).toBe("0");
    expect(handle.closeness?.()).toBe(1);
    handle.lookClosely?.(null);
    expect([close.style.opacity, home.style.opacity]).toEqual(["0", "1"]);
    expect(handle.closeness?.()).toBe(0);
    expect(pets()).toHaveLength(1);
  });
});

describe("the homes with her photo", () => {
  beforeEach(() => {
    const observer = class { observe() {} unobserve() {} disconnect() {} };
    vi.stubGlobal("IntersectionObserver", observer);
    vi.stubGlobal("ResizeObserver", observer);
  });
  afterEach(async () => { cleanup(); (await import("@/lib/yumi3d/sceneCache")).disposeParkedYumiScene(); });

  it("Cosmic's is as live as with her scene", async () => {
    const { default: CosmicHomeYumi } = await import("@/components/cosmic/CosmicHomeYumi");
    const { container } = render(<CosmicHomeYumi paused={false} />);
    await vi.waitFor(() => expect(container.querySelector("[data-cosmic-yumi-live]")).toHaveAttribute("data-cosmic-yumi-live", "true"));
    expect(container.querySelector("[data-yumi-loading]")).toHaveAttribute("data-yumi-loading", "done");
    expect(named(container.querySelector<HTMLImageElement>("[data-still-yumi] img")!)).toBe("yumi-cosmic");
  });

  it("Standard's has its search and its review key to hand", async () => {
    const { default: YumiRingOverlay } = await import("@/components/home/yumi/YumiRingOverlay");
    function Home() {
      const stageRef = useRef<HTMLDivElement>(null);
      return (
        <div ref={stageRef}>
          <YumiRingOverlay stageRef={stageRef} notices={{ unread: 1, friendRequests: 0, reviewDue: 12 }} field={() => <input aria-label="Look it up" />}><div data-yumi-figure="" /></YumiRingOverlay>
        </div>
      );
    }
    render(<Home />);
    const field = screen.getByLabelText("Look it up"), review = screen.getByRole("link", { name: /Review today's/, hidden: true });
    expect(field.closest("[inert]")).not.toBeNull();
    await vi.waitFor(() => expect(field.closest("[inert]")).toBeNull());
    expect(review.closest("[inert]")).toBeNull();
    expect(screen.getByRole("link", { name: /Messages/, hidden: true }).closest("[inert]")).toBeNull();
    expect(document.querySelector("[data-still-yumi]")).not.toBeNull();
  });

  it("has the egg's picture beside her at once, and what waits to evolve told as a note", async () => {
    const [{ default: HomeFamily }, { familyForPreview }, { callEvolution }] = await Promise.all([import("@/components/family/HomeFamily"), import("@/lib/shop/family"), import("@/components/family/evolveCall")]);
    familyForPreview({ companions: { [FOX]: { since: Date.now(), words: 40 } }, seen: { [FOX]: { stage: 1, day: 0 } }, egg: { id: "egg-1", words: 33, needed: 33 } as never });
    const handle = { still: true, setBeside: vi.fn(), setRipe: vi.fn(), catchUp: async () => {} } as unknown as YumiSceneHandle;
    render(<HomeFamily outfit={{ neck: FOX }} piece={null} onPiece={vi.fn()} lend={() => null} scene={() => handle} calm />);
    expect(await screen.findByRole("button", { name: /rocking|egg/i })).toBeInTheDocument();
    await vi.waitFor(() => expect(document.querySelector("img[src*='egg-yumi']")).not.toBeNull());
    act(() => { expect(callEvolution(FOX)).toBe(true); });
    expect(await screen.findByText(/Look how .* grew/i)).toBeInTheDocument();
  });

  it("is kept from one home to the other, until there is 3D to be had", async () => {
    const { parkYumiScene, takeParkedYumiScene } = await import("@/lib/yumi3d/sceneCache");
    const { handle, canvas, layer } = await stand();
    const context = vi.spyOn(canvas, "getContext").mockReturnValue(null);
    parkYumiScene({ canvas, handle, relay: { current: {} } });
    const back = takeParkedYumiScene()!;
    expect(back.handle).toBe(handle);
    parkYumiScene(back);
    context.mockReturnValue({ isContextLost: () => false } as unknown as WebGL2RenderingContext);
    expect(takeParkedYumiScene()).toBeNull();
    expect(layer.isConnected).toBe(false);
  });
});
