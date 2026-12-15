import * as THREE from "three";

import { group, mesh, phys, std } from "../outfitKit";
import { real } from "../realism";
import { furred, type Animal } from "../souls/creatures";
import { energy, lineGeometry } from "./crystal";

/* =========================================================
   Its eyes as it grows (Chi, 2026-12-12: 豎瞳＋整顆發光 · 眼角發光紋路,
   面罩後透光的眼, 眼神行為變穩; 2026-12-14: 帥氣但溫和 · 眼睛睜大一點、
   眉毛放平，看得出是同一隻長大了，仍然有氣勢. They used to narrow to a blade
   under a frown, and every grown one looked cross.)

   The first form keeps the round black beads of the shop's picture. After it:

     1 少年   almond eyes, a coloured iris, a round pupil
     2 成年   open, their outer corners just lifted, a level brow, a short
              line of light from each outer corner
     3 完全體 a little longer, the pupil an upright oval, the lines longer
     4 究極體 large and calm, the whole iris alight round an upright pupil,
              the lines longest

   Behind a visor the iris burns, so the eyes show through it as points of
   light. How steady the gaze is goes with it: `calmFor` is the animal's
   `calm` (souls/creatures.ts), slower blinks and a held look.

   The eye's own group keeps its place and is still what blinks (`live`
   squashes its y); the shape is an inner group, so a blink and an almond
   never fight over the same scale.
   ========================================================= */

export type EyeStage = 1 | 2 | 3 | 4;

const SHAPES: Record<EyeStage, { w: number; h: number; slant: number; pupil: "round" | "oval"; line: number; brow: number; size: number }> = {
  1: { w: 1.22, h: 0.92, slant: 0.1, pupil: "round", line: 0, brow: 0, size: 1 },
  2: { w: 1.24, h: 1, slant: 0.12, pupil: "round", line: 0.07, brow: -0.1, size: 1.22 },
  3: { w: 1.32, h: 0.94, slant: 0.17, pupil: "oval", line: 0.11, brow: -0.06, size: 1.28 },
  4: { w: 1.38, h: 0.92, slant: 0.2, pupil: "oval", line: 0.16, brow: -0.02, size: 1.36 },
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
export function matureEyes(look: Animal, options: { stage: EyeStage; size: number; iris: number; glow: number; brow: number; visor?: boolean; wide?: number; marks?: boolean; brows?: boolean }) {
  const { stage, wide = 1 } = options;
  const shape = SHAPES[stage];
  const s = Math.min(Math.max(options.size, 0.125), options.size * shape.size);
  // An animal shows hardly any white: its iris fills the lids, whose dark rim draws the eye.
  const lid = phys(0x17110f, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 });
  const ink = std(0x07080a, 0.1, 0.08);
  const burning = options.visor ? 0.75 : stage === 4 ? 0.5 : stage === 3 ? 0.32 : 0.18;
  /* Its fibres run out from the pupil, a dark ring at the edge (realism/).
     Lit from within by its own colour: a blue light in a yellow iris came
     out white, and the eye stared. Behind a visor it burns brighter,
     a little of the form's light in it. */
  const iris = real(std(options.iris, 0, 0.25, { emissive: options.visor ? new THREE.Color(options.iris).lerp(new THREE.Color(options.glow), 0.25) : options.iris, emissiveIntensity: burning }), { skin: { kind: "iris" } });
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
    /* The iris is a lens lying on the ball, the pupil on the iris: each
       stands just proud of the one under it across its whole face. */
    inner.add(mesh(new THREE.SphereGeometry(s, 14, 8), lid));
    const disc = mesh(new THREE.SphereGeometry(s * 0.88, 16, 10), iris, 0, 0, s * 0.62);
    disc.scale.z = 0.5;
    const pupil = mesh(new THREE.SphereGeometry(s * 0.46, 12, 10), ink, 0, 0, s * 0.94);
    if (shape.pupil === "oval") pupil.scale.set(0.62, 1.22 / shape.h, 0.4);
    else pupil.scale.z = 0.4;
    pupil.name = "life-pupil";
    inner.add(disc, pupil, mesh(new THREE.SphereGeometry(s * 0.22, 7, 5), shine, -s * 0.3, s * 0.36, s * 1.04), mesh(new THREE.SphereGeometry(s * 0.1, 5, 4), shine, s * 0.26, -s * 0.3, s * 1.06));
    inner.scale.set(shape.w, shape.h, 0.66);
    eye.add(inner);
    eye.rotation.z = side * shape.slant;
    if (options.marks === false) return;
    const { x, y } = eye.position;
    const turned = Math.abs(eye.rotation.y) > 0.01;
    // On an eye that looks out to its side, the marks lie beside it on the same slope.
    const beside = group();
    if (turned) { beside.position.copy(eye.position); beside.rotation.y = eye.rotation.y; look.head.add(beside); }
    const lay = (mark: THREE.Mesh, mx: number, my: number, sink: number) => {
      if (turned) { const dx = mx - x, dy = my - y; mark.position.set(dx, dy, s * 0.1 - (dx * dx + dy * dy) * 1.1 - sink); beside.add(mark); }
      else { mark.position.set(mx, my, onSkull(mx, my, wide) - sink); look.head.add(mark); }
    };
    const half = s * shape.w;
    // A brow over it: level, arched a little up at its inner end, clear of the eye.
    if (shape.brow !== 0 && options.brows !== false) {
      const bx = x + side * half * 0.1, by = y + s * shape.h + 0.06;
      const brow = mesh(new THREE.CapsuleGeometry(0.015, half * 0.8, 4, 10), browFur);
      brow.rotation.z = Math.PI / 2 + side * shape.brow;
      brow.scale.z = 0.6;
      lay(brow, bx, by, 0.01);
    }
    // A line of light from its outer corner, out and up.
    if (shape.line > 0) {
      const angle = Math.PI / 2 - shape.slant - 0.2;
      const cx = x + side * half * 0.95, cy = y + Math.sin(shape.slant) * half * 0.9;
      const mx = cx + side * Math.sin(angle) * shape.line * 0.5, my = cy + Math.cos(angle) * shape.line * 0.5;
      const mark = mesh(lineGeometry(shape.line, 0.009 + stage * 0.002), light);
      mark.rotation.z = -side * angle;
      lay(mark, mx, my, 0);
    }
  });
}
