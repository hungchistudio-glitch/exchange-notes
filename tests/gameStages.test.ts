// @vitest-environment jsdom
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createHangyumiStudio, type HangyumiStudio } from "@/lib/hangyumi/studio";
import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { createRelicShowcase } from "@/lib/starweaver/relicShowcase";
import { createStarweaverStudio } from "@/lib/starweaver/studio";
import { createWordvaultStudio } from "@/lib/wordvault/studio";
import { madeReady, pieceAlone, wardrobe, type Stage } from "@/lib/yumi3d/dressing";
import { forgetDrawnForTests } from "@/lib/yumi3d/evolution/warm";
import { createLiveCardStage } from "@/lib/yumi3d/liveCard";
import { createOutfitRig } from "@/lib/yumi3d/outfit";
import { HAIRS } from "@/lib/yumi3d/realism/light";
import { createYumiScene } from "@/lib/yumi3d/scene";

/* The three games' stages (lib/hangyumi, lib/wordvault, lib/starweaver), on a
   graphics card that draws nothing and says what it was asked (2026-12-28).
   The first time a device came to one it was held for seconds: a frame was
   drawn while its programs were still being made, and her clothes were made in
   the very frame she changed into them. */

const card = vi.hoisted(() => ({
  /** What is being compiled, until it is said to be done. */
  compiling: [] as Array<() => void>,
  /** Whether a compile is done as soon as it is asked for. */
  quick: true,
  /** Every picture drawn: onto the canvas, or out of sight, and there whether her floor's mirror or a small copy of either; what of hers was in it, whether all of it was compiled, and how many things stood there. */
  drawn: [] as Array<{ canvas: boolean; into: "canvas" | "mirror" | "screen" | "floor"; on: string[]; warm: boolean; stands: number }>,
  /** Whatever has been compiled so far. */
  known: new Set<unknown>(),
  /** What the canvas was last said to be, in its own px. */
  size: [0, 0],
}));
vi.mock("three", async importOriginal => {
  const three = await importOriginal<typeof import("three")>();
  class WebGLRenderer {
    domElement: HTMLCanvasElement;
    shadowMap = { enabled: false, autoUpdate: true, needsUpdate: false, type: 0 };
    debug = { checkShaderErrors: true };
    localClippingEnabled = false;
    autoClear = true;
    extensions = { has: () => false };
    info = { programs: [] };
    private target: import("three").WebGLRenderTarget | null = null;
    constructor({ canvas }: { canvas: HTMLCanvasElement }) { this.domElement = canvas; }
    setPixelRatio() {}
    setSize(width: number, height: number) { card.size = [width, height]; }
    getPixelRatio() { return 1; }
    getClearColor(color: unknown) { return color; }
    getClearAlpha() { return 0; }
    setClearColor() {}
    clear() {}
    setOpaqueSort() {}
    setTransparentSort() {}
    forceContextLoss() {}
    dispose() {}
    getDrawingBufferSize(size: import("three").Vector2) { return size.set(300, 300); }
    getRenderTarget() { return this.target; }
    setRenderTarget(target: import("three").WebGLRenderTarget | null) { this.target = target; }
    getContext() {
      return { SIGNALED: 1, fenceSync: () => ({}), deleteSync() {}, flush() {}, isContextLost: () => false, getSyncParameter: () => 1 };
    }
    compileAsync(root: import("three").Object3D) {
      const found: unknown[] = [];
      root.traverse(child => { const { material } = child as import("three").Mesh; if (material) found.push(...[material].flat()); });
      return new Promise<void>(resolve => {
        const done = () => { for (const one of found) card.known.add(one); resolve(); };
        if (card.quick) done(); else card.compiling.push(done);
      });
    }
    render(scene: import("three").Scene, eye: import("three").Camera) {
      const on = new Set<string>();
      let warm = true;
      scene.updateMatrixWorld();
      scene.traverseVisible(child => {
        if (!child.layers.test(eye.layers)) return;
        const { material } = child as import("three").Mesh;
        if (material && [material].flat().some(one => one.visible && !card.known.has(one))) warm = false;
        for (let one: import("three").Object3D | null = child; one; one = one.parent) if (one.userData.shopSlot) on.add(one.userData.shopSlot);
      });
      const { target } = this, floor = target?.texture.type === three.HalfFloatType;
      card.drawn.push({
        canvas: !target, into: !target ? "canvas" : target.width > 8 ? "mirror" : floor ? "floor" : "screen",
        on: [...on].sort(), warm, stands: scene.children.filter(one => one instanceof three.Group).length,
      });
    }
  }
  return { ...three, WebGLRenderer };
});

