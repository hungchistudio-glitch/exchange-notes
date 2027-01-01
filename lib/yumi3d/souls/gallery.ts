import type { Mood, PetMove } from "./moves";
import * as THREE from "three";

import { shopItem } from "@/lib/shop/catalog";

import { EYE_REST, buildYumiActor } from "../actor";
import { createOutfitRig } from "../outfit";
import { coating } from "../realism";
import { programByProgram } from "../realism/layers";
import type { Room } from "../realism/light";
import { makeStudioEnvironment } from "../scene";
import { loadSkin, soon } from "../skin/baked";
import { FRIENDSHIPS } from "./friends";
import { loadSouls, loadTogether } from "./registry";
import { soulWorld, tellSouls } from "./world";

/* =========================================================
   Every soul at once, each piece on a Yumi of its own, close up

   For looking at them (app/yumi-souls-review), never for the app. One
   renderer draws each piece into its own square of one canvas, so a whole
   group is alive on screen together; `strip` draws one piece at a row of
   moments instead, asleep and awake and touched, to be read like a film.
   ========================================================= */

type Cell = {
  id: string;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  rig: ReturnType<typeof createOutfitRig>;
  her: THREE.Group;
  target: THREE.Vector3;
};

const VIEW: Partial<Record<string, readonly [number, number, number]>> = {
  head: [0.35, 0.28, 1], neck: [-0.2, 0.05, 1], earrings: [-0.4, 0, 1], brow: [0.25, 0.1, 1],
  pupil: [0.1, 0.05, 1], iris: [0.1, 0.05, 1], eyewear: [0.3, 0.1, 1],
};

/** Two friends (friends.ts), on the whole of her: `id` is the pair's. */
function makePair(id: string, environment: THREE.Texture, zoom: number): Cell | null {
  const pair = id.split("+").map(one => shopItem(one));
  if (pair.length !== 2 || !pair[0] || !pair[1]) return null;
  const actor = buildYumiActor();
  const her = new THREE.Group();
  her.add(actor.model);
  actor.eyeGroup.position.copy(EYE_REST);
  const rig = createOutfitRig({ ...actor, onFriends: () => {} });
  rig.apply({ [pair[0].slot]: pair[0].id, [pair[1].slot]: pair[1].id });
  const scene = new THREE.Scene();
  scene.environment = environment;
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(3.4, 4.2, 5);
  const fill = new THREE.DirectionalLight(0xffffff, 0.45); fill.position.set(-4, -1.4, 2.6);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9); rim.position.set(-2.4, 2, -4.5);
  scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0x6b6a64, 0.5), her);
  her.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 60);
  camera.position.set(-1.2, 0.7, 14.5 / zoom);
  camera.lookAt(0, 0.1, 0);
  return { id, scene, camera, rig, her, target: new THREE.Vector3(0, 0, 0.6) };
}

