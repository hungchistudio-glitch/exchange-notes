import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { bake, group, mesh, phys, shareMaterials, std } from "@/lib/yumi3d/outfitKit";
import { spread, weld } from "@/lib/yumi3d/weld";

/* What keeps many living pieces smooth at once must never be seen: a welded
   or merged piece is drawn with the same triangles, in the same places. */

/** Every triangle's corners in order, as drawn: position, normal, uv. */
function corners(geometry: THREE.BufferGeometry) {
  const { index, attributes } = geometry;
  const out: number[] = [];
  for (let i = 0; i < (index ? index.count : attributes.position.count); i += 1) {
    const at = index ? index.getX(i) : i;
    for (const name of ["position", "normal", "uv"]) {
      for (let c = 0; c < attributes[name].itemSize; c += 1) out.push(attributes[name].getComponent(at, c));
    }
  }
  return out;
}

const petal = () => new THREE.ExtrudeGeometry(new THREE.Shape().absellipse(0, 0, 1, 0.6, 0, Math.PI * 2), { depth: 0.2, curveSegments: 24, bevelSegments: 3 });

describe("weld", () => {
  it("draws the same triangles from far fewer points", () => {
    const source = petal();
    const before = corners(source);
    const { geometry, points } = weld(source);
    const after = corners(geometry);
    expect(after.length).toBe(before.length);
    expect(after.every((value, i) => Math.abs(value - before[i]) < 2e-3)).toBe(true);
    expect(points.length / 3).toBeLessThan(source.attributes.position.count / 4);
    expect(corners(source)).toEqual(before);
  });

  it("writes a moved point to every corner standing on it", () => {
    const { geometry, points, at } = weld(petal());
    const moved = points.map((value, i) => (i % 3 === 2 ? value + 1 : value));
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const was = Float32Array.from(position.array);
    spread(moved, at, position.array as Float32Array);
    for (let i = 0; i < position.count; i += 1) {
      expect(position.getX(i)).toBeCloseTo(was[i * 3], 4);
      expect(position.getZ(i)).toBeCloseTo(was[i * 3 + 2] + 1, 4);
    }
  });
});

describe("shareMaterials and bake", () => {
  const box = () => new THREE.BoxGeometry(1, 1, 1);

  it("shares only solid materials that look alike", () => {
    const red = mesh(box(), std(0xff0000)), twin = mesh(box(), std(0xff0000));
    const blue = mesh(box(), std(0x0000ff));
    const glass = mesh(box(), phys(0xff0000, { transparent: true })), pane = mesh(box(), phys(0xff0000, { transparent: true }));
    const own = mesh(box(), std(0xff0000));
    (own.material as THREE.Material).onBeforeCompile = () => {};
    shareMaterials([group(red, twin, blue), group(glass, pane, own)]);
    expect(twin.material).toBe(red.material);
    expect(blue.material).not.toBe(red.material);
    expect(pane.material).not.toBe(glass.material);
    expect(own.material).not.toBe(red.material);
  });

  it("makes one mesh a material and moves nothing", () => {
    const build = () => group(
      mesh(box(), std(0xff0000), 2, 0, 0), group(mesh(box(), std(0xff0000), 0, 3, 0)), mesh(new THREE.SphereGeometry(0.5, 8, 6), std(0x00ff00), 0, 0, -4),
    );
    const loose = build(), one = build();
    loose.position.set(5, 5, 5);
    one.position.set(5, 5, 5);
    expect(bake(one).children).toHaveLength(2);
    const a = new THREE.Box3().setFromObject(loose, true), b = new THREE.Box3().setFromObject(one, true);
    expect(b.min.distanceTo(a.min)).toBeLessThan(1e-5);
    expect(b.max.distanceTo(a.max)).toBeLessThan(1e-5);
  });
});