const outfit = (...ids: string[]) => Object.fromEntries(ids.map(id => [shopItem(id)!.slot, id])) as YumiOutfit;
/** Two with looks of their own, and two with none but those a stage has drawn already. */
const CLOTHES = outfit("espresso-fedora", "moka-charm");
const PLAIN = outfit("baseball-cap", "croissant");
/** On the canvas, not out of sight. */
const seen = () => card.drawn.filter(one => one.canvas);
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const finishCompiles = async () => { for (const done of card.compiling.splice(0)) done(); await pass(0); };

/**
 * The clock goes on until it is there. A soul's code is really fetched,
 * whatever the clock says: a busy machine is a second about it, and two
 * thousand turns of this were over in a fifth of one (2026-12-28). So it is
 * given up by a clock that nobody has stopped.
 */
const until = async (there: () => boolean) => {
  for (const from = process.uptime(); !there();) {
    if (process.uptime() - from > 15) throw new Error("it never came");
    await pass(20);
    await new Promise(resolve => setImmediate(resolve));
  }
};
const settled = async <T>(going: Promise<T>): Promise<T> => {
  let done = false;
  void going.finally(() => { done = true; });
  await until(() => done);
  return going;
};

function canvas() {
  const one = document.createElement("canvas");
  Object.defineProperties(one, { clientWidth: { value: 300 }, clientHeight: { value: 300 } });
  return one;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance", "Date"] });
  const nothing: unknown = new Proxy(() => nothing, { get: (_, key) => (key === "data" ? new Uint8ClampedArray(4 * 512 * 512) : key === "width" ? 10 : nothing), set: () => true, apply: () => nothing });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => nothing) as never);
  vi.spyOn(THREE.PMREMGenerator.prototype, "compileEquirectangularShader").mockImplementation(() => {});
  vi.spyOn(THREE.PMREMGenerator.prototype, "dispose").mockImplementation(() => {});
  vi.spyOn(THREE.PMREMGenerator.prototype, "fromEquirectangular").mockImplementation(() => ({ texture: new THREE.Texture() }) as ReturnType<THREE.PMREMGenerator["fromEquirectangular"]>);
  // The page's own turns, which a making takes between two slices (prepareWhenIdle.ts), by the test's clock.
  vi.stubGlobal("MessageChannel", class {
    port1 = { onmessage: null as (() => void) | null, close() {} };
    port2 = { postMessage: () => { setTimeout(() => this.port1.onmessage?.(), 0); } };
  });
  window.localStorage.clear();
  forgetDrawnForTests();
  card.drawn.length = card.compiling.length = 0;
  card.known.clear();
  card.quick = true;
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("a stage a device comes to", () => {
  const stages = {
    hangyumi: () => { const one = createHangyumiStudio(canvas(), { onArrived: () => {} })!; one.set({ misses: 0, status: "playing", outfit: null }); return one; },
    wordvault: () => { const one = createWordvaultStudio(canvas())!; one.show({ progress: 0, misses: 0, status: "playing", answer: "well-being", chest: "normal" }); return one; },
    starweaver: () => { const one = createStarweaverStudio(canvas())!; one.show({ places: 5, lit: [], misses: 0, status: "playing", relic: null }); return one; },
  };

  it.each(Object.keys(stages) as (keyof typeof stages)[])("draws nothing before its programs are made, and then each look once out of sight: %s", async name => {
    card.quick = false;
    const stage = stages[name](), ready = vi.fn();
    void stage.ready().then(ready);
    await pass(3000);
    expect(card.drawn).toEqual([]);
    expect(ready).not.toHaveBeenCalled();
    await finishCompiles();
    await pass(3000);
    expect(ready).toHaveBeenCalled();
    const first = card.drawn.findIndex(one => one.canvas);
    expect(first).toBeGreaterThan(1);
    expect(card.drawn.every(one => one.warm)).toBe(true);
    stage.dispose();

    // The next time this device knows them all.
    card.drawn.length = 0;
    card.quick = true;
    const again = stages[name]();
    void again.ready();
    await pass(3000);
    expect(card.drawn.filter(one => !one.canvas)).toEqual([]);
    expect(seen().length).toBeGreaterThan(0);
    again.dispose();
  }, 60_000);
});

