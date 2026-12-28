import * as THREE from "three";

/* =========================================================
   three.js's own shapes, each size worked out once (2026-12-19)

   A little one is a few hundred parts, most of them spheres, tori and
   cylinders of the same few sizes: building every form of every pet made
   9,462 spheres of 728 sizes, and working out their points again and again
   was a quarter of what a form cost to build (Chi chose 組裝變快 over baking
   whole forms into files; lib/yumi3d/AGENTS.md, "Little ones must stay
   smooth"). So each size is made once, kept, and handed out as a copy: a
   copy is a few typed arrays copied, against every point worked out again.

   A copy is the class it would have been (`instanceof`, `type` and
   `parameters`, which skin/field.ts, realism/ and dressScan.ts read), with
   arrays and userData of its own, so a builder may translate, scale or bend
   it as before without touching the next. Only the shapes made from numbers
   alone are here: a lathe, a tube or an extrusion is made from points and
   curves, and is still made each time. What is kept is never drawn, so it
   holds no GPU memory, and at most `KEPT_BYTES` of arrays, the least lately
   asked for going first.
   ========================================================= */

/** The most kept, in bytes of arrays: a phone's home with three grown pets uses about a fifth of it. */
const KEPT_BYTES = 8 * 1024 * 1024;

type Kind = new (...args: never[]) => THREE.BufferGeometry;

const kept = new Map<string, { shape: THREE.BufferGeometry; bytes: number }>();
let keptBytes = 0;

const bytesOf = (shape: THREE.BufferGeometry) =>
  Object.values(shape.attributes).reduce((n, a) => n + (a as THREE.BufferAttribute).array.byteLength, shape.index?.array.byteLength ?? 0);

/**
 * A shape once more, with arrays of its own: what `clone()` gives, without the
 * class's default shape (a torus of 600 points) that three.js works out first
 * each time and throws away. A chain's hundred links were half of what the
 * baby fawn cost to build (2026-12-27).
 */
export function again<G extends THREE.BufferGeometry>(shape: G): G {
  // Made as the class itself would be, without working its points out again.
  const copy = Reflect.construct(THREE.BufferGeometry, [], shape.constructor) as G;
  copy.copy(shape);
  (copy as { type: string }).type = shape.type;
  return copy;
}

function keptOf<C extends Kind>(name: string, Shape: C) {
  return (...args: ConstructorParameters<C>): InstanceType<C> => {
    const key = `${name}:${args.join(",")}`;
    let first = kept.get(key);
    if (first) kept.delete(key);
    else {
      const shape = new (Shape as unknown as new (...a: ConstructorParameters<C>) => InstanceType<C>)(...args);
      first = { shape, bytes: bytesOf(shape) };
      keptBytes += first.bytes;
    }
    // The newest last, so the oldest is the first to go.
    kept.set(key, first);
    for (const [oldest, one] of kept) {
      if (keptBytes <= KEPT_BYTES || one === first) break;
      kept.delete(oldest);
      keptBytes -= one.bytes;
    }
    const copy = again(first.shape) as InstanceType<C>;
    copy.userData = {};
    return copy;
  };
}

/** `shapes.sphere(r, 24, 16)` for `new THREE.SphereGeometry(r, 24, 16)`, and so on. */
export const shapes = {
  box: keptOf("box", THREE.BoxGeometry),
  capsule: keptOf("capsule", THREE.CapsuleGeometry),
  circle: keptOf("circle", THREE.CircleGeometry),
  cone: keptOf("cone", THREE.ConeGeometry),
  cylinder: keptOf("cylinder", THREE.CylinderGeometry),
  dodecahedron: keptOf("dodecahedron", THREE.DodecahedronGeometry),
  icosahedron: keptOf("icosahedron", THREE.IcosahedronGeometry),
  octahedron: keptOf("octahedron", THREE.OctahedronGeometry),
  plane: keptOf("plane", THREE.PlaneGeometry),
  ring: keptOf("ring", THREE.RingGeometry),
  sphere: keptOf("sphere", THREE.SphereGeometry),
  tetrahedron: keptOf("tetrahedron", THREE.TetrahedronGeometry),
  torus: keptOf("torus", THREE.TorusGeometry),
};

/** How much is kept now (tests). */
export const keptShapes = () => ({ count: kept.size, bytes: keptBytes });

export function forgetShapes() {
  kept.clear();
  keptBytes = 0;
}
