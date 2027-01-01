"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { bringPieceToLife, type PieceLife } from "@/lib/yumi3d/livingPieces";
import { hasForm } from "@/lib/yumi3d/forms";
import { buildCreature } from "@/lib/yumi3d/outfit";
import { makeStudioEnvironment } from "@/lib/yumi3d/scene";
import { HAIRS, type Room } from "@/lib/yumi3d/realism/light";
import { skinning } from "@/lib/yumi3d/skin";
import { loadSkin } from "@/lib/yumi3d/skin/baked";
import { COMPANION_ITEMS, HATCHLING_ITEMS } from "@/lib/shop/companionCollection";
import { drawFilm, LID, shutLids } from "@/lib/yumi3d/souls/lids";

/* The review of the one skin (app/pet-skin-review). Development only. */

type Props = { id: string; stage: number; still: boolean; wire: boolean; all: boolean; cosmic: boolean; only: boolean; yaw: number; clear: boolean };

function centred(object: THREE.Object3D) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3();
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh) || child.layers.mask === 0 || child.name.startsWith("life-") || !child.visible) return;
    // Many of one thing (an octopus's cups): as they stand, not the one they are all made from.
    const g = child instanceof THREE.InstancedMesh ? child : child.geometry as THREE.BufferGeometry;
    if (!g.boundingBox) g.computeBoundingBox();
    if (g.boundingBox && !g.boundingBox.isEmpty()) box.union(g.boundingBox.clone().applyMatrix4(child.matrixWorld));
  });
  const size = box.getSize(new THREE.Vector3()).length() || 1;
  const holder = new THREE.Group();
  holder.add(object);
  object.position.sub(box.getCenter(new THREE.Vector3()));
  holder.scale.setScalar(1 / size);
  return holder;
}

export default function PetSkinReview({ id, stage, still, wire, all, cosmic, only, yaw, clear }: Props) {
  const bare = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("only") === "bare";
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(cosmic ? 0x05080c : 0xe9eef4, clear ? 0 : 1);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.environment = makeStudioEnvironment(renderer);
    const room: Room = { night: cosmic ? 1 : 0, time: 0 };
    scene.userData.room = room;
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(3.4, 4.2, 5);
    const fill = new THREE.DirectionalLight(0xffffff, 0.5);
    fill.position.set(-4, -1.4, 2.6);
    const rim = new THREE.DirectionalLight(0xffffff, 0.9);
    rim.position.set(-2.4, 2, -4.5);
    scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0x6b6a64, 0.55));
    // As Yumi Cosmic's home has them (scene.ts).
    if (cosmic) { key.color.set(0xd8ece8); rim.color.set(0xc7a8dc); rim.intensity = 2; }

    const lives: PieceLife[] = [];
    let closed = false;
    const query = new URLSearchParams(window.location.search), shut = query.has("shut");
    const ids = all ? [...COMPANION_ITEMS, ...HATCHLING_ITEMS].map(item => item.id).filter(one => hasForm(one, 2)) : only ? [id] : [id, id];
    const columns = all ? 4 : only ? 1 : el.clientWidth > el.clientHeight ? 2 : 1;
    // As she wears them: in the skins made ahead.
    void Promise.all(ids.map(one => loadSkin(one, stage))).then(() => { if (!closed) ids.forEach((one, i) => {
      skinning(all || (only && !bare) || i === 1);
      const creature = buildCreature(one, stage);
      skinning(true);
      if (!creature) return;
      if (wire && (all || only || i === 1)) creature.traverse(child => {
        if (child instanceof THREE.SkinnedMesh && child.name === "skin") {
          const lines = new THREE.SkinnedMesh(child.geometry, new THREE.MeshBasicMaterial({ color: 0x0d1b2e, wireframe: true, transparent: true, opacity: 0.25 }));
          lines.bind(child.skeleton, child.bindMatrix);
          lines.name = "life-wire";
          child.add(lines);
        }
      });
      const holder = centred(creature);
      holder.position.set((i % columns) - (columns - 1) / 2, -Math.floor(i / columns) + (all ? 2 : columns === 1 && !only ? 0.5 : 0), 0);
      holder.rotation.y = yaw;
      holder.scale.multiplyScalar(all ? 0.95 : 1.1);
      scene.add(holder);
      if (shut) creature.traverse(o => { if (o.name === LID) shutLids(o.parent!, Number(query.get("shut")) || 1); });
      // &film=0.5 the third lid half across; &dark=1 its pupils wide open.
      if (query.has("film") || query.has("dark")) creature.traverse(o => { if (o.name === LID) drawFilm(o.parent!, Number(query.get("film")) || 0, Number(query.get("dark")) || 0); });
      const life = still ? null : bringPieceToLife(one, [creature]);
      if (life) lives.push(life);
    }); });

    // &zoom=3&aim=0.2,0.3 closer on one place; &fur=0 the skin under it, &down=0 and &hairs=0 without one of the two; &shut=1 its eyes closed.
    const zoom = Number(query.get("zoom")) || 1, [aimX = 0, aimY = 0] = (query.get("aim") ?? "").split(",").map(Number);
    const off = [query.get("fur") === "0" || query.get("down") === "0" ? "fur" : "", query.get("fur") === "0" || query.get("hairs") === "0" ? HAIRS : ""];
    if (off.some(Boolean)) scene.onBeforeRender = () => scene.traverse(o => { if (o.name && off.includes(o.name)) o.visible = false; });
    const camera = new THREE.PerspectiveCamera(28, el.clientWidth / el.clientHeight, 0.01, 100);
    camera.position.set(aimX, aimY + 0.1 / zoom, (all ? 12 : only ? 1.9 : 4.2) / zoom);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(aimX, aimY, 0);
    // What one picture costs the GPU, in ms, each waited for: `__cost()` in the console.
    (window as unknown as { __cost?: (n?: number) => number }).__cost = (n = 60) => {
      const gl = renderer.getContext(), one = new Uint8Array(4), took: number[] = [];
      for (let i = 0; i < n; i += 1) { const t0 = performance.now(); renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); took.push(performance.now() - t0); }
      return took.sort((x, y) => x - y)[Math.floor(n / 2)];
    };
    let frame = 0, last = performance.now();
    const start = last;
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const life of lives) life.update((now - start) / 1000, dt, false, cosmic ? 1 : 0);
      controls.update();
      if (!still) room.time = (now - start) / 1000;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    tick();
    const onKey = (e: KeyboardEvent) => { if (e.key === " ") lives.forEach(l => l.nudge(1)); if (e.key === "g") lives.forEach(l => l.greet()); };
    window.addEventListener("keydown", onKey);
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [id, stage, still, wire, all, cosmic, only, yaw, clear, bare]);
  return <div ref={host} style={{ position: "fixed", inset: 0 }} />;
}