describe("her clothes in Hangyumi", () => {
  /** A word being played, its line down. */
  async function playing(clothes: YumiOutfit | null = CLOTHES) {
    const studio = createHangyumiStudio(canvas(), { onArrived: () => {} })!;
    studio.set({ misses: 0, status: "playing", outfit: clothes });
    void studio.ready();
    await pass(4000);
    return studio;
  }
  const wins = (studio: HangyumiStudio, clothes = CLOTHES) => studio.set({ misses: 0, status: "won", outfit: clothes });
  /** What she has on in the last picture. */
  const wears = () => seen().at(-1)!.on;

  it("are laid out behind her while the word is played, so a win only changes her", async () => {
    const studio = await playing();
    // Drawn once out of sight by now, never on the canvas.
    expect(new Set(card.drawn.filter(one => !one.canvas).flatMap(one => one.on))).toEqual(new Set(["charm", "head"]));
    expect(seen().flatMap(one => one.on)).toEqual([]);

    card.quick = false;
    card.drawn.length = 0;
    wins(studio);
    await pass(4000);
    expect(card.compiling).toHaveLength(0);
    expect(card.drawn.every(one => one.canvas && one.warm)).toBe(true);
    const pictures = seen().map(one => one.on.join()), change = pictures.indexOf("charm,head");
    // As she turns, not before she has left the line, and all of it in one picture.
    expect(change).toBeGreaterThan(4);
    expect(new Set(pictures)).toEqual(new Set(["", "charm,head"]));
    expect(pictures.slice(change).every(one => one === "charm,head")).toBe(true);
    studio.dispose();
  }, 60_000);

  it("are put on as soon as they are there where the word was won first, and nobody waits", async () => {
    const studio = createHangyumiStudio(canvas(), { onArrived: () => {} })!;
    studio.set({ misses: 0, status: "playing", outfit: CLOTHES });
    void studio.ready();
    await pass(1000);
    card.quick = false;
    wins(studio);
    await pass(3000);
    // She has landed as she is; her clothes are still being compiled.
    expect(card.compiling).toHaveLength(1);
    expect(wears()).toEqual([]);
    await finishCompiles();
    await pass(1000);
    expect(wears()).toEqual(["charm", "head"]);
    expect(card.drawn.every(one => one.warm)).toBe(true);
    studio.dispose();
  }, 60_000);

  it("wait for a quiet moment to be begun, and go when the word is lost", async () => {
    const studio = createHangyumiStudio(canvas(), { onArrived: () => {} })!;
    studio.set({ misses: 0, status: "playing", outfit: CLOTHES });
    void studio.ready();
    // The line is coming down, and the page lays out its keys.
    await pass(900);
    expect(card.drawn.flatMap(one => one.on)).toEqual([]);
    studio.set({ misses: 3, status: "lost", outfit: CLOTHES });
    await pass(6000);
    expect(card.drawn.flatMap(one => one.on)).toEqual([]);
    // The next word: she leaves as sand, and they are laid out for that one.
    studio.set({ misses: 0, status: "playing", outfit: CLOTHES });
    await pass(6000);
    expect(new Set(card.drawn.flatMap(one => one.on))).toEqual(new Set(["charm", "head"]));
    expect(wears()).toEqual([]);
    studio.dispose();
  }, 60_000);

  it("are changed for others she is given afterwards, and taken off for the next word", async () => {
    const studio = await playing(), given = { ...CLOTHES, ...outfit("croissant") };
    wins(studio);
    await pass(4000);
    wins(studio, given);
    await pass(2000);
    expect(wears()).toEqual(Object.keys(given).sort());
    // Told the same again: nothing is made.
    card.quick = false;
    wins(studio, { ...given });
    await pass(1000);
    expect(card.compiling).toHaveLength(0);
    card.quick = true;
    studio.set({ misses: 0, status: "playing", outfit: given });
    await pass(4000);
    expect(wears()).toEqual([]);
    studio.dispose();
  }, 60_000);

  it("are on her from the first picture of a word picked up already won", async () => {
    const studio = createHangyumiStudio(canvas(), { settled: true })!, ready = vi.fn();
    wins(studio);
    card.quick = false;
    void studio.ready().then(ready);
    await pass(500);
    await finishCompiles();
    await pass(2000);
    // Its own set is there; she is not dressed yet.
    expect(ready).not.toHaveBeenCalled();
    await finishCompiles();
    await pass(2000);
    expect(ready).toHaveBeenCalled();
    expect(wears()).toEqual(["charm", "head"]);
    studio.dispose();
  }, 60_000);
});

