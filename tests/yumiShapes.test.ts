import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { again, forgetShapes, keptShapes, shapes } from "@/lib/yumi3d/shapes";

/*
  lib/yumi3d/shapes.ts works out each of three.js's shapes once per size and
  hands out copies. A builder must not be able to tell a copy from the shape
  it asked for, and must be free to bend, colour or dispose it.
*/

afterEach(() => forgetShapes());

describe("a shape once more", () => {
  it("is what clone() gives, without its class working out a shape of its own first", () => {
    const bent = new THREE.TorusGeometry(1, 0.2, 8, 24);
    bent.translate(1, 2, 3);
    bent.setAttribute("extra", new THREE.BufferAttribute(new Float32Array(bent.attributes.position.count), 1));
    bent.computeBoundingSphere();
    bent.userData.mark = 7;
    const copy = again(bent), theirs = bent.clone();
    expect(copy).toBeInstanceOf(THREE.TorusGeometry);
    expect(copy.type).toBe(theirs.type);
    expect(copy.userData).toEqual(theirs.userData);
    expect(copy.boundingSphere).toEqual(theirs.boundingSphere);
    expect(Object.keys(copy.attributes)).toEqual(Object.keys(theirs.attributes));
    for (const [name, attribute] of Object.entries(theirs.attributes)) {
      expect(Array.from(copy.attributes[name].array)).toEqual(Array.from(attribute.array));
      expect(copy.attributes[name].array).not.toBe(bent.attributes[name].array);
    }
    expect(Array.from(copy.index!.array)).toEqual(Array.from(theirs.index!.array));
    expect(copy.uuid).not.toBe(bent.uuid);
  });
});

describe("kept shapes", () => {
  it("are the class they were asked for, with its type and parameters", () => {
    const made: [THREE.BufferGeometry, THREE.BufferGeometry][] = [
      [shapes.sphere(0.3, 18, 12), new THREE.SphereGeometry(0.3, 18, 12)],
      [shapes.box(1, 2, 3), new THREE.BoxGeometry(1, 2, 3)],
      [shapes.cylinder(0.2, 0.4, 1, 12, 1, true), new THREE.CylinderGeometry(0.2, 0.4, 1, 12, 1, true)],
      [shapes.torus(1, 0.2, 8, 24, Math.PI), new THREE.TorusGeometry(1, 0.2, 8, 24, Math.PI)],
      [shapes.capsule(0.2, 0.5, 4, 8), new THREE.CapsuleGeometry(0.2, 0.5, 4, 8)],
      [shapes.icosahedron(0.4, 1), new THREE.IcosahedronGeometry(0.4, 1)],
      [shapes.ring(0.2, 0.5, 16), new THREE.RingGeometry(0.2, 0.5, 16)],
      [shapes.plane(1, 1, 2, 2), new THREE.PlaneGeometry(1, 1, 2, 2)],
    ];
    for (const [kept, fresh] of made) {
      expect(kept).toBeInstanceOf(fresh.constructor);
      expect(kept.type).toBe(fresh.type);
      expect((kept as unknown as { parameters: unknown }).parameters).toEqual(
        (fresh as unknown as { parameters: unknown }).parameters,
      );
      expect(Array.from(kept.attributes.position.array)).toEqual(Array.from(fresh.attributes.position.array));
      expect(Array.from(kept.index?.array ?? [])).toEqual(Array.from(fresh.index?.array ?? []));
      expect(Object.keys(kept.attributes).sort()).toEqual(Object.keys(fresh.attributes).sort());
    }
  });

  it("are worked out once for each size", () => {
    shapes.sphere(0.3, 18, 12);
    shapes.sphere(0.3, 18, 12);
    shapes.sphere(0.3, 18, 12);
    expect(keptShapes().count).toBe(1);
    shapes.sphere(0.31, 18, 12);
    expect(keptShapes().count).toBe(2);
  });

  it("are each their own: a change to one reaches no other", () => {
    const first = shapes.sphere(0.3, 18, 12);
    first.attributes.position.array[0] = 99;
    first.translate(1, 0, 0);
    first.userData.mine = true;
    first.dispose();
    const second = shapes.sphere(0.3, 18, 12);
    const fresh = new THREE.SphereGeometry(0.3, 18, 12);
    expect(second.attributes.position.array).not.toBe(first.attributes.position.array);
    expect(second.index!.array).not.toBe(first.index!.array);
    expect(Array.from(second.attributes.position.array)).toEqual(Array.from(fresh.attributes.position.array));
    expect(second.userData).toEqual({});
    expect(second.uuid).not.toBe(first.uuid);
  });

  it("keep only so much, forgetting the least lately asked for", () => {
    const big = shapes.sphere(1, 256, 128);
    expect(big.attributes.position.count).toBeGreaterThan(30_000);
    for (let i = 0; i < 40; i += 1) shapes.sphere(1 + i / 100, 256, 128);
    expect(keptShapes().bytes).toBeLessThanOrEqual(8 * 1024 * 1024);
    expect(keptShapes().count).toBeLessThan(41);
    // The newest is still kept.
    const before = keptShapes().count;
    shapes.sphere(1.39, 256, 128);
    expect(keptShapes().count).toBe(before);
    // (Forty big ones: half of the usual five seconds by itself, all of them on a busy machine.)
  }, 20_000);
});
