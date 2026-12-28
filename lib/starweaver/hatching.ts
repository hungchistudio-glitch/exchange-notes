import * as THREE from "three";

import { EGG_CLUES, EGG_ID } from "@/lib/shop/companionCollection";
import { TUBE_RADIUS } from "@/lib/yumi3d/anatomy";
import { bringPieceToLife, type PieceLife } from "@/lib/yumi3d/livingPieces";
import { buildThumbnailObject, disposeObject, makeThumbnailObject } from "@/lib/yumi3d/outfit";
import { Spring, TAU, bump, clamp01, hash, smooth } from "@/lib/yumi3d/souls/soul";
import { tellSouls } from "@/lib/yumi3d/souls/world";

/* =========================================================
   An egg hatching, inside the reveal (Chi, 2026-12-10: 會孵化的蛋)

   The reader's own egg comes in with its cracks lit, rocks harder and
   harder, and opens: a flash, the lid thrown off spinning, splinters of
   shell falling, and whoever was inside springs up and is alive at once
   (their souls are lib/yumi3d/hatchlings.ts's, the same as on Yumi).

   lib/starweaver/relicShowcase.ts owns the renderer, the light and the
   slow turn; this is what stands in it. Under reduced motion there is no
   egg: only who came out.
   ========================================================= */

/** When it opens, in seconds from the first frame. */
export const HATCHES_AT = 2.5;
const KNOCKS = [0.75, 1.2, 1.55, 1.85, 2.05, 2.2, 2.33];
const SHARDS = 26;

/** What to look at, where the piece is mostly the clasp or the chain it hangs by. */
const FOCUS: Readonly<Record<string, readonly [x: number, y: number, z: number, r: number]>> = {
  "hatch-dragon": [0.05, -0.36, 0.02, 0.38],
  "hatch-phoenix": [-0.02, 0.42, 0, 0.62],
  "hatch-star-whale": [0.04, -0.33, 0.02, 0.38],
  "hatch-forest-fawn": [0, -0.35, 0.09, 0.39],
  "hatch-axolotl": [0.02, 0.45, 0.2, 0.48],
  "hatch-parrot": [-0.02, 0.02, 0.62, 0.86],
};

/** A shop picture shows a brow piece on a length of Yumi; here only who hatched is wanted. */
function withoutYumi(piece: THREE.Object3D) {
  const tubes: THREE.Mesh[] = [];
  piece.traverse(part => {
    const { geometry } = part as THREE.Mesh;
    if (geometry instanceof THREE.CapsuleGeometry && Math.abs(geometry.parameters.radius - TUBE_RADIUS) < 1e-6) tubes.push(part as THREE.Mesh);
  });
  for (const tube of tubes) { tube.removeFromParent(); disposeObject(tube); }
  return piece;
}

export type Hatching = {
  object: THREE.Group;
  /** Whoever hatched, in its nest: compiled on its own, so no one task makes every program. */
  young: THREE.Object3D;
  /** Once everything is compiled: from here only the egg is drawn. */
  begin(): void;
  /**
   * The egg waits, alive and unopened, until `release` (the landing page,
   * where three words open it: lib/landing/petStage.ts). From there it
   * knocks and opens as it does anywhere.
   */
  hold(): void;
  release(): void;
  /** A touch, on whichever of them is there. */
  touch(strength: number): void;
  /** A syllable said by whoever hatched (lib/shop/petSpeech.ts). */
  speak: PieceLife["speak"];
  update(seconds: number, dt: number): void;
  /** 0 .. 1 .. 0 round the moment it opens, for the light behind. */
  flash: number;
  onKnock?: (strength: number) => void;
  onHatched?: () => void;
  dispose(): void;
};

/** A piece centred, and the same size whatever it is. */
function framed(piece: THREE.Object3D, focus?: readonly [number, number, number, number]) {
  const sphere = new THREE.Box3().setFromObject(piece).getBoundingSphere(new THREE.Sphere());
  if (focus) { sphere.center.set(focus[0], focus[1], focus[2]); sphere.radius = focus[3]; }
  piece.position.sub(sphere.center);
  const holder = new THREE.Group();
  holder.add(piece);
  holder.scale.setScalar(1 / Math.max(0.05, sphere.radius));
  return holder;
}

/** Who hatched and the shell, made a slice at a time by whoever shows them (relicShowcase.ts, petStage.ts; `unhurried`, realism/making.ts). */
export const makeHatchling = (itemId: string) => makeThumbnailObject(itemId);
export const makeShell = () => makeThumbnailObject(EGG_ID);

