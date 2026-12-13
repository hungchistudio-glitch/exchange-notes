import * as THREE from "three";

import { group, mesh, phys, std } from "../outfitKit";
import { real } from "../realism";
import { furred, type Animal } from "../souls/creatures";
import { energy, lineGeometry } from "./crystal";

/* =========================================================
   Its eyes as it grows (Chi, 2026-12-12: 越來越細長銳利 · 豎瞳＋整顆發光 ·
   眼角發光紋路, 壓低的眉骨, 面罩後透光的眼, 眼神行為變穩)

   The first form keeps the round black beads of the shop's picture. After it:

     1 少年   almond eyes, a coloured iris, a round pupil
     2 成年   their outer corners lifted, the pupil a slit, a brow over them,
              a short line of light from each outer corner
     3 完全體 long and sharp, a slit, the brow lower, the lines longer
     4 究極體 narrow as a blade and all light, no pupil, the lines longest

   Behind a visor the iris burns, so the eyes show through it as points of
   light. How steady the gaze is goes with it: `calmFor` is the animal's
   `calm` (souls/creatures.ts), slower blinks and a held look.

   The eye's own group keeps its place and is still what blinks (`live`
   squashes its y); the shape is an inner group, so a blink and an almond
   never fight over the same scale.
   ========================================================= */

export type EyeStage = 1 | 2 | 3 | 4;

const SHAPES: Record<EyeStage, { w: number; h: number; slant: number; pupil: "round" | "slit" | "none"; line: number; brow: number }> = {
  1: { w: 1.22, h: 0.92, slant: 0.1, pupil: "round", line: 0, brow: 0 },
  2: { w: 1.45, h: 0.74, slant: 0.28, pupil: "slit", line: 0.08, brow: 0.3 },
  3: { w: 1.7, h: 0.56, slant: 0.4, pupil: "slit", line: 0.13, brow: 0.42 },
  4: { w: 1.95, h: 0.4, slant: 0.48, pupil: "none", line: 0.19, brow: 0.5 },
};

/** How steady its gaze is at each form. */
export const calmFor = (stage: number) => Math.min(1, Math.max(0, stage / 4));

/** Where a point on the front of the animal's skull is, for marks laid on it. */
function onSkull(x: number, y: number, wide: number) {
  const k = 1 - (x / (0.5 * wide)) ** 2 - (y / 0.47) ** 2;
  return 0.47 * Math.sqrt(Math.max(0.02, k)) + 0.006;
}

/**
 * Gives an animal (souls/creatures.ts) the eyes of this form: `iris` its
 * colour, `glow` the light in it and its lines, `brow` the fur over them.
 */
export function matureEyes(look: Animal, options: { stage: EyeStage; size: number; iris: number; glow: number; brow: number; visor?: boolean; wide?: number }) {
  const { stage, size: s, wide = 1 } = options;
  const shape = SHAPES[stage];
  const white = phys(0xfffaf2, { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
  const ink = std(0x07080a, 0.1, 0.08);
  const burning = options.visor ? 1.5 : stage >= 3 ? 0.6 : 0.3;
  // Its fibres run out from the pupil, a dark ring at the edge (realism/).
  const iris = real(std(options.iris, 0, 0.25, { emissive: options.glow, emissiveIntensity: burning }), { skin: { kind: "iris" } });
  const shine = std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.8 });
  const light = energy(options.glow, 2.4);
  const browFur = furred(options.brow);
  look.eyes.forEach((eye, i) => {
    const side = i ? 1 : -1;
    // The round beads it was built with go; they were never drawn.
    for (const child of [...eye.children]) {
      eye.remove(child);
      child.traverse(part => { if (part instanceof THREE.Mesh) part.geometry.dispose(); });
    }
    const inner = group();
    if (shape.pupil === "none") {
      // All light: a burning almond with a white-hot line through it.
      inner.add(mesh(new THREE.SphereGeometry(s, 16, 10), light));
      const core = mesh(new THREE.SphereGeometry(s * 0.5, 12, 8), energy(0xfff6dc, 2.8), 0, 0, s * 0.62);
      core.scale.set(1.3, 0.45, 0.4);
      inner.add(core);
    } else {
      /* The iris is a lens lying on the white, the pupil on the iris: each
         stands just proud of the one under it across its whole face. (Sunk
         to 0.42 and 0.74, both were inside the white, which was all that
         showed.) */
      inner.add(mesh(new THREE.SphereGeometry(s, 16, 10), white));
      const disc = mesh(new THREE.SphereGeometry(s * 0.74, 16, 12), iris, 0, 0, s * 0.74);
      disc.scale.z = 0.36;
      const pupil = mesh(new THREE.SphereGeometry(s * 0.38, 12, 10), ink, 0, 0, s * 0.93);
      // A slit stands as tall as the iris whatever the almond does to it.
      if (shape.pupil === "slit") pupil.scale.set(0.32, 1.7 / shape.h, 0.4);
      else pupil.scale.z = 0.4;
      pupil.name = "life-pupil";
      inner.add(disc, pupil, mesh(new THREE.SphereGeometry(s * 0.2, 8, 6), shine, -s * 0.32, s * 0.34, s * 1.02));
    }
    inner.scale.set(shape.w, shape.h, 0.8);
    eye.add(inner);
    eye.rotation.z = side * shape.slant;
    const { x, y } = eye.position;
    const half = s * shape.w;
    // A brow over it, lower and sterner with each form, its inner end down.
    if (shape.brow > 0) {
      const bx = x + side * half * 0.15, by = y + s * shape.h + 0.05 - stage * 0.008;
      const brow = mesh(new THREE.CapsuleGeometry(0.026 + stage * 0.003, half * 1.5, 4, 10), browFur, bx, by, onSkull(bx, by, wide) - 0.01);
      brow.rotation.z = Math.PI / 2 + side * shape.brow;
      brow.scale.z = 0.6;
      look.head.add(brow);
    }
    // A line of light from its outer corner, out and up.
    if (shape.line > 0) {
      const angle = Math.PI / 2 - shape.slant - 0.2;
      const cx = x + side * half * 0.95, cy = y + Math.sin(shape.slant) * half * 0.9;
      const mx = cx + side * Math.sin(angle) * shape.line * 0.5, my = cy + Math.cos(angle) * shape.line * 0.5;
      const mark = mesh(lineGeometry(shape.line, 0.009 + stage * 0.002), light, mx, my, onSkull(mx, my, wide));
      mark.rotation.z = -side * angle;
      look.head.add(mark);
    }
  });
}
