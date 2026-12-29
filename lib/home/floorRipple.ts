/* =========================================================
   A ripple in the floor Yumi is reflected in (Chi, 2026-11-22: 地板漣漪)

   The letter capsules live in their own canvas and Yumi's floor in hers,
   so a capsule crossing her floor line says so on the window, and the
   home's scene answers with a ripple there (lib/yumi3d/ground.ts). A touch
   on Yumi ripples the floor from inside her own scene, with no event.
   ========================================================= */

export const YUMI_FLOOR_RIPPLE = "yumi-floor-ripple";

export type FloorRippleDetail = {
  /** Where along the floor, in viewport CSS px. */
  x: number;
  /** 0..1: how hard it crossed. */
  strength: number;
};

/** A ring on Yumi's floor from under this element (a key tapped: Chi, 2026-12-07, 點功能按鍵時). */
export function rippleFloorUnder(element: Element | null, strength = 0.9) {
  if (!element) return;
  const box = element.getBoundingClientRect();
  if (!box.width) return;
  window.dispatchEvent(new CustomEvent<FloorRippleDetail>(YUMI_FLOOR_RIPPLE, { detail: { x: box.left + box.width / 2, strength } }));
}

/* =========================================================
   Where her little ones are (Chi, 2026-12-28: 字母膠囊擋在寵物前面)

   The capsules' canvas is in front of Yumi's, so one floating by was in
   front of a face. The home says here, a few times a second, where they
   stand, and the capsules ease off them (easeOff, lib/home/floatingPhysics.ts).
   ========================================================= */

/** Its middle and half its size, in viewport CSS px. */
export type LittleOneAt = { x: number; y: number; halfWidth: number; halfHeight: number };

let littleOnes: readonly LittleOneAt[] = [];
export const tellLittleOnes = (at: readonly LittleOneAt[]) => { littleOnes = at; };
export const littleOnesNow = () => littleOnes;

/* =========================================================
   Keys that float on the endless floor (Chi, 2026-12-07: 周圍按鍵跟著浮起)

   The keys round Yumi stand on the line she stands on. As a ring passes
   under one it is lifted on the crest, dropped in the trough and tipped
   with the water's slope, from the height the scene reads at that point of
   the floor (floorWaveAt, lib/yumi3d/floorWater.ts). An element marked
   `data-floor-float` rides up and down (the `translate` property, so its
   own transform is untouched); one inside it marked `data-floor-tip` is
   tipped (the `rotate` property, about its own middle: rotating the key
   itself would swing it about wherever its transform starts from).
   ========================================================= */

export const FLOOR_FLOAT = "data-floor-float";
export const FLOOR_TIP = "data-floor-tip";
/** At a full ring's crest, CSS px. */
const LIFT_PX = 7;
/** At the steepest slope, degrees. */
const TIP_DEG = 6;

export type FloorWaveAt = (xPx: number) => { height: number; slope: number } | null;

export function createFloorFloat() {
  const moved = new Set<HTMLElement>();
  const settle = () => {
    for (const element of moved) {
      element.style.translate = "";
      element.style.rotate = "";
    }
    moved.clear();
  };
  return {
    /**
     * Once a frame. `waveAt` takes canvas px; `canvasLeft` is where the
     * canvas starts in the window. Reads every key's place before writing
     * any, so it lays the page out once at most.
     */
    step(root: ParentNode | null, waveAt: FloorWaveAt | undefined, canvasLeft: number) {
      if (!root || !waveAt || !waveAt(0)) { settle(); return; }
      const keys = [...root.querySelectorAll<HTMLElement>(`[${FLOOR_FLOAT}]`)];
      const centres = keys.map(key => {
        const box = key.getBoundingClientRect();
        return box.width ? box.left + box.width / 2 : null;
      });
      keys.forEach((key, i) => {
        const x = centres[i];
        const wave = x === null ? null : waveAt(x - canvasLeft);
        if (!wave) return;
        const lift = Math.max(-1, Math.min(1, wave.height)) * LIFT_PX;
        const tip = Math.max(-1, Math.min(1, wave.slope * 1.6)) * TIP_DEG;
        key.style.translate = `0 ${(-lift).toFixed(2)}px`;
        moved.add(key);
        const disc = key.querySelector<HTMLElement>(`[${FLOOR_TIP}]`);
        if (disc) {
          disc.style.rotate = `${tip.toFixed(2)}deg`;
          moved.add(disc);
        }
      });
    },
    settle,
  };
}
