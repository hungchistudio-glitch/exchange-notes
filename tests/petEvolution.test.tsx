import { act, render, screen } from "@testing-library/react";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   A little one evolves in its element (Chi, 2026-12-13: 草系 木系 火系 石頭系
   水系 神系 · 每次都播，越後面越盛大 · 元素之繭 · 全螢幕攝影棚).

   The studio itself is WebGL and is watched at /yumi-evolution-review; what
   is held here is everything around it: every little one has an element,
   the timeline grows with the form, every form can be read as grains, and
   the home plays it once, falls back to the note where it cannot, and never
   plays it under reduced motion.
   ========================================================= */

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/lib/spokenWords", async original => ({ ...(await original<typeof import("@/lib/spokenWords")>()), playSpoken: vi.fn(), stopSpoken: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
const studio = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock("@/lib/yumi3d/evolution/studio", () => ({ openEvolution: studio.open }));
const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock("@/hooks/useReducedMotion", () => ({ default: () => motion.reduced }));

const DAY = 86_400_000;

afterEach(() => {
  vi.useRealTimers();
  studio.open.mockReset();
  motion.reduced = false;
  window.localStorage.clear();
});

describe("each little one's element", () => {
  it("is one of the six for every companion and hatchling, and nothing else has one", async () => {
    const { ELEMENTS, elementOf, elementalIds } = await import("@/lib/shop/elements");
    const { COMPANION_ITEMS, HATCHLING_ITEMS, isLittleOne } = await import("@/lib/shop/companionCollection");
    const little = [...COMPANION_ITEMS, ...HATCHLING_ITEMS].map(item => item.id).filter(isLittleOne);
    expect(little).toHaveLength(19);
    expect([...elementalIds()].sort()).toEqual([...little].sort());
    for (const id of little) expect(ELEMENTS).toContain(elementOf(id));
    expect(elementOf("word-locket")).toBeNull();
    expect(elementOf("egg-yumi")).toBeNull();
    // Chi's table.
    expect(elementOf("pal-fox")).toBe("fire");
    expect(elementOf("pal-octopus")).toBe("water");
    expect(elementOf("pal-caterpillar")).toBe("grass");
    expect(elementOf("pal-red-panda")).toBe("wood");
    expect(elementOf("pal-hermit-crab")).toBe("stone");
    expect(elementOf("hatch-star-whale")).toBe("divine");
    for (const element of ELEMENTS) expect(little.some(id => elementOf(id) === element)).toBe(true);
  });

  it("is named in all seven languages", async () => {
    const { ELEMENTS } = await import("@/lib/shop/elements");
    for (const code of ["en", "zh-TW", "ja", "ko", "es", "fr", "it"] as const) {
      const { default: dictionary } = await import(`@/lib/i18n/${code}.ts`);
      for (const element of ELEMENTS) expect(dictionary.family.elements[element], `${code} ${element}`).toBeTruthy();
      expect(dictionary.family.evolving).toContain("{name}");
      expect(dictionary.family.evolved).toContain("{form}");
    }
  });
});

describe("the evolution's timeline", () => {
  it("grows longer and grander with each form, and hands each part over to the next", async () => {
    const { changeSeconds, evolutionSeconds, grandeur, momentAt, PHASES, skipTo } = await import("@/lib/yumi3d/evolution/timeline");
    const stages = [1, 2, 3, 4] as const;
    for (let i = 1; i < stages.length; i += 1) {
      expect(changeSeconds(stages[i])).toBeGreaterThan(changeSeconds(stages[i - 1]));
      expect(grandeur(stages[i])).toBeGreaterThan(grandeur(stages[i - 1]));
    }
    expect(changeSeconds(1)).toBeGreaterThan(4);
    expect(changeSeconds(1)).toBeLessThan(5);
    expect(changeSeconds(4)).toBeGreaterThan(8);
    expect(grandeur(4)).toBe(1);
    // Each part starts before the last has quite finished.
    const order = ["light", "break", "gather", "churn", "form", "reveal"] as const;
    for (let i = 1; i < order.length; i += 1) expect(PHASES[order[i]][0]).toBeLessThanOrEqual(PHASES[order[i - 1]][1]);
    for (const stage of stages) {
      const start = momentAt(0, stage);
      expect(start.break + start.gather + start.form + start.reveal).toBe(0);
      const changed = momentAt(skipTo(stage), stage);
      expect(changed.reveal).toBe(1);
      expect(changed.name).toBe(0);
      expect(changed.done).toBe(false);
      expect(momentAt(evolutionSeconds(stage), stage)).toMatchObject({ name: 1, home: 1, done: true });
      let before = momentAt(0, stage);
      for (let s = 0.1; s < evolutionSeconds(stage); s += 0.1) {
        const now = momentAt(s, stage);
        for (const part of [...order, "name", "home"] as const) expect(now[part]).toBeGreaterThanOrEqual(before[part]);
        before = now;
      }
    }
  });
});