/* The card in the middle of the shop plays by itself (lib/yumi3d/liveCard.ts), on the same kind of card. */
describe("a shop card that plays", () => {
  const hosts = () => [0, 1].map(() => {
    const host = document.createElement("div");
    Object.defineProperty(host, "clientWidth", { value: 160 });
    document.body.append(host);
    return host;
  });

  it("has only its own piece in it, though the one before was still being made as the reader scrolled on", async () => {
    const stage = createLiveCardStage()!, [first, second] = hosts();
    card.quick = false;
    stage.prepare(first, "moka-charm");
    await pass(1500);
    expect(card.compiling).toHaveLength(1);
    // Its turn, while it is still being made; then a scroll, and a finger or a mouse on the next.
    const one = stage.play(first, "moka-charm");
    stage.stop();
    const two = stage.play(second, "espresso-fedora");
    card.quick = true;
    await finishCompiles();
    expect(await settled(one)).toBe(false);
    expect(await settled(two)).toBe(true);
    expect(Math.max(...card.drawn.map(({ stands }) => stands))).toBe(1);
    expect(card.drawn.every(({ warm }) => warm)).toBe(true);
    // The first was made once, and let go of.
    expect(seen().flatMap(({ on }) => on)).not.toContain("charm");
    stage.dispose();
  }, 20_000);

  it("draws each of its looks once out of sight before it is seen, where the device never has", async () => {
    const stage = createLiveCardStage()!, [first, second] = hosts(), done = stage.play(first, "moka-charm");
    expect(await settled(done)).toBe(true);
    const ahead = card.drawn.findIndex(({ canvas: on }) => on);
    expect(ahead).toBeGreaterThan(0);
    expect(card.drawn.slice(ahead).every(({ canvas: on }) => on)).toBe(true);
    card.drawn.length = 0;
    await settled(stage.play(second, "moka-charm"));
    expect(card.drawn.every(({ canvas: on }) => on)).toBe(true);
    stage.dispose();
  }, 60_000);
});

/* What a game or an egg brings, turning by itself over the page (lib/starweaver/relicShowcase.ts). */
describe("a piece shown whole", () => {
  const show = (id: string, hatch?: Parameters<typeof createRelicShowcase>[2]) => createRelicShowcase(canvas(), id, { palette: "gold", ...hatch })!;
  const hatch = { hatch: { onKnock: () => {}, onHatched: () => {} } };

  it.each([["moka-charm", undefined], ["hatch-dragon", hatch]] as const)("has each of its looks drawn once out of sight before it is seen, where the device never has: %s", async (id, how) => {
    const first = show(id, how);
    expect(await settled(first.ready)).toBe(true);
    await pass(200);
    const ahead = card.drawn.findIndex(one => one.canvas);
    expect(ahead).toBeGreaterThan(1);
    expect(card.drawn.every(one => one.warm)).toBe(true);
    expect(card.drawn.slice(ahead).every(one => one.canvas)).toBe(true);
    first.dispose();

    card.drawn.length = 0;
    const again = show(id, how);
    expect(await settled(again.ready)).toBe(true);
    expect(card.drawn.every(one => one.canvas)).toBe(true);
    again.dispose();
  }, 30_000);

  it("leaves off when the page has closed it, and takes nothing apart under a compile", async () => {
    card.quick = false;
    const one = show("hatch-dragon", hatch), gone = vi.spyOn(THREE.Material.prototype, "dispose");
    await until(() => card.compiling.length > 0);
    expect(card.compiling).toHaveLength(1);
    gone.mockClear();
    one.dispose();
    await pass(500);
    expect(gone).not.toHaveBeenCalled();
    await finishCompiles();
    expect(await settled(one.ready)).toBe(false);
    await pass(100);
    expect(gone).toHaveBeenCalled();
    expect(card.drawn).toEqual([]);
  }, 30_000);
});