/** One piece on the whole of her; `pal-fox@3` is that piece in its form at stage 3 (forms/). */
function makeCell(id: string, also: readonly string[], environment: THREE.Texture, zoom: number): Cell | null {
  const [bare, stage] = id.split("@");
  const item = shopItem(bare);
  if (!item) return null;
  // Cells are built one after another, so each is put on at its own stage.
  if (stage !== undefined) tellSouls({ grown: { ...soulWorld().grown, [bare]: Number(stage) || 0 } });
  const actor = buildYumiActor();
  const her = new THREE.Group();
  her.add(actor.model);
  actor.eyeGroup.position.copy(EYE_REST);
  const rig = createOutfitRig(actor);
  const outfit: Record<string, string> = { [item.slot]: bare };
  for (const other of also) { const friend = shopItem(other); if (friend) outfit[friend.slot] ??= other; }
  const added = rig.apply(outfit);
  const scene = new THREE.Scene();
  scene.environment = environment;
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(3.4, 4.2, 5);
  const fill = new THREE.DirectionalLight(0xffffff, 0.45); fill.position.set(-4, -1.4, 2.6);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9); rim.position.set(-2.4, 2, -4.5);
  scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0x6b6a64, 0.5), her);
  her.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const object of added) {
    if (object.userData.shopSlot !== item.slot) continue;
    // What hangs, without the band it hangs from.
    let hung: THREE.Object3D | null = null;
    object.traverse(child => { if (child.userData.lifeHang) hung ??= child; });
    const whole = item.slot === "mouth" || item.slot === "charm" || item.slot === "earrings" ? hung ?? object : object;
    whole.traverse(child => {
      // What its soul brought may be anywhere, and is hidden.
      for (let up: THREE.Object3D | null = child; up; up = up.parent) if (up.name.startsWith("life-")) return;
      if (child instanceof THREE.Mesh) { child.geometry.computeBoundingBox(); box.union(child.geometry.boundingBox!.clone().applyMatrix4(child.matrixWorld)); }
    });
  }
  if (item.slot === "pupil" || item.slot === "iris") box.setFromCenterAndSize(box.getCenter(new THREE.Vector3()), new THREE.Vector3(1.1, 1.1, 0.4));
  if (item.slot === "necklace") box.setFromCenterAndSize(new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y + 0.2, box.max.z), new THREE.Vector3(0.62, 0.62, 0.2));
  const size = box.getSize(new THREE.Vector3());
  const target = box.getCenter(new THREE.Vector3());
  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 60);
  const half = Math.max(size.x, size.y, 0.5) * 0.66 / zoom;
  const [x, y, z] = VIEW[item.slot] ?? [-0.25, 0.12, 1];
  camera.position.copy(target).addScaledVector(new THREE.Vector3(x, y, z).normalize(), half / Math.tan(THREE.MathUtils.degToRad(12)));
  camera.lookAt(target);
  return { id, scene, camera, rig, her, target };
}

/** Gives a cell's clock a push: `poke` is a finger on the piece. */
function step(cell: Cell, dt: number, night: number, look: THREE.Vector3 | null, at: number) {
  cell.her.position.y = Math.sin(at * 1.3) * 0.02;
  cell.her.updateMatrixWorld(true);
  cell.scene.userData.room = { night, time: at } satisfies Room;
  cell.rig.setNight(night);
  cell.rig.setLook(look);
  cell.rig.sync(dt, false, 240);
}

function poke(cell: Cell) {
  const from = cell.camera.position.clone();
  cell.rig.touch(new THREE.Ray(from, cell.target.clone().sub(from).normalize()));
}

/** Goes up to the small animal its soul has brought (realism/, `coating`), if one is out. */
function goUp({ scene, camera, target }: Cell) {
  const skins: THREE.SkinnedMesh[] = [];
  scene.traverseVisible(child => { if (child instanceof THREE.SkinnedMesh && child.name === "skin") skins.push(child); });
  if (!skins.length) return;
  const { center, radius } = skins[0].geometry.boundingSphere!.clone().applyMatrix4(skins[0].matrixWorld);
  const way = camera.position.clone().sub(target).normalize();
  camera.position.copy(center).addScaledVector(way, (radius * 1.12) / Math.sin(THREE.MathUtils.degToRad(12)));
  camera.lookAt(center);
  target.copy(center);
}

export type Gallery = { dispose(): void };