describe("a form as grains", () => {
  it("lies on its surface, faces out, keeps its colour, and leaves out fur shells and light", async () => {
    const { sampleGrains, seeded } = await import("@/lib/yumi3d/evolution/sample");
    const root = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: "#ff0000" }));
    const fur = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), new THREE.MeshStandardMaterial({ color: "#00ff00" }));
    fur.name = "fur";
    const glow = new THREE.Sprite(new THREE.SpriteMaterial());
    glow.scale.setScalar(5);
    root.add(box, fur, glow);
    root.position.set(4, 0, 0);
    const grains = sampleGrains(root, 500, seeded(3));
    expect(grains.count).toBe(500);
    for (let i = 0; i < grains.count; i += 1) {
      const [x, y, z] = grains.position.subarray(i * 3, i * 3 + 3);
      const [nx, ny, nz] = grains.normal.subarray(i * 3, i * 3 + 3);
      const [r, g, b] = grains.color.subarray(i * 3, i * 3 + 3);
      // In the root's own frame, on the unit box's faces.
      expect(Math.max(Math.abs(x), Math.abs(y), Math.abs(z))).toBeCloseTo(0.5, 4);
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 4);
      expect(r).toBeGreaterThan(0.9);
      expect(g + b).toBeLessThan(0.05);
    }
    expect(grains.radius).toBeCloseTo(0.5, 1);
    // The same seed breaks it the same way.
    expect(sampleGrains(root, 50, seeded(9)).position).toEqual(sampleGrains(root, 50, seeded(9)).position);
  });

  it("can be read from every form of every little one", async () => {
    const { buildCreature } = await import("@/lib/yumi3d/outfit");
    const { sampleGrains, seeded } = await import("@/lib/yumi3d/evolution/sample");
    const { elementalIds } = await import("@/lib/shop/elements");
    for (const id of elementalIds()) {
      for (const stage of [0, 1, 2, 3, 4]) {
        const creature = buildCreature(id, stage);
        expect(creature, `${id}@${stage}`).not.toBeNull();
        const grains = sampleGrains(creature!, 200, seeded(stage + 1));
        expect(grains.radius, `${id}@${stage}`).toBeGreaterThan(0);
        expect(grains.position.every(Number.isFinite), `${id}@${stage}`).toBe(true);
        expect(grains.color.some(value => value > 0.02), `${id}@${stage} has colour`).toBe(true);
      }
    }
  }, 120_000);

  it("is fewer on a phone and more for a grander form", async () => {
    const { grainCount } = await import("@/lib/yumi3d/evolution/timeline");
    expect(grainCount(4, false)).toBeGreaterThan(grainCount(1, false));
    expect(grainCount(4, true)).toBeLessThan(grainCount(4, false));
    expect(grainCount(4, true)).toBeLessThanOrEqual(14_000);
    expect(grainCount(4, false)).toBeLessThanOrEqual(28_000);
  });
});