describe("a wardrobe", () => {
  function yumi() {
    const parts = { model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(), pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial() };
    parts.eyeGroup.add(parts.lookGroup);
    const her = new THREE.Group().add(parts.model, parts.eyeGroup), rig = createOutfitRig(parts);
    const slots = (visible: boolean) => {
      const on = new Set<string>(), note = (child: THREE.Object3D) => { if (child.userData.shopSlot) on.add(child.userData.shopSlot); };
      if (visible) her.traverseVisible(note); else her.traverse(note);
      return [...on].sort();
    };
    return { her, rig, clothes: wardrobe(rig), seen: () => slots(true), there: () => slots(false) };
  }

  it("changes nothing of hers before she is told to change, and then all of it", async () => {
    const { rig, clothes, seen, there } = yumi(), ahead = vi.fn(async () => {});
    rig.apply(outfit("beret"));
    const laid = clothes.lay(PLAIN, ahead);
    await pass(2000);
    await laid;
    expect(ahead).toHaveBeenCalledTimes(1);
    expect(seen()).toEqual(["head"]);
    expect(rig.wears("beret")).toBe(true);
    expect(there()).toEqual(["head", "mouth"]);
    clothes.change();
    expect(seen()).toEqual(["head", "mouth"]);
    expect([rig.wears("beret"), rig.wears("baseball-cap"), rig.wears("croissant")]).toEqual([false, true, true]);
  });

  it("lays out the last she was asked for, and whoever waited for the first goes on as well", async () => {
    const { rig, clothes, there } = yumi(), first = clothes.lay(outfit("beret")), second = clothes.lay(PLAIN);
    await pass(2000);
    await Promise.all([first, second]);
    expect(there()).toEqual(["head", "mouth"]);
    clothes.change();
    expect(rig.wears("beret")).toBe(false);
    expect(rig.wears("baseball-cap")).toBe(true);
  });

  it("changes her at once where not all of it is there yet, and puts all of it away when it is not wanted", async () => {
    const { rig, clothes, seen, there } = yumi();
    void clothes.lay(PLAIN);
    clothes.change();
    expect(seen()).toEqual(["head", "mouth"]);
    await pass(2000);
    expect(seen()).toEqual(["head", "mouth"]);

    void clothes.lay(outfit("beret", "moka-charm"));
    await pass(2000);
    expect(there()).toEqual(["charm", "head", "mouth"]);
    clothes.clear();
    expect(there()).toEqual(["head", "mouth"]);
    // Nothing laid out: she stays as she is.
    clothes.change();
    expect(rig.wears("baseball-cap")).toBe(true);
  });

  it("throws a shadow with all she puts on but the cards of its coat", async () => {
    const { her, clothes } = yumi();
    void clothes.lay(outfit("beret"));
    await pass(5000);
    clothes.change();
    const meshes: THREE.Mesh[] = [];
    her.traverse(child => { if (child instanceof THREE.Mesh && child.parent !== her && child.material) meshes.push(child); });
    const cards = meshes.filter(mesh => mesh.name === HAIRS), solid = meshes.filter(mesh => mesh.name !== HAIRS && mesh.castShadow);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.some(mesh => mesh.castShadow)).toBe(false);
    expect(solid.length).toBeGreaterThan(0);
  });

  it("has a piece alone, of one size and round its middle, or none", async () => {
    const one = async (id: string, wanted = () => true) => { const made = pieceAlone(id, 0.5, wanted); await pass(3000); return made; };
    const cap = (await one("baseball-cap"))!, sphere = new THREE.Box3().setFromObject(cap).getBoundingSphere(new THREE.Sphere());
    expect(sphere.radius).toBeCloseTo(0.5, 1);
    expect(sphere.center.length()).toBeLessThan(0.05);
    expect(await one("no-such-piece")).toBeNull();
    expect(await one("baseball-cap", () => false)).toBeNull();
  });
});

