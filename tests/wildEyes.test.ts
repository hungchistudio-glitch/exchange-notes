import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { buildCreature } from "@/lib/yumi3d/outfit";
import { crossing, drawFilm, LID, LOW_LID, shutLids, WildEyes } from "@/lib/yumi3d/souls/lids";
import type { SoulFrame } from "@/lib/yumi3d/souls/soul";

/* The eyes of the film of a crocodile's (Chi, 2026-12-26: 照推薦做): the
   dragon's slit and slow third lid, the birds' quick one, the chameleon's two
   lids that are one. The rest keep the eyes they had. */

type Glass = { uSkinFlow: { value: THREE.Vector3 }; uSkinPupil: { value: THREE.Vector2 } };

function eyesOf(id: string, stage: number) {
  const creature = buildCreature(id, stage)!;
  creature.updateMatrixWorld(true);
  const eyes: THREE.Object3D[] = [];
  creature.traverse(o => { if (o.name === LID) eyes.push(o.parent!); });
  return eyes;
}
const lidOf = (eye: THREE.Object3D) => eye.getObjectByName(LID)!.userData as { wild?: { third: string; light: [number, number]; dark: [number, number] } };
const glassOf = (eye: THREE.Object3D) => ((eye.getObjectByName("life-pupil")!.children[0] as THREE.Mesh).material as THREE.Material).userData.skin as Glass;
const frame = (t: number, more: Partial<SoulFrame> = {}) => ({ t, dt: 1 / 30, joy: 0, night: 0, ...more }) as SoulFrame;

/** Whether anything of an eye shows between its lids, looked at from in front. */
function seen(eye: THREE.Object3D) {
  eye.updateMatrixWorld(true);
  const look = eye.getObjectByName("life-pupil")!, ball = look.children[0] as THREE.Mesh, ray = new THREE.Raycaster();
  ball.geometry.computeBoundingSphere();
  const r = ball.geometry.boundingSphere!.radius, lids = [eye.getObjectByName(LID)!, eye.getObjectByName(LOW_LID)!];
  for (const lid of lids) lid.traverse(o => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).side = THREE.DoubleSide; });
  let through = 0, all = 0;
  for (let x = -0.6; x <= 0.61; x += 0.1) for (let y = -0.6; y <= 0.61; y += 0.1) {
    if (Math.hypot(x, y) > 0.62) continue;
    const from = eye.localToWorld(new THREE.Vector3(x * r, y * r, r * 4)), to = eye.localToWorld(new THREE.Vector3(x * r, y * r, 0));
    ray.set(from, to.sub(from).normalize());
    all += 1;
    const [first] = ray.intersectObjects([ball, ...lids], true);
    if (first?.object === ball) through += 1;
  }
  return through / all;
}