export function createHatching(
  itemId: string,
  reducedMotion: boolean,
  built: { young: THREE.Object3D | null; egg: THREE.Object3D | null } = { young: buildThumbnailObject(itemId), egg: reducedMotion ? null : buildThumbnailObject(EGG_ID) },
): Hatching | null {
  const tone = EGG_CLUES[itemId]?.tone ?? "#dcecf8";
  const { young, egg } = built;
  if (!young) { if (egg) disposeObject(egg); return null; }
  withoutYumi(young);
  // The silk or the cuff it sits on goes round Yumi; with nobody in it here, it would be a loop in the air.
  const band = young.getObjectByName("hatch-band");
  if (band) band.visible = false;
  const object = new THREE.Group();
  const nest = framed(young, FOCUS[itemId]);
  const size = nest.scale.x;
  object.add(nest);
  const youngLife = bringPieceToLife(itemId, [young]);

  /* Splinters of the shell, thrown when it opens. */
  const shardMaterial = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0xdcecf8).lerp(new THREE.Color(tone), 0.78), roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide });
  const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.075, 0), shardMaterial, SHARDS);
  shards.frustumCulled = false;
  const still = new THREE.Object3D();
  const place = (t: number) => {
    for (let i = 0; i < SHARDS; i += 1) {
      const a = hash(i) * TAU, out = 0.9 + hash(i + 31) * 1.5, up = 1.6 + hash(i + 57) * 2.2;
      still.position.set(Math.cos(a) * (0.3 + out * t), 0.15 + up * t - 3.6 * t * t, Math.sin(a) * (0.3 + out * t));
      still.rotation.set(t * (4 + i), t * 6 + i, i);
      still.scale.setScalar(Math.max(0.0001, (0.5 + hash(i + 9) * 0.8) * (1 - smooth(clamp01((t - 0.5) / 0.6)))));
      still.updateMatrix();
      shards.setMatrixAt(i, still.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
  };
  place(0);

  const shell = egg ? framed(egg) : null;
  const shellSize = shell?.scale.x ?? 1;
  const eggLife = egg ? bringPieceToLife(EGG_ID, [egg]) : null;
  if (egg && shell) {
    // The colour the shell had come to by its last word.
    tellSouls({ egg: 1, eggTone: tone });
    object.add(shell, shards);
  }
  const lid = egg?.getObjectByName("egg-lid") ?? null;

  const spring = new Spring(egg ? 0 : 1, 2.1, 0.42);
  let knocks = 0, hatched = !egg, greeted = !egg;
  /* When its opening began, on the clock `update` is given: 0 unless it was held. */
  let held = false, clock = 0, from = 0;
  const hatching: Hatching = {
    object,
    young: nest,
    flash: 0,
    begin() {
      if (!egg) return;
      nest.visible = false;
      shards.visible = false;
    },
    hold() { held = !hatched; },
    release() {
      if (!held) return;
      held = false;
      from = clock - 0.4;
    },
    touch(strength) { (hatched ? youngLife : eggLife)?.nudge(strength); },
    speak(strength, mouth) { if (hatched) youngLife?.speak(strength, mouth); },
    update(seconds, dt) {
      clock = seconds;
      const since = seconds - from;
      object.updateWorldMatrix(true, true);
      if (held && eggLife) {
        eggLife.update(seconds, dt, false, 0.35);
        return;
      }
      if (!hatched && eggLife && shell) {
        const near = clamp01((since - 0.6) / (HATCHES_AT - 0.6));
        if (knocks < KNOCKS.length && since >= KNOCKS[knocks]) {
          const strength = 0.4 + 0.6 * (knocks / KNOCKS.length);
          knocks += 1;
          eggLife.nudge(strength);
          hatching.onKnock?.(strength);
        }
        eggLife.update(seconds, dt, false, 0.35 + near * 0.65);
        const shiver = near * near;
        shell.rotation.z = Math.sin(seconds * 34) * 0.05 * shiver;
        shell.position.x = Math.sin(seconds * 47) * 0.025 * shiver;
        hatching.flash = shiver * 0.25;
        if (since >= HATCHES_AT) {
          hatched = true;
          shell.rotation.z = shell.position.x = 0;
          nest.visible = shards.visible = true;
          tellSouls({ egg: 0, eggTone: null, eggVoice: null });
          hatching.onHatched?.();
        }
        return;
      }
      const t = egg ? since - HATCHES_AT : 10;
      if (shell) {
        // The lid goes up and over; what is left sinks away under whoever stood up in it.
        if (lid) { lid.position.set(0.14 * t, 0.8 * t - 1.5 * t * t, -0.1 * t); lid.rotation.set(-t * 4, 0, -t * 6); }
        shell.scale.setScalar(shellSize * Math.max(0.0001, 1 - smooth(clamp01(t / 0.42))));
        shell.visible = t < 0.42;
        shards.visible = t < 1.15;
        if (shards.visible) place(t);
        hatching.flash = t < 0.7 ? Math.max(bump(clamp01(t / 0.7)), 1 - t / 0.3) : 0;
      }
      nest.scale.setScalar(size * Math.max(0.0001, spring.to(1, dt)));
      if (!greeted && t > 0.7) { greeted = true; youngLife?.nudge(1); }
      youngLife?.update(seconds, dt, reducedMotion, 0.35);
    },
    dispose() {
      if (!hatched) tellSouls({ egg: 0 });
      disposeObject(nest);
      if (shell) disposeObject(shell);
      shards.geometry.dispose();
      shardMaterial.dispose();
      shards.dispose();
    },
  };
  return hatching;
}
