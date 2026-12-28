// @ts-expect-error three ships no types for this one.
import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";

/* =========================================================
   Thinning a finer skin (skin/index.ts, `finerSkin`), when skins are made
   ahead (tests/yumiBakedSkins.test.ts). Never in a page: it is a WebAssembly
   module, and a page only reads what it made.
   ========================================================= */

/** A mesh in about `target` triangles, made of its own points: their corners, numbered as they were. `matters`: how much more its turning counts at each point (1 where it is not said). */
export type Simplify = (indices: Uint32Array, positions: Float32Array, normals: Float32Array, colours: Float32Array, target: number, matters?: Float32Array) => Uint32Array;

export async function simplifier(): Promise<Simplify> {
  await MeshoptSimplifier.ready;
  const thin: Simplify = (indices, positions, normals, colours, target, matters) => {
    const count = positions.length / 3;
    // Which way it faces and its colour are part of its shape: a mouth's line is hardly there but for its colour.
    const more = new Float32Array(count * 6);
    for (let i = 0; i < count; i += 1) for (let k = 0; k < 3; k += 1) {
      more[i * 6 + k] = normals[i * 3 + k] * (matters ? matters[i] : 1);
      more[i * 6 + 3 + k] = Math.sqrt(Math.max(0, colours[i * 3 + k]));
    }
    const [some] = MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, more, 6, [0.35, 0.35, 0.35, 0.55, 0.55, 0.55], null, target * 3, 1, ["LockBorder", "Regularize"]) as [Uint32Array, number];
    return some;
  };
  return thin;
}