describe("in the studio", () => {
  it("stands them up in the shadow of what comes next, too", async () => {
    const { drawFormShadow } = await import("@/lib/yumi3d/formShadow");
    const upOf = (part: THREE.Object3D) => new THREE.Vector3(0, 1, 0).transformDirection(part.matrixWorld).y;
    // Only what it draws matters here: the room is read as it is handed over.
    const seen: number[] = [];
    const renderer = {
      getRenderTarget: () => null, setRenderTarget() {}, getClearColor: (c: THREE.Color) => c, getClearAlpha: () => 0, setClearColor() {}, clear() {}, readRenderTargetPixels() {},
      render(room: THREE.Scene) {
        room.traverse(part => { if (typeof part.userData.stands === "number" || part.userData.hangs === true) seen.push(upOf(part)); });
      },
    } as unknown as THREE.WebGLRenderer;
    drawFormShadow(renderer, "pal-snail", 1, new Set());
    drawFormShadow(renderer, "hatch-axolotl", 1, new Set());
    drawFormShadow(renderer, "pal-caterpillar", 2, new Set());
    expect(seen.map(up => Math.round(up * 1000) / 1000)).toEqual([1, 1, -1]);
  });

  it("hangs the chrysalis straight down, its face upright", async () => {
    const { buildCreature } = await import("@/lib/yumi3d/outfit");
    const root = buildCreature("pal-caterpillar", 2)!;
    root.updateMatrixWorld(true);
    let hung: THREE.Object3D | null = null, face: THREE.Object3D | null = null;
    root.traverse(part => {
      if (part.userData.hangs === true) hung = part;
      if (part.userData.closeLook !== undefined) face = part;
    });
    const up = (part: THREE.Object3D) => new THREE.Vector3(0, 1, 0).transformDirection(part.matrixWorld).y;
    expect(up(hung!)).toBeCloseTo(-1, 5);
    expect(up(face!)).toBeGreaterThan(0.95);
  });

  it("stands the ones built leaning on her side on level ground, and only there", async () => {
    const { buildCreature } = await import("@/lib/yumi3d/outfit");
    const { formFor } = await import("@/lib/yumi3d/forms");
    const up = (root: THREE.Object3D) => {
      root.updateMatrixWorld(true);
      const found: THREE.Vector3[] = [];
      root.traverse(part => { if (typeof part.userData.stands === "number") found.push(new THREE.Vector3(0, 1, 0).transformDirection(part.matrixWorld)); });
      return found;
    };
    for (const id of ["pal-snail", "hatch-axolotl"]) {
      for (const stage of [0, 1]) {
        const [standing, ...more] = up(buildCreature(id, stage)!);
        expect(more, `${id}@${stage}`).toHaveLength(0);
        expect(standing.y, `${id}@${stage} stands`).toBeCloseTo(1, 5);
      }
      // On her it still leans as her side does.
      expect(up(formFor(id, 1)!().front)[0].y, `${id} worn`).toBeLessThan(0.9);
    }
  });

  it("draws every part of a form over the floor and under its cocoon, and its reflection under both", async () => {
    const { buildCreature } = await import("@/lib/yumi3d/outfit");
    const { layerForm, makeFloor } = await import("@/lib/yumi3d/evolution/cocoons");
    const floor = makeFloor(-1, false, "#ffffff").mesh.renderOrder;
    const orders = (root: THREE.Object3D) => {
      const found: number[] = [];
      root.traverse(part => { if (!(part as THREE.Group).isGroup) found.push(part.renderOrder); });
      return found;
    };
    for (const [id, stage] of [["pal-snail", 4], ["pal-goldfish", 0], ["pal-jellyfish", 4], ["hatch-star-whale", 4]] as const) {
      const form = buildCreature(id, stage)!;
      const built = orders(form);
      layerForm(form, true);
      const over = orders(form);
      expect(Math.min(...over), id).toBeGreaterThan(floor);
      // The cocoon's membrane is drawn at 2.
      expect(Math.max(...over), id).toBeLessThan(2);
      const reflection = buildCreature(id, stage)!;
      layerForm(reflection, false);
      const under = orders(reflection);
      expect(Math.max(...under), id).toBeLessThan(0);
      // As they were among themselves: a bowl's water before its glass.
      built.forEach((order, i) => { if (i && order !== built[i - 1]) expect(Math.sign(over[i] - over[i - 1]), id).toBe(Math.sign(order - built[i - 1])); });
    }
  });
});

