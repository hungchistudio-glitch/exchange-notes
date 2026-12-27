import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { buildCreature } from "@/lib/yumi3d/outfit";
import { faceMarksIn, SPOTS, type FaceMarks } from "@/lib/yumi3d/realism/faceMarks";
import { DEER } from "@/lib/yumi3d/souls/deerShape";

/* The fawn's face is Honey's, Chi's own dog, in all five of its forms, and its
   head and body are one chocolate (Chi, 2026-12-26: 身體要同一顏色). Its
   markings are drawn by its fur's shader (realism/faceMarks.ts), which gets
   them in plain numbers. */

const FORMS = [0, 1, 2, 3, 4] as const;
const marks = new Map<number, FaceMarks | null>();

beforeAll(() => {
  const context: unknown = new Proxy({}, {
    get: (_target, name) => name === "createRadialGradient" || name === "createLinearGradient" ? () => ({ addColorStop() {} })
      : name === "getImageData" || name === "createImageData" ? () => ({ data: new Uint8ClampedArray(4) }) : () => {},
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as CanvasRenderingContext2D);
  for (const form of FORMS) {
    const root = buildCreature("hatch-forest-fawn", form)!;
    root.updateMatrixWorld(true);
    let found: FaceMarks | null = null;
    root.traverse(object => { found ??= faceMarksIn(object.userData.faceMarks ? object : new THREE.Object3D()); });
    marks.set(form, found);
  }
}, 60_000);

describe("the fawn's face", () => {
  it.each(FORMS)("is Honey's in form %i: one coat, and her markings in it", form => {
    const face = marks.get(form)!;
    expect(face).not.toBeNull();
    expect(face).toMatchObject({ fur: DEER.fur, pale: DEER.pale, brow: DEER.brow, tan: DEER.tan });
  });

  it("is handed on in plain numbers, which a material's copy keeps", () => {
    const root = new THREE.Group(), head = new THREE.Object3D(), other = marks.get(0)!;
    head.position.set(1, 2, 3);
    head.userData.faceMarks = { eye: other.eye, muzzle: other.muzzle, fur: 1, pale: 2, dark: 3, brow: 4, tan: 5, dust: 6 };
    root.add(head);
    for (let i = 0; i < SPOTS + 5; i += 1) {
      const spot = new THREE.Object3D();
      spot.userData.coatSpot = 0.1;
      spot.position.set(i, 0, 0);
      root.add(spot);
    }
    root.updateMatrixWorld(true);
    const found = faceMarksIn(root)!;
    expect(JSON.parse(JSON.stringify(found))).toEqual(found);
    expect(found.spots).toHaveLength(SPOTS * 4);
    // From the skin's frame to the head's: the head itself is its origin.
    expect(new THREE.Vector3(1, 2, 3).applyMatrix4(new THREE.Matrix4().fromArray(found.frame as number[])).length()).toBeCloseTo(0);
  });

  it("asks for no markings where no head has any", () => {
    expect(faceMarksIn(new THREE.Group())).toBeNull();
  });
});