describe("what a stage has ready", () => {
  function stage(): Stage {
    const renderer = new THREE.WebGLRenderer({ canvas: canvas() }), scene = new THREE.Scene();
    return { renderer, scene, camera: new THREE.PerspectiveCamera(), place: "here", compiling: compile => compile };
  }
  const three = () => new THREE.Group().add(...[{}, { transparent: true }, { side: THREE.DoubleSide }].map(look => new THREE.Mesh(new THREE.SphereGeometry(1, 4, 3), new THREE.MeshStandardMaterial(look))));

  it("is compiled, then drawn a look at a time beside the canvas; and the lamp's map is drawn afresh", async () => {
    const here = stage(), piece = three();
    here.scene.add(piece);
    piece.visible = false;
    void madeReady(here, piece, () => false);
    await pass(1000);
    expect(card.drawn.map(({ canvas: on, warm }) => [on, warm])).toEqual([[false, true], [false, true]]);
    expect(piece.visible).toBe(false);
    expect(here.renderer.getRenderTarget()).toBeNull();
    expect(here.renderer.shadowMap.needsUpdate).toBe(true);
    // Known on this stage now, and on no other.
    await madeReady(here, piece, () => false);
    expect(card.drawn).toHaveLength(2);
    void madeReady({ ...here, place: "there" }, piece, () => false);
    await pass(1000);
    expect(card.drawn).toHaveLength(4);
  });

  it("is left as it is once it is wanted", async () => {
    const here = stage(), piece = three();
    here.scene.add(piece);
    await madeReady(here, piece, () => true);
    expect(card.drawn).toEqual([]);
  });
});

/* About springs its Yumi up from half her size. Made while it did, she stayed that small, and cut off (2026-12-30). */
describe("her canvas while what holds it is still growing", () => {
  const springing = () => {
    const at = canvas();
    Object.defineProperties(at, { offsetWidth: { value: 136 }, offsetHeight: { value: 136 } });
    vi.spyOn(at, "getBoundingClientRect").mockReturnValue(new DOMRect(30, 30, 75, 75));
    return at;
  };

  it("is as large as its box in a page, and as it is seen on the homes, which place her by the screen", () => {
    createYumiScene(springing(), { embedded: true })!.dispose();
    expect(card.size).toEqual([136, 136]);
    createYumiScene(springing())!.dispose();
    expect(card.size).toEqual([75, 75]);
  });
});

describe("a little one put on her at home", () => {
  /** Her home with these two put on it, drawn for a while after they are all on. */
  async function home() {
    const at = canvas();
    vi.spyOn(at, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 300, 300));
    const scene = createYumiScene(at, { keepUp: true })!;
    scene.setGround?.({ kind: "reflection", floorY: 200 });
    scene.setScreenAnchor(150, 120, 50);
    let playing = true;
    const frame = (now: number) => { if (playing) { scene.frame(now); requestAnimationFrame(frame); } };
    requestAnimationFrame(frame);
    await settled(scene.ready!());
    card.drawn.length = 0;
    scene.setOutfit?.(outfit("hatch-phoenix", "hatch-parrot"));
    await settled(scene.outfitReady!());
    await pass(1500);
    playing = false;
    scene.dispose();
    return card.drawn.slice();
  }

  it("is on her once the screen's own are made, and in her floor's mirror after the last of them", async () => {
    const drawn = await home(), first = (into: string, slot = "") => drawn.findIndex(one => one.into === into && (!slot || one.on.includes(slot)));
    const last = (into: string, slot: string) => drawn.findLastIndex(one => one.into === into && one.on.includes(slot));
    expect(drawn.every(one => one.warm)).toBe(true);
    // The first is on her before anything is made for the mirror, and so is what the screen needs of the second.
    expect(first("canvas", "head")).toBeGreaterThan(last("screen", "head"));
    expect(first("floor")).toBeGreaterThan(first("canvas", "head"));
    expect(first("floor")).toBeGreaterThan(last("screen", "neck"));
    for (const slot of ["head", "neck"]) {
      expect(last("floor", slot)).toBeGreaterThan(-1);
      expect(first("mirror", slot)).toBeGreaterThan(last("floor", slot));
    }
    expect(drawn.findLast(one => one.into === "mirror")!.on).toEqual(["head", "neck"]);

    // A device that knows them has both at once.
    const again = await home(), on = again.findIndex(one => one.on.includes("head"));
    expect(again.some(one => one.into === "floor")).toBe(false);
    expect(again.slice(on).filter(one => one.into === "mirror" && !one.on.includes("head"))).toEqual([]);
  }, 20_000);
});