describe("on the home", () => {
  async function home(words: number, seenStage: 0 | 1 | 2 | 3 | 4) {
    const { familyForPreview } = await import("@/lib/shop/family");
    const since = Date.now() - 34 * DAY;
    // Last seen in an earlier form: it waits there until it is tapped.
    familyForPreview({ companions: { "pal-fox": { since, words } }, seen: { "pal-fox": { stage: seenStage, day: 34 } } });
    const { default: HomeFamily } = await import("@/components/family/HomeFamily");
    const greet = vi.fn(), did: string[] = [];
    const scene = () => ({
      greetPiece: greet, mouthOf: () => null, setRipe: vi.fn(),
      catchUp: async () => { did.push("dressed"); }, setCovered: (on: boolean) => { did.push(on ? "covered" : "shown"); },
    }) as never;
    render(<HomeFamily outfit={{ neck: "pal-fox" }} piece={null} onPiece={vi.fn()} lend={() => null} scene={scene} calm />);
    // Nothing by itself (Chi, 2026-12-15: 點牠才進化).
    await act(async () => { await vi.advanceTimersByTimeAsync(3_000); });
    expect(studio.open).not.toHaveBeenCalled();
    const { callEvolution } = await import("@/components/family/evolveCall");
    act(() => { expect(callEvolution("pal-fox")).toBe(true); });
    return { greet, did };
  }

  it("plays the fox's evolution from the form it was seen in once it is tapped, and tells it as a note where it cannot", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    studio.open.mockResolvedValue(null);
    await home(40, 1);
    await act(async () => { await vi.advanceTimersByTimeAsync(3_000); });
    // The studio is loaded on demand.
    await vi.waitFor(() => expect(studio.open).toHaveBeenCalled(), { timeout: 10_000 });
    expect(studio.open).toHaveBeenCalledTimes(1);
    expect(studio.open.mock.calls[0][0]).toMatchObject({ id: "pal-fox", from: 1, to: 2 });
    await act(async () => { await vi.advanceTimersByTimeAsync(3_000); });
    expect(await screen.findByText(/Look how .* grew/i)).toBeTruthy();
    // Once: the note does not start the studio again.
    expect(studio.open).toHaveBeenCalledTimes(1);
  });

  it("is dressed while the film covers her, and greeted in its new form as it lands", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let cues: ((cue: string) => void) | undefined, did: string[] = [];
    studio.open.mockImplementation(async (options: { onCue: (cue: string) => void }) => {
      cues = options.onCue;
      return { element: "fire", start: () => { did.push("plays"); }, skip: vi.fn(), formPoint: () => null, resize: vi.fn(), dispose: vi.fn() };
    });
    const { greet, did: order } = await home(40, 1);
    did = order;
    await vi.waitFor(() => expect(cues).toBeDefined(), { timeout: 10_000 });
    await act(async () => { await vi.advanceTimersByTimeAsync(900); });
    expect(screen.getByRole("dialog", { name: /evolving/i })).toBeTruthy();
    // Out of sight, then dressed, and only then the film.
    expect(did).toEqual(["covered", "dressed", "shown", "covered", "plays"]);
    const { formOf, ripePets } = await import("@/lib/shop/family");
    expect(formOf("pal-fox")).toBe(2);
    expect(ripePets()).toHaveLength(1);
    await act(async () => { cues?.("done"); });
    expect(did.at(-1)).toBe("shown");
    expect(ripePets()).toHaveLength(0);
    expect(screen.queryByRole("dialog", { name: /evolving/i })).toBeNull();
    expect(greet).toHaveBeenCalledWith("pal-fox");
    expect(screen.queryByText(/Look how .* grew/i)).toBeNull();
  });

  it("never plays under reduced motion: the note says it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    motion.reduced = true;
    await home(40, 1);
    await act(async () => { await vi.advanceTimersByTimeAsync(3_000); });
    expect(studio.open).not.toHaveBeenCalled();
    expect(await screen.findByText(/Look how .* grew/i)).toBeTruthy();
  });
});