describe("a dragon's, a chameleon's and a bird's eyes", () => {
  it.each([["hatch-dragon", "slow"], ["pal-chameleon", "none"], ["hatch-parrot", "quick"], ["hatch-phoenix", "quick"], ["pal-hummingbird", "quick"]])("%s has them in every form", (id, third) => {
    for (const stage of [0, 1, 2, 3, 4]) {
      const eyes = eyesOf(id, stage);
      expect(eyes.length, `${id} ${stage}`).toBe(2);
      for (const eye of eyes) expect(lidOf(eye).wild?.third, `${id} ${stage}`).toBe(third);
    }
  }, 60_000);

  it.each(["pal-fox", "hatch-forest-fawn", "hatch-axolotl"])("%s keeps its own", id => {
    for (const eye of eyesOf(id, 2)) expect(lidOf(eye).wild).toBeUndefined();
    expect(WildEyes.of(eyesOf(id, 2))).toBeNull();
  }, 30_000);

  it("a dragon's pupil is round while it is small, a slit once it is grown, and opens in the dark", () => {
    const wide = [0, 1, 2, 3, 4].map(stage => { const { light } = lidOf(eyesOf("hatch-dragon", stage)[0]).wild!; return light[0] / light[1]; });
    expect(wide[0]).toBeGreaterThan(0.7);
    for (let i = 1; i < 5; i += 1) expect(wide[i]).toBeLessThan(wide[i - 1]);
    for (const w of wide.slice(2)) expect(w).toBeLessThan(0.2);
    const [eye] = eyesOf("hatch-dragon", 3), { light, dark } = lidOf(eye).wild!;
    drawFilm(eye, 0.4, 1);
    expect(glassOf(eye).uSkinPupil.value.x).toBeCloseTo(dark[0]);
    expect(dark[0]).toBeGreaterThan(light[0] * 4);
    expect(glassOf(eye).uSkinFlow.value.x).toBeCloseTo(0.4);
  }, 30_000);

  it("the third lid sets out from the corner by its nose, on both sides", () => {
    for (const id of ["hatch-dragon", "hatch-phoenix"]) {
      const [a, b] = eyesOf(id, 2).map(eye => glassOf(eye).uSkinFlow.value.y);
      expect(Math.abs(a)).toBe(1);
      expect(a).toBe(-b);
    }
  }, 30_000);

  it.each(["hatch-dragon", "pal-chameleon", "hatch-parrot"])("%s shuts its eyes whole", id => {
    for (const stage of [0, 2, 4]) for (const eye of eyesOf(id, stage)) {
      expect(seen(eye), `${id} ${stage} open`).toBeGreaterThan(0.45);
      shutLids(eye, 1);
      expect(seen(eye), `${id} ${stage} shut`).toBe(0);
    }
  }, 60_000);
});

describe("when the third lid comes", () => {
  it("a reptile's is slow and stays a moment; a bird's is gone in a third of a second", () => {
    expect(crossing(0, "slow")).toBe(0);
    expect(crossing(0.2, "slow")).toBeLessThan(0.5);
    expect(crossing(1, "slow")).toBe(1);
    expect(crossing(1.8, "slow")).toBe(0);
    expect(crossing(0.12, "quick")).toBe(1);
    expect(crossing(0.3, "quick")).toBe(0);
  });

  it("the dragon's comes a moment after a touch, its pupils opening first, and goes", () => {
    const eyes = eyesOf("hatch-dragon", 0), sight = WildEyes.of(eyes)!, glass = glassOf(eyes[0]), film: number[] = [], wide: number[] = [];
    // From just after one of its own blinks, so that only the touch's film is seen.
    for (let i = 0; i < 90; i += 1) { sight.update(frame(100 + i / 30, { joy: Math.max(0, 1 - i / 30) }), 4, 0, 1); film.push(glass.uSkinFlow.value.x); wide.push(glass.uSkinPupil.value.x); }
    const first = film.findIndex(k => k > 0.05);
    expect(first).toBeGreaterThan(15);
    expect(wide[first]).toBeGreaterThan(wide[0]);
    expect(Math.max(...film)).toBe(1);
    expect(film.at(-1)).toBeLessThan(0.05);
  }, 30_000);

  it("the film is right over before its lids are shut, as it falls asleep", () => {
    const eyes = eyesOf("hatch-dragon", 0), sight = WildEyes.of(eyes)!, glass = glassOf(eyes[0]);
    const half = sight.update(frame(50), 4, 0, 0.45);
    expect(glass.uSkinFlow.value.x).toBe(1);
    expect(half).toBeGreaterThan(0.5);
    expect(sight.update(frame(50.1), 4, 0, 0)).toBeCloseTo(0.08);
  }, 30_000);

  it("in a minute the dragon draws it across now and then, not at every blink", () => {
    const eyes = eyesOf("hatch-dragon", 0), sight = WildEyes.of(eyes)!, glass = glassOf(eyes[0]);
    let films = 0, blinks = 0, was = 0, open = true;
    for (let t = 0; t < 60; t += 1 / 30) {
      const lid = sight.update(frame(t), 4, 0, 1), film = glass.uSkinFlow.value.x;
      if (film > 0.5 && was <= 0.5) films += 1;
      was = film;
      if (lid < 0.5 && open) { blinks += 1; open = false; } else if (lid > 0.9) open = true;
    }
    expect(films).toBeGreaterThanOrEqual(3);
    expect(blinks).toBeGreaterThan(films);
  }, 30_000);
});