export async function openGallery(canvas: HTMLCanvasElement, options: {
  ids: readonly string[]; also?: readonly string[]; columns: number; cell: number; cosmic?: boolean; zoom?: number;
  /** Moments, in seconds, instead of a live picture: one row to a piece. A finger touches it at `pokeAt`; it greets the reader at `greetAt`. */
  strip?: readonly number[]; pokeAt?: number; greetAt?: number;
  /** Along a strip (moves.ts): a move at `movesAt`, what it has all along, a hand on it from then on. */
  move?: PetMove; movesAt?: number; mood?: Mood; hand?: readonly [u: number, v: number, k: number];
  /** The small animal its soul brought, close to. */
  near?: boolean;
  /** Told each moment of a strip before it is drawn: what the world does meanwhile. */
  onMoment?: (seconds: number) => void;
  onReady?: () => void;
  /** Asked before the canvas is taken: two renderers on one canvas spoil each other's state. */
  cancelled?: () => boolean;
}): Promise<Gallery | null> {
  const { ids, also = [], cell: px, cosmic = false, strip, zoom = 1 } = options;
  // Its little ones' skins too, made ahead, as the app puts them on (skin/baked.ts).
  await Promise.all([
    loadSouls([...ids.flatMap(id => id.split("@")[0].split("+")), ...also]),
    soon([...ids.flatMap(id => id.split("+")), ...also].map(one => one.split("@")).map(([id, stage]) => loadSkin(id, Number(stage ?? soulWorld().grown[id]) || 0))),
  ]);
  const together = ids.some(id => id.includes("+"))
    ? await loadTogether(FRIENDSHIPS.flatMap(pair => (ids.includes(pair.id) && "who" in pair && pair.who ? [pair.who] : [])))
    : null;
  if (options.cancelled?.()) return null;
  const columns = strip ? strip.length : options.columns;
  const rows = strip ? ids.length : Math.ceil(ids.length / columns);
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return null; }
  renderer.setPixelRatio(strip ? 1 : Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(columns * px, rows * px, true);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  programByProgram(renderer);
  renderer.setClearColor(cosmic ? 0x0b1219 : 0xe9eef4, 1);
  renderer.setScissorTest(true);
  const environment = makeStudioEnvironment(renderer, { softboxes: true });
  const cells = ids.map(id => (id.includes("+") ? makePair(id, environment, zoom) : makeCell(id, also, environment, zoom))).filter((cell): cell is Cell => !!cell);
  if (together) for (const cell of cells) for (const friends of cell.rig.takeFriends(together)) { for (const _ of coating(friends.brought)) void _; friends.begin(); }
  const draw = (cell: Cell, column: number, row: number) => {
    const y = (rows - 1 - row) * px;
    renderer.setViewport(column * px, y, px, px);
    renderer.setScissor(column * px, y, px, px);
    if (options.near) goUp(cell);
    renderer.render(cell.scene, cell.camera);
  };
  let stopped = false;
  let frame = 0;
  const night = cosmic ? 1 : 0;
  if (strip) {
    for (const [row, cell] of cells.entries()) {
      let t = 0;
      let touched = false;
      let greeted = false;
      let moved = false;
      if (options.mood) cell.rig.setMoods({ [cell.id]: options.mood });
      for (const [column, at] of strip.entries()) {
        while (t < at) {
          if (options.greetAt !== undefined && !greeted && t >= options.greetAt) { greeted = true; cell.rig.greet(cell.id); }
          if (!moved && t >= (options.movesAt ?? 2)) {
            moved = true;
            if (options.move) cell.rig.perform(cell.id, options.move);
            if (options.hand) cell.rig.stroke(cell.id, options.hand[2], options.hand[0], options.hand[1]);
          }
          if (options.pokeAt !== undefined && !touched && t >= options.pokeAt) { touched = true; poke(cell); }
          else if (touched) cell.rig.touch(null);
          options.onMoment?.(t);
          step(cell, 1 / 30, night, null, t);
          t += 1 / 30;
        }
        draw(cell, column, row);
      }
      await new Promise(resolve => setTimeout(resolve, 0));
      if (stopped) break;
    }
    options.onReady?.();
  } else {
    let last = performance.now();
    const look = new THREE.Vector3();
    let looking = -1;
    const at = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const column = Math.floor((event.clientX - rect.left) / px);
      const row = Math.floor((event.clientY - rect.top) / px);
      const index = row * columns + column;
      const cell = cells[index];
      if (!cell) { looking = -1; return null; }
      const ndc = new THREE.Vector2(((event.clientX - rect.left) / px - column) * 2 - 1, 1 - ((event.clientY - rect.top) / px - row) * 2);
      const caster = new THREE.Raycaster();
      caster.setFromCamera(ndc, cell.camera);
      caster.ray.at(cell.camera.position.distanceTo(cell.target) * 0.72, look);
      looking = index;
      return { cell, ray: caster.ray.clone() };
    };
    canvas.onpointermove = event => { at(event); };
    canvas.onpointerleave = () => { looking = -1; };
    canvas.onpointerdown = event => { const hit = at(event); if (hit) hit.cell.rig.touch(hit.ray); };
    canvas.onpointerup = () => { for (const cell of cells) cell.rig.touch(null); };
    const tick = () => {
      if (stopped) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      cells.forEach((cell, i) => {
        step(cell, dt, night, looking === i ? look : null, now / 1000);
        draw(cell, i % columns, Math.floor(i / columns));
      });
      frame = requestAnimationFrame(tick);
    };
    tick();
    options.onReady?.();
  }
  return {
    dispose() {
      stopped = true;
      cancelAnimationFrame(frame);
      for (const cell of cells) cell.rig.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
