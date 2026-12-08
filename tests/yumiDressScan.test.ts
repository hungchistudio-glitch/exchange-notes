import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SHOP_ITEMS } from "@/lib/shop/catalog";
import { createDressScan, type DressScanPhase } from "@/lib/yumi3d/dressScan";
import { createOutfitRig, disposeObject } from "@/lib/yumi3d/outfit";

/* =========================================================
   Trying a piece on under the shop's scan ring (Chi, 2026-12-07:
   掃描環切換, 掃到哪變到哪)

   The ring is drawn by the GPU, but what decides it is not: a piece put on
   waits out of sight, appears only on the side the ring has passed, the
   piece it replaces stays until the ring has passed it and goes then, and
   the shell's old look is a copy that is disposed with its textures.
   ========================================================= */

afterEach(() => vi.restoreAllMocks());

function canvas() {
  const gradient = { addColorStop() {} };
  const context = new Proxy({}, {
    get: (_target, name) => (name === "createRadialGradient" || name === "createLinearGradient" ? () => gradient : () => undefined),
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
}

function stand() {
  canvas();
  const model = new THREE.Group();
  const shellMaterial = new THREE.MeshPhysicalMaterial();
  // Her C, as actor.ts builds it: an open torus in the shell's material.
  const shell = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.4, 8, 32, Math.PI * 1.6), shellMaterial);
  model.add(shell);
  const camera = new THREE.PerspectiveCamera(38, 0.46, 0.1, 100);
  camera.position.set(0, 0, 19.5);
  const phases: DressScanPhase[] = [];
  const scan = createDressScan({ model, camera, shellMaterial, cosmic: () => 0, onPhase: phase => phases.push(phase) });
  shellMaterial.clippingPlanes = scan.parkedPlanes;
  const parts = { model, eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(), pupil: new THREE.Mesh(), shellMaterial };
  const rig = createOutfitRig({
    ...parts,
    leaving: object => scan.leave(object),
    shellChanging: (mesh, before) => scan.shellChanging(mesh, before),
  });
  /* What scene.ts's setOutfit does, with every compile already done. */
  const wear = async (outfit: Parameters<typeof rig.apply>[0], active = true) => {
    scan.begin(active);
    const added = rig.apply(outfit);
    scan.adopt(added);
    scan.shellToCompile();
    scan.arm(Promise.resolve());
    await Promise.resolve();
    await Promise.resolve();
    return added;
  };
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      rig.sync(1 / 60, false, 200);
      scan.step(1 / 60, 200);
    }
  };
  const planes = (object: THREE.Object3D) => {
    const found = new Set<THREE.Plane[] | null>();
    object.traverse(child => {
      const material = (child as THREE.Mesh).material as THREE.Material | undefined;
      if (material && !Array.isArray(material)) found.add(material.clippingPlanes);
    });
    return [...found];
  };
  return { model, shell, shellMaterial, scan, rig, phases, wear, run, planes };
}

const hats = SHOP_ITEMS.filter(item => item.slot === "head").slice(0, 2).map(item => item.id);

describe("the shop's scan ring", () => {
  it("leaves her first outfit simply on", async () => {
    const { scan, phases, wear, run, planes } = stand();
    const [hat] = await wear({ head: hats[0] }, false);
    expect(planes(hat)).toEqual([scan.parkedPlanes]);
    run(2);
    expect(phases).toEqual([]);
  });

  it("puts a piece on where the ring has passed and takes the old one off only once it is past", async () => {
    const { model, scan, phases, wear, run, planes, rig } = stand();
    const [oldHat] = await wear({ head: hats[0] }, false);
    const [newHat] = await wear({ head: hats[1] });
    expect(phases).toEqual(["launch"]);

    // Out of sight before the ring comes: its one plane keeps nothing.
    const arriving = planes(newHat)[0]![0];
    const top = new THREE.Vector3(0, 3, 0);
    model.updateMatrixWorld(true);
    expect(arriving.distanceToPoint(top)).toBeLessThan(0);
    // The old hat is still on her, whole.
    expect(oldHat.parent).not.toBeNull();

    run(0.62);
    expect(phases).toContain("sweep");
    // Halfway down from a hat: its top is on, the old hat's top is gone.
    expect(arriving.distanceToPoint(new THREE.Vector3(0, 2.4, 0))).toBeGreaterThan(0);
    const leaving = planes(oldHat)[0]![0];
    expect(leaving).not.toBe(scan.parkedPlanes[0]);
    expect(leaving.distanceToPoint(new THREE.Vector3(0, 2.4, 0))).toBeLessThan(0);
    expect(oldHat.parent).not.toBeNull();

    run(1.2);
    expect(phases).toContain("done");
    await Promise.resolve();
    expect(oldHat.parent).toBeNull();
    expect(planes(newHat)).toEqual([scan.parkedPlanes]);
    run(1.5);
    expect(phases).toContain("home");
    rig.dispose();
    disposeObject(model);
  });

  it("holds the shell's old look as a copy until the ring takes it, then lets it and its textures go", async () => {
    const { shell, shellMaterial, phases, wear, run, rig, model } = stand();
    const [skin] = await wear({ material: "lv-iris-coral" });
    const ghost = shell.children.find(child => child.userData.dressGhost) as THREE.Mesh | undefined;
    expect(ghost).toBeDefined();
    const dispose = vi.spyOn(ghost!.material as THREE.Material, "dispose");
    // The shell itself stays hidden: the copy shows the look she had.
    run(0.05);
    expect(shellMaterial.visible).toBe(false);
    run(2.4);
    expect(phases).toContain("done");
    expect(shell.children.some(child => child.userData.dressGhost)).toBe(false);
    expect(dispose).toHaveBeenCalled();
    expect(skin.parent).not.toBeNull();

    // And off again: the skin stays until the ring has passed it.
    phases.length = 0;
    await wear({});
    expect(skin.parent).not.toBeNull();
    run(0.2);
    expect(skin.parent).not.toBeNull();
    run(2.4);
    await Promise.resolve();
    expect(skin.parent).toBeNull();
    expect(shellMaterial.visible).toBe(true);
    rig.dispose();
    disposeObject(model);
  });

  it("finishes a scan at once when the next piece is tried before it is done", async () => {
    const { phases, wear, run, planes, scan, rig, model } = stand();
    const [original] = await wear({ head: hats[0] }, false);
    const [second] = await wear({ head: hats[1] });
    run(0.4);
    const [third] = await wear({ head: hats[0] });
    await Promise.resolve();
    // The first scan ended where it would have: the original hat is gone and
    // the second is whole, now leaving under the next scan.
    expect(original.parent).toBeNull();
    expect(second.parent).not.toBeNull();
    expect(phases.filter(phase => phase === "launch")).toHaveLength(2);
    expect(planes(third)[0]).not.toBe(scan.parkedPlanes);
    run(3);
    await Promise.resolve();
    expect(second.parent).toBeNull();
    expect(planes(third)).toEqual([scan.parkedPlanes]);
    rig.dispose();
    disposeObject(model);
  });
});
