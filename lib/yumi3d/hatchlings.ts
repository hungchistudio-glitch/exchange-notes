import * as THREE from "three";

import { TUBE_FRONT, TUBE_RADIUS } from "./anatomy";
import { eggShade } from "@/lib/shop/companionCollection";

import { breakAt, EGG_A as A, EGG_B as B, eggPoint, eggShell, freckles, shellMaterial } from "./eggShell";
import { life } from "./livingPieces";
import { alive, along, fineChain, mapped, Membrane, Mouth, Snore, type Young } from "./companions";
import { bake, brass, group, mesh, named, phys, std, taperedTube } from "./outfitKit";
import { real } from "./realism";
import { bell, bow, crown, flower as blossom, grows, pearls, put, starRing, wreath } from "./keepsakes";
import { HATCH_NECK } from "./parrot";
import { jumpRing, rod, tubeClamp } from "./station33Outfit";
import { gold as jewelGold, setGem } from "./forms/jewels";
import { finerSkin } from "./skin";
import type { Tail } from "./forms/kit";
import { foldedWing, trail, type BirdHead } from "./souls/birdShape";
import { axoHead, breathing, dressOf as axoDress, hand as axoHand, PALE, PINK, ROSE } from "./souls/axoShape";
import { animal, blink, furred, gaze, Tendril, type Animal } from "./souls/creatures";
import { antlers, bough, dapple, DEER, DEER_EYES, deerHeadShape, hoof, horn, onFront, petalSkin, sakura, sakuraPetal, sprig, type Tine } from "./souls/deerShape";
import { ball, fox, tube } from "./souls/foxShape";
import { jade } from "./souls/leafShape";
import { COAT, COVERT, coatOf, crestOf, FLAME, phoenixHead, quillsOf } from "./souls/phoenixLook";
import { Glow, Motes, Puffs, Ripple } from "./souls/props";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU } from "./souls/soul";
import { wood } from "./souls/woodShape";

/* =========================================================
   會孵化的蛋 · the egg and six of the seven that come out of it
   (Chi, 2026-12-10; the seventh, for the seven languages, is parrot.ts)

   An egg is brought up by words: each one the reader keeps is a crack
   further (`SoulWorld.egg`, 0..1 of what it needs: 3, 9, 27, 81 of them,
   lib/shop/companionCollection). From the first third of them the shell lets
   the colour of whoever is inside through (`eggTone`), from the second their
   voice, and once there are enough the lid lifts and somebody looks out. Opening it
   is done in the shop, by the database; what it was is then one of these,
   and each still has a bit of its shell about it.

   Built alive, like the companions (companions.ts says how).
   ========================================================= */

/** A nest of gold wire, hung from three of them. */
function nest(y: number, radius: number, top: number): THREE.Object3D {
  const gold = brass(), pale = std(0xf2dca2, 0.85, 0.3);
  const g = group();
  for (let i = 0; i < 11; i += 1) {
    const turn = mesh(new THREE.TorusGeometry(radius * (0.9 + hash(i) * 0.16), 0.0062 + hash(i + 4) * 0.003, 5, 30), i % 3 ? gold : pale, 0, y + (i % 5) * 0.011 - 0.02, 0);
    turn.rotation.set(Math.PI / 2 + (hash(i + 1) - 0.5) * 0.34, (hash(i + 2) - 0.5) * 0.34, 0);
    g.add(turn);
  }
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + Math.PI / 6;
    const x = Math.sin(a) * radius, z = Math.cos(a) * radius;
    g.add(rod([[0, top, 0], [x * 0.62, mix(top, y, 0.3), z * 0.62], [x * 1.02, mix(top, y, 0.66), z * 1.02], [x, y, z]], 0.0052, gold));
  }
  return bake(g);
}

/* 會孵化的蛋. */
function buildEgg(): THREE.Object3D {
  const Y = -0.4;
  const shell = shellMaterial();
  const lid = named("egg-lid", group(eggShell("lid", 1, shell), freckles("lid")));
  const cup = group(eggShell("cup", 1, shell), freckles("cup"));
  const egg = life(group(cup, lid), { kind: "voice", sound: "egg" });
  egg.position.y = Y;
  /* What only hangs it from her: off when it stands on her floor instead
     (userData.hangsOnly, outfit.ts setBeside). */
  const ring = jumpRing(0.032, 0.01, brass()), cage = nest(Y - 0.09, 0.128, -0.03);
  ring.userData.hangsOnly = cage.userData.hangsOnly = true;
  const root = group(ring, cage, egg);
  return alive(root, piece => {
    // Inside: the dark, and two eyes in it.
    const within = piece.bring(egg, mesh(new THREE.SphereGeometry(1, 24, 16), std(0x2a1c2e, 0, 0.9)));
    const eyes = piece.bring(egg, group(...[0, 1].map(() => group(
      mesh(new THREE.SphereGeometry(0.021, 16, 12), phys(0xffffff, { roughness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.25 })),
      mesh(new THREE.SphereGeometry(0.0135, 14, 10), std(0x08090b, 0.1, 0.08), 0, 0, 0.012),
      mesh(new THREE.SphereGeometry(0.0042, 6, 5), std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.9 }), -0.005, 0.006, 0.024),
    ))));
    eyes.children.forEach((eye, i) => { eye.position.x = (i ? 1 : -1) * 0.034; });
    // Seven cracks, each a word's worth longer, with the light of what is in there.
    const ember = std(0xb8581a, 0, 0.5, { emissive: 0xff8a2c, emissiveIntensity: 0.6 });
    const p = new THREE.Vector3();
    const cracks = Array.from({ length: 7 }, (_, i) => {
      const points: THREE.Vector3[] = [];
      // The first where it can be seen from in front, the rest round the sides.
      const start = [-0.3, 0.5, -1.05, 1.25, 2.1, -2, 3][i], up = i % 2 ? 1 : -1;
      for (let k = 0; k <= 7; k += 1) {
        const a = start + (k % 2 ? 0.13 : -0.07) + k * 0.045 * (i % 3 - 1);
        points.push(eggPoint(breakAt(start) - up * k * (0.085 + hash(i * 7 + k) * 0.05), a, 1.004, p).clone());
      }
      const geometry = taperedTube(new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.05), t => 0.0052 * (1 - t * 0.7), 42, 4);
      const crack = piece.bring(i % 2 ? lid : cup, mesh(geometry, ember));
      return { crack, count: geometry.index!.count };
    });
    const seam = piece.bring(cup, mesh(taperedTube(new THREE.CatmullRomCurve3(Array.from({ length: 109 }, (_, i) => eggPoint(breakAt(i === 108 ? 0 : (i / 108) * TAU), (i / 108) * TAU, 1.003, p).clone())), () => 0.004, 162, 4), ember));
    const seamCount = seam.geometry.index!.count;
    /* Standing on her floor (userData.standing), it has no halo: its light
       is the cracks' own, and a flat glow behind it looked unfinished there
       (Chi, 2026-12-11: 不應該有沒做好質感的漸層陰影). */
    const glow = root.userData.standing ? null : new Glow(piece, egg, 0xffb866, 0.62, [0, 0, 0.02]);
    const bits = new Motes(piece, egg, 12, new THREE.TetrahedronGeometry(0.011, 0), phys(0xdcecf8, { roughness: 0.2, clearcoat: 1 }));
    const rays = new Motes(piece, egg, 10, new THREE.OctahedronGeometry(0.008, 0), std(0xffe2a0, 0, 0.4, { emissive: 0xffd480, emissiveIntensity: 0.9 }));
    const peek = new Spring(0, 1.3, 0.5), knock = new Spring(0, 5, 0.12);
    const want = { x: 0, y: 0 };
    const skin = (cup.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>).material;
    const plain = skin.color.clone(), light = ember.emissive.clone(), tone = new THREE.Color();
    let was = false, shade = -1;
    return f => {
      const k = f.world.egg, ready = k >= 1;
      // Their colour, come through the shell from inside: a little more with every word.
      if (f.world.eggTone) tone.set(f.world.eggTone);
      const deep = f.world.eggTone ? eggShade(k) : 0;
      shade = shade < 0 ? deep : shade + (deep - shade) * (1 - Math.exp(-f.dt * 1.4));
      skin.color.copy(plain).lerp(tone, shade * 0.78);
      ember.emissive.copy(light).lerp(tone, shade * 0.4);
      // Two knocks from inside, now and then; oftener as its day comes. A finger is answered.
      const tap = f.act(1, mix(11, 3.4, k), 0.9);
      if (f.joy > 0.6 && !was) knock.v += 9;
      was = f.joy > 0.3;
      const rap = tap >= 0 ? Math.max(0, Math.sin(tap * Math.PI * 4)) * (1 - tap * 0.5) : 0;
      const shake = knock.to(0, f.dt) * 0.12 + rap * Math.sin(f.t * 46) * 0.05 * (0.5 + k);
      const breath = Math.sin(f.t * 1.5) * 0.5 + 0.5;
      piece.turn(egg, 0, Math.sin(f.t * 0.31) * 0.16, Math.sin(f.t * 0.9) * 0.035 + shake);
      piece.move(egg, 0, rap * 0.009 + Math.max(0, f.joy - 0.4) * 0.02, 0);
      piece.size(egg, 1 + breath * 0.008, 1 + breath * 0.012, 1 + breath * 0.008);
      const beat = Math.max(0, Math.sin(f.t * 2.4)) ** 6 + Math.max(0, Math.sin(f.t * 2.4 - 0.6)) ** 6 * 0.6;
      cracks.forEach(({ crack, count }, i) => {
        const long = clamp01(k * 7.2 - i);
        crack.visible = long > 0.02;
        crack.geometry.setDrawRange(0, Math.floor((count * smooth(long)) / 24) * 24);
      });
      const round = clamp01((k - 0.72) / 0.28);
      seam.visible = round > 0.01;
      seam.geometry.setDrawRange(0, Math.floor((seamCount * round) / 24) * 24);
      ember.emissiveIntensity = 0.16 + beat * 0.4 + f.night * 0.7;
      glow?.set(((0.12 + k * 0.4) * (0.35 + beat * 0.65) + f.joy * 0.4) * (0.35 + f.night * 0.65));
      // Nobody home until the last word; then the lid goes up a finger's width.
      const look = ready ? f.act(2, 5.5, 3.4) : -1;
      const open = peek.to(ready ? (look >= 0 ? hold(look, 0.18) : 0.12) + f.joy * 0.4 : 0, f.dt);
      piece.move(lid, 0, open * 0.062, 0);
      piece.turn(lid, -open * 0.2, 0, open * 0.12);
      within.visible = eyes.visible = open > 0.03;
      within.position.y = 0.0; within.scale.set(A * 0.94, B * 0.8, A * 0.94);
      gaze(f, egg, 5, want);
      const lidAt = Math.max(0.08, (1 - blink(f, 3)) * smooth((open - 0.25) / 0.35));
      eyes.position.set(want.x * 0.012, 0.062 + want.y * 0.005, 0.094);
      for (const eye of eyes.children) eye.scale.y = lidAt;
      bits.show(rap > 0.02 && k > 0.1);
      for (let i = 0; i < 12; i += 1) { const a = hash(i) * TAU; bits.set(i, Math.sin(a) * (A + tap * 0.1), 0.05 - tap * tap * 0.35 + hash(i + 2) * 0.06, Math.cos(a) * (A + tap * 0.1), bump(tap) * k, tap * 9 + i, i); }
      rays.show(ready || f.joy > 0.05);
      for (let i = 0; i < 10; i += 1) { const u = (f.t * 0.45 + i / 10) % 1, a = i * 2.4; rays.set(i, Math.sin(a) * (0.1 + u * 0.16), 0.02 + u * 0.28, Math.cos(a) * (0.1 + u * 0.16), bump(u) * Math.max(ready ? 0.9 : 0, f.joy), u * 5, i); }
    };
  });
}

/* 噴煙圈小龍: it has been practising. */
export function buildDragon(young?: Young<{ look: Animal; hornTips: THREE.Mesh[]; spade: THREE.Mesh; dragon: THREE.Group }>): THREE.Object3D {
  const JADE = 0x2a9a80;
  // Real scales on its back, soft skin on its belly, keratin horns (realism/).
  const scale = real(phys(JADE, { roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2 }), { skin: { kind: "scales" } });
  const cream = real(phys(0xffe7b0, { roughness: 0.45 }), { skin: { kind: "skin", scale: 0.06 } });
  const horn = real(phys(0xe9b04a, { roughness: 0.3, clearcoat: 0.6 }), { skin: { kind: "shell", flow: [0, 1, 0] } });
  const Y = -0.47;
  const cup = group(eggShell("cup"), freckles("cup"));
  cup.position.y = Y;
  const look = animal({ fur: JADE, pale: 0xffe7b0, ears: "none", muzzle: 0.25, nose: JADE, eye: 0.098, wet: true, wide: 1.04 });
  const hornTips: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const h = mesh(taperedTube(new THREE.CatmullRomCurve3([[0, 0, 0], [side * 0.05, 0.13, -0.04], [side * 0.02, 0.25, -0.13]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), t => 0.056 * (1 - t) + 0.006, 16, 10), horn, side * 0.23, 0.34, -0.05);
    const frill = mesh(new THREE.ConeGeometry(0.1, 0.26, 4), scale, side * 0.5, 0.04, -0.08); frill.rotation.z = -side * 1.35; frill.scale.z = 0.3;
    const nostril = mesh(new THREE.SphereGeometry(0.026, 8, 6), std(0x1d4a40, 0, 0.6), side * 0.075, -0.06, 0.665);
    look.head.add(h, frill, nostril);
    hornTips.push(h);
  }
  for (let i = 0; i < 3; i += 1) { const spine = mesh(new THREE.ConeGeometry(0.052 - i * 0.008, 0.12, 4), cream, 0, 0.46 - i * 0.11, -0.12 - i * 0.14); spine.rotation.x = -0.5 - i * 0.45; look.head.add(spine); }
  const mouth = new Mouth(look.head, [0, -0.25, 0.55], 0.1);
  const face = group(look.group); face.scale.setScalar(0.215);
  const body = mesh(new THREE.SphereGeometry(0.085, 20, 16), scale, 0, 0, -0.012); body.scale.y = 1.35;
  const belly = mesh(new THREE.SphereGeometry(0.066, 18, 14), cream, 0, -0.004, 0.03); belly.scale.y = 1.35;
  const paws = [0, 1].map(() => group(mesh(new THREE.SphereGeometry(0.024, 12, 10), scale), ...[-1, 0, 1].map(i => mesh(new THREE.ConeGeometry(0.0055, 0.018, 6), horn, i * 0.012, -0.012, 0.019))));
  paws.forEach((paw, i) => paw.position.set((i ? 1 : -1) * 0.062, 0.055, 0.112));
  const wings = [-1, 1].map(side => { const wing = new Membrane(side, 0.2, 0.15, 0.09, [222, 168, 92], [38, 104, 88]); wing.mesh.position.set(side * 0.05, 0.1, -0.06); wing.mesh.rotation.x = 0.15; wing.pose(0.85, -0.5); return wing; });
  const tail = new Tendril(scale, 0.3, t => 0.03 * (1 - t) ** 0.8 + 0.006, 20, 10);
  const spade = mesh(new THREE.ConeGeometry(0.028, 0.055, 4), cream); spade.scale.z = 0.35;
  const tailAt = group(tail.mesh, spade); tailAt.position.set(0.085, 0.04, 0.02); tailAt.rotation.set(0.1, 0, -1.9);
  const sweep = (bend: number, t: number) => { tail.pose(bend, 0.12, t, 0.05, 1, bend * 0.5); spade.position.copy(tail.tip); spade.rotation.z = -(bend * 1.5); };
  sweep(-1.1, 0);
  const UP = [0, 0.2, 0.035] as const, DOWN = [0, 0.12, 0.085] as const;
  face.position.set(...UP);
  const dragon = group(body, belly, ...wings.map(w => w.mesh), tailAt, ...paws, face);
  dragon.position.y = Y;
  young?.({ look, hornTips, spade, dragon });
  return grows(alive(group(jumpRing(0.032, 0.01, brass()), nest(Y - 0.09, 0.128, -0.03), cup, dragon), piece => {
    const snore = new Snore(piece, face, [0.45, 0.4, 0.4], 0.24);
    const rings = [0, 1, 2].map(() => piece.bring(dragon, mesh(new THREE.TorusGeometry(1, 0.17, 6, 24), phys(0xffffff, { roughness: 1, transparent: true, opacity: 0.6, depthWrite: false }))));
    const flame = new Motes(piece, dragon, 14, new THREE.SphereGeometry(0.02, 8, 6), std(0xff8a2c, 0, 0.5, { emissive: 0xff7a1c, emissiveIntensity: 0.95 }));
    const glow = new Glow(piece, dragon, 0xff9a3c, 0.4, [0, 0.16, 0.24]);
    let sneeze = -1, was = false;
    return f => {
      const k = smooth(f.awake);
      look.live(f, 4, f.awake > 0.3 ? smooth((f.awake - 0.3) / 0.4) : 0);
      if (f.joy > 0.6 && !was && sneeze < 0) sneeze = 0;
      was = f.joy > 0.3;
      if (sneeze >= 0) { sneeze += f.dt / 1.5; if (sneeze > 1) sneeze = -1; }
      const back = sneeze >= 0 && sneeze < 0.4 ? bump(sneeze / 0.8) : 0, out = sneeze >= 0.4 ? bump((sneeze - 0.4) / 0.6) : 0;
      piece.move(face, 0, (DOWN[1] - UP[1]) * (1 - k) + back * 0.012 - out * 0.016, (DOWN[2] - UP[2]) * (1 - k) - back * 0.02 + out * 0.03);
      look.head.rotation.x += -back * 0.45 + out * 0.35 + (1 - k) * 0.25;
      // Three rings, each a little larger than the last. The middle one is the good one.
      const smoke = sneeze < 0 && f.awake > 0.6 ? f.act(2, 7.5, 4.2) : -1;
      mouth.set(Math.max(out, smoke >= 0 && smoke < 0.4 ? 0.35 + Math.sin(f.t * 9) * 0.1 : 0, clamp01(f.say * 2)));
      rings.forEach((ring, i) => {
        const u = smoke >= 0 ? clamp01(smoke * 1.7 - i * 0.2) : 0, on = u > 0 && u < 1;
        ring.visible = on;
        if (!on) return;
        const s = 0.012 + u * (0.045 + i * 0.008);
        ring.scale.set(s, s * (1 + Math.sin(f.t * 5 + i) * 0.08), s * (1 - u * 0.4));
        ring.position.set(Math.sin(u * 3 + i) * 0.02, 0.15 + u * u * 0.2, 0.18 + u * 0.1);
        (ring.material as THREE.MeshStandardMaterial).opacity = 0.62 * (1 - smooth((u - 0.45) / 0.55));
      });
      flame.show(out > 0.01);
      for (let i = 0; i < 14; i += 1) { const u = ((sneeze - 0.4) * 3.2 + hash(i)) % 1, a = hash(i + 3) * TAU; flame.set(i, Math.cos(a) * u * 0.03, 0.145 - u * 0.015 + Math.sin(a) * u * 0.03, 0.18 + u * 0.17, bump(u) * out * (1.5 - u * 0.6)); }
      glow.set(out * 0.9);
      const flap = f.act(5, 6.5, 1.6);
      const flying = Math.max(flap >= 0 ? hold(flap, 0.2) * f.awake : 0, f.joy);
      wings.forEach(wing => wing.pose(mix(0.35, 0.85, Math.max(k * 0.9, flying)), -0.5 + Math.sin(f.t * 1.4) * 0.1 + Math.sin(f.t * 19) * 0.5 * flying));
      piece.move(dragon, 0, flying * (0.018 + Math.abs(Math.sin(f.t * 9.5)) * 0.016), 0);
      sweep(-1.1 + Math.sin(f.c * 0.9) * 0.4 + f.joy * Math.sin(f.t * 14) * 0.4, f.c * 1.6);
      paws.forEach((paw, i) => piece.turn(paw, Math.max(0, Math.sin(f.c * 1.3 + i * 2)) * 0.4, 0, 0));
      piece.size(body, 1 + Math.sin(f.t * 1.8) * 0.03);
      snore.update(f);
    };
  }), {
    keep(stage) {
      look.head.add(put(bell(0x3d6fd6), 0, -0.5, 0.36, 0.62));
      if (stage > 1) look.head.add(put(crown(0xe0405a), 0, 0.42, 0.06, 0.52, 0.12));
    },
  });
}

/* 餘燼小鳳凰: frighten it and it goes up in smoke. It does not mind in the least. */
export function buildPhoenix(young?: Young<{ chick: THREE.Group; look: Animal; face: BirdHead; crest: Tail[]; tail: Tail[]; flames: THREE.MeshStandardMaterial }>): THREE.Object3D {
  // The same bird its later forms are (souls/phoenixLook.ts), all head: small feathers, its crest and tail of flame.
  const grown = young ? 1 : 0, dress = coatOf({ scale: 0.048, lit: 0.42 }), flames = quillsOf(0.5);
  const face = phoenixHead(grown, dress), { look } = face;
  look.group.scale.setScalar(0.43);
  look.group.position.set(0, 0.065, 0.01);
  const body = [
    ball(dress(COAT.main), [0, -0.075, -0.015], [0.168, 0.15, 0.165]),
    ball(dress(COAT.throat), [0, -0.07, 0.06], [0.125, 0.125, 0.105]),
    // Its rump, drawn out to where its tail is set.
    tube(dress(COAT.main), [[0, -0.07, -0.08], [0, -0.03, -0.17], [0, 0.005, -0.215]], [0.12, 0.075, 0.03], 6, 7),
  ];
  const crest = crestOf(look.head, face.crown, flames, { count: 5, long: grown ? 0.62 : 0.46, wide: grown ? 0.15 : 0.17, fan: 0.26, lean: -0.3 });
  const tail = [-2, -1, 0, 1, 2].map(i => trail(group(), flames, { length: (0.42 - Math.abs(i) * 0.045) * (grown ? 1.1 : 1), width: 0.078, stops: FLAME, point: 0.75, seed: i + 9, segments: 10 }, [i * 0.02, -0.005 - Math.abs(i) * 0.008, -0.2 - Math.abs(i) * 0.006], -i * 0.36 + 0.1, i * 0.18, i * 1.3, { lean: -0.42, wave: 0.06 }));
  const wings = ([-1, 1] as const).map(side => {
    const wing = foldedWing({ span: 0.2, side, quills: flames, flight: FLAME, coverts: COVERT, coat: dress(COAT.main), hand: 4, arm: 5 });
    // Folded down its flank, its feathers to the back.
    wing.rotation.set(0, side * (Math.PI / 2 - 0.32), 0);
    const w = group(wing);
    w.position.set(side * 0.148, -0.025, 0.055);
    return w;
  });
  const chick = group(look.group, ...body, ...tail.map(one => one.root), ...wings);
  chick.position.set(0, 0.385, 0.02);
  // It kept the bottom of its egg to sit in.
  const S = 1.75;
  const cup = group(eggShell("cup", S), freckles("cup", S));
  cup.position.set(0, 0.225, 0); cup.scale.set(1.05, 0.72, 1.05);
  const ash = std(0x57505c, 0, 1), cinder = std(0x9a2f12, 0, 0.8, { emissive: 0xff5a1c, emissiveIntensity: 0.6 });
  const coals = bake(group(...Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, r = Math.sqrt(i / 22) * 0.175; const coal = mesh(new THREE.DodecahedronGeometry(0.022 + hash(i) * 0.016, 0), i % 3 ? ash : cinder, Math.sin(a) * r, 0.2 + hash(i + 4) * 0.012, Math.cos(a) * r); coal.rotation.set(i, i * 2, 0); return coal; })));
  const roost = group(cup, coals, chick);
  roost.scale.setScalar(1.3);
  roost.position.y = -0.03;
  young?.({ chick, look, face, crest, tail, flames });
  finerSkin(chick);
  return grows(alive(group(tubeClamp(brass(), 0.02), roost), piece => {
    const embers = new Motes(piece, chick, 18, new THREE.OctahedronGeometry(0.009, 0), std(0xffb23c, 0, 0.4, { emissive: 0xff8a1c, emissiveIntensity: 1 }));
    const smoke = new Puffs(piece, cup.parent!, 7, 0x6f6a78, 0.3);
    const glow = new Glow(piece, chick, 0xff8a2c, 0.95, [0, 0.02, 0]);
    const flash = new Glow(piece, chick, 0xfff0b0, 1.2, [0, 0, 0.1]);
    const hot = flames.emissiveIntensity;
    piece.whenStill(() => { flames.emissiveIntensity = hot; });
    let life = -1, was = false;
    return f => {
      if (f.joy > 0.6 && !was && life < 0) life = 0;
      was = f.joy > 0.3;
      if (life >= 0) { life += f.dt / 2.8; if (life > 1) life = -1; }
      // Blazes up, is ash, and is a chick again, a little surprised at itself.
      const burn = life >= 0 && life < 0.22 ? smooth(life / 0.22) : 0;
      const here = life < 0 ? 1 : life < 0.22 ? 1 + burn * 0.12 : life < 0.3 ? 1.12 * (1 - smooth((life - 0.22) / 0.08)) : life < 0.6 ? 0 : reborn(clamp01((life - 0.6) / 0.3));
      piece.size(chick, Math.max(0.001, here));
      const k = smooth(f.awake);
      piece.move(chick, Math.sin(f.c * 0.7) * 0.008, -(1 - k) * 0.05 + Math.abs(Math.sin(f.t * 7)) * f.joy * 0.04, 0);
      // Its head looks about, its eyes blink and shut (souls/creatures.ts); its body leans after it.
      look.live(f, 9, f.awake > 0.2 ? smooth((f.awake - 0.2) / 0.5) : 0);
      look.head.rotation.x += (1 - k) * 0.3;
      look.head.rotation.z += Math.sin(Math.floor(f.c * 0.9)) * 0.12 * k;
      piece.turn(chick, (1 - k) * 0.06, look.head.rotation.y * 0.3, 0);
      const cheep = f.act(3, 5, 1.1), say = Math.max(cheep >= 0 ? Math.max(0, Math.sin(cheep * Math.PI * 5)) * f.awake : 0, clamp01(f.say * 2));
      piece.turn(face.lower, say * 0.42, 0, 0);
      const heat = f.t * (2.2 + f.joy * 5 + f.world.study * 1.2);
      crest.forEach((one, i) => one.tail.pose(one.bend + Math.sin(f.c * 0.8) * 0.1, one.wave + 0.04 + f.joy * 0.2, heat + i * 1.1, 0.12, 0.84 + k * 0.16 + Math.sin(f.t * 6 + i * 2) * 0.04 + burn * 0.7));
      tail.forEach((one, i) => one.tail.pose(one.bend * (1 + f.joy * 0.8) + Math.sin(f.c * 0.6) * 0.12, one.wave + 0.06 + f.joy * 0.16, heat * 0.8 + i * 1.3, 0.16, 0.94 + Math.sin(f.t * 5 + i) * 0.04 + f.world.study * 0.12 + burn * 0.5));
      const flutter = f.act(6, 7, 1.3), beat = Math.max(flutter >= 0 ? hold(flutter, 0.2) * f.awake : 0, f.joy);
      wings.forEach((wing, i) => piece.turn(wing, 0, 0, (i ? 1 : -1) * beat * (0.75 + Math.sin(f.t * 34) * 0.45)));
      flames.emissiveIntensity = hot + Math.sin(f.t * 9) * 0.08 + Math.sin(f.t * 14.3) * 0.06 + burn;
      embers.show();
      for (let i = 0; i < 18; i += 1) { const u = (f.t * (0.28 + hash(i) * 0.2) + hash(i + 2)) % 1, a = hash(i + 5) * TAU; embers.set(i, Math.sin(a) * 0.14 + Math.sin(f.t * 2 + i) * 0.03, 0.1 + u * 0.5, Math.cos(a) * 0.1 - 0.05, bump(u) * (0.35 + f.awake * 0.4 + burn * 2) * (0.5 + hash(i + 8)), f.t * 3, i); }
      for (let i = 0; i < 7; i += 1) smoke.set(i, life >= 0.24 ? clamp01((life - 0.24) * 1.7 - i * 0.05) || -1 : -1, Math.sin(i * 2.1) * 0.12, 0.34 + (life - 0.24) * 0.5 + i * 0.03, 0.12, 0.42, 1.6);
      glow.set(0.2 + f.night * 0.35 + Math.sin(f.t * 7) * 0.04 + burn * 0.8);
      flash.set(burn * 1.2 + (life > 0.55 && life < 0.75 ? bump((life - 0.55) / 0.2) * 0.9 : 0));
    };
  }), {
    size: [roost],
    keep(stage) {
      chick.add(put(bow(0x2a5bd7), 0, -0.105, 0.2, 0.2, -0.15));
      if (stage > 1) chick.add(put(crown(0x53c7f0), 0, 0.22, 0.045, 0.2, 0.2));
    },
  });
}
/** Back with a bounce. */
const reborn = (k: number) => k <= 0 ? 0 : 1 + Math.exp(-k * 5) * -Math.cos(k * 14);

/* 星空小鯨魚: the sky is in it; it only came up for air. */
export function buildStarWhale(young?: Young<{ whale: THREE.Group; flukes: THREE.Group; fins: THREE.Group[]; onHide: (k: number, a: number) => [number, number, number] }>): THREE.Object3D {
  const silver = std(0xdfe6ee, 0.9, 0.2);
  // A whale's wet, smooth hide (realism/).
  const hide = real(mapped(phys(0xffffff, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 }), along([[0, 0x13236b], [0.4, 0x22418f], [0.62, 0x3b6fc4], [0.7, 0xdfeaff], [1, 0xf6f9ff]])), { skin: { kind: "wet", scale: 0.12 } });
  const navy = real(phys(0x1c357f, { roughness: 0.22, clearcoat: 1 }), { skin: { kind: "wet", scale: 0.12 } });
  // Nose toward -X; its back is dark and its belly pale, by how high each point is.
  const trunk = mesh(taperedTube(new THREE.CatmullRomCurve3([[-0.2, 0, 0], [-0.1, 0.006, 0], [0.04, 0.0, 0], [0.16, 0.03, 0], [0.25, 0.085, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), t => 0.118 * Math.sqrt(Math.max(0.0005, 1 - Math.max(0, (0.3 - t) / 0.3) ** 2.4)) * (1 - smooth((t - 0.34) / 0.66) * 0.83), 60, 28), hide);
  const at = trunk.geometry.attributes.position, uv = trunk.geometry.attributes.uv, nor = trunk.geometry.attributes.normal;
  for (let i = 0; i < at.count; i += 1) uv.setXY(i, 0.5, 0.5 - nor.getY(i) * 0.5);
  const fluke = (side: number) => { const f = mesh(new THREE.SphereGeometry(0.075, 18, 10), navy, 0.035, 0, side * 0.05); f.scale.set(0.62, 0.16, 1.05); f.rotation.y = side * 0.6; return f; };
  const flukes = group(fluke(-1), fluke(1)); flukes.position.set(0.25, 0.087, 0); flukes.rotation.z = 0.35;
  const fins = [-1, 1].map(side => { const blade = mesh(new THREE.SphereGeometry(0.07, 16, 10), navy, 0.02, 0, side * 0.055); blade.scale.set(0.5, 0.15, 1.05); blade.rotation.y = side * -0.45; const fin = group(blade); fin.position.set(-0.05, -0.052, side * 0.085); fin.rotation.x = side * 0.55; return fin; });
  const eyes = [-1, 1].map(side => { const eye = group(mesh(new THREE.SphereGeometry(0.0165, 14, 10), std(0x07080c, 0.1, 0.08)), mesh(new THREE.SphereGeometry(0.0055, 8, 6), std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.9 }), -0.004, 0.006, side * 0.013)); eye.position.set(-0.137, -0.012, side * 0.1); return eye; });
  /** A point on its side: `k` nose to tail, `a` round from its back. */
  const onHide = (k: number, a: number): [number, number, number] => {
    const n = Math.round(k * 60) * 29, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let j = 0; j < 28; j += 1) c.add(v.fromBufferAttribute(at as THREE.BufferAttribute, n + j));
    c.divideScalar(28);
    const r = v.fromBufferAttribute(at as THREE.BufferAttribute, n).distanceTo(c) * 1.008;
    return [c.x, c.y + Math.cos(a) * r, Math.sin(a) * r];
  };
  const grin = std(0x16285e, 0, 0.6);
  const smile = [-1, 1].map(side => rod([[0.034, 1.78], [0.05, 1.9], [0.084, 1.96], [0.134, 1.9], [0.167, 1.74]].map(([k, a]) => onHide(k, side * a)), 0.0032, grin));
  const cheeks = [-1, 1].map(side => { const c = mesh(new THREE.SphereGeometry(0.014, 10, 8), phys(0xffa7c4, { roughness: 0.6 }), -0.107, -0.034, side * 0.106); c.scale.set(1.2, 0.7, 0.4); return c; });
  // The sky's own: constellations, down its back.
  const lit = std(0xffffff, 0, 0.4, { emissive: 0xfff4cf, emissiveIntensity: 0.95 });
  const sky = Array.from({ length: 34 }, (_, i) => onHide(0.12 + hash(i * 3) * 0.75, (hash(i * 3 + 1) - 0.5) * 2.5));
  const stars = bake(group(...sky.map((star, i) => mesh(new THREE.OctahedronGeometry(i % 6 ? 0.0032 + hash(i) * 0.002 : 0.0075, 0), lit, ...star))));
  // A bit of shell for a hat.
  const hat = group(eggShell("lid", 0.5), freckles("lid", 0.5)); hat.position.set(-0.112, 0.067, 0); hat.rotation.z = 0.2;
  const whale = group(trunk, flukes, ...fins, ...eyes, ...smile, ...cheeks, stars, hat);
  whale.position.set(0, -0.36, 0.03); whale.rotation.y = 0.3; whale.scale.setScalar(1.12);
  young?.({ whale, flukes, fins, onHide });
  const sickle = new THREE.Shape(); sickle.absarc(0, 0, 0.034, 0.75, TAU - 0.75, false); sickle.absarc(0.0178, 0, 0.0242, TAU - 1.27, 1.27, true);
  const moon = mesh(new THREE.ExtrudeGeometry(sickle, { depth: 0.007, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 24 }), std(0xffe3a0, 0.3, 0.3, { emissive: 0xffd98a, emissiveIntensity: 0.35 }), 0.004, -0.068, 0.006);
  const line = mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.16, 6), silver, 0, -0.18, 0.012);
  return grows(alive(group(jumpRing(0.028, 0.009, silver), moon, line, whale), piece => {
    const spout = new Motes(piece, whale, 20, new THREE.OctahedronGeometry(0.0095, 0), std(0xfff2c0, 0, 0.4, { emissive: 0xffe9a8, emissiveIntensity: 0.95 }));
    const twinkle = new Motes(piece, whale, 10, new THREE.OctahedronGeometry(0.011, 0), lit);
    const glow = new Glow(piece, whale, 0x7fa8ff, 0.7);
    const calf = new Spring(0, 0.9, 0.5);
    const want = { x: 0, y: 0 };
    let blow = -1, was = false;
    return f => {
      if (f.joy > 0.6 && !was) blow = 0;
      was = f.joy > 0.3;
      const own = blow < 0 && f.awake > 0.6 ? f.act(2, 12, 2.6) : -1;
      if (blow >= 0) { blow += f.dt / 2; if (blow > 1) blow = -1; }
      const jet = blow >= 0 ? blow : own;
      const swim = f.t * mix(0.9, 1.9, f.awake) * (1 + f.joy * 0.7);
      const dive = calf.to(Math.sin(f.c * 0.5) * 0.2 + f.joy * -0.35, f.dt);
      piece.move(whale, Math.sin(f.c * 0.33) * 0.035, Math.sin(swim * 0.7) * 0.014, 0);
      piece.turn(whale, Math.sin(f.c * 0.41) * 0.14, Math.sin(f.c * 0.29) * 0.4, dive);
      // Its tail is what moves it: up, and slowly down.
      piece.turn(flukes, 0, 0, Math.sin(swim * 1.6) * 0.5);
      fins.forEach((fin, i) => piece.turn(fin, (i ? 1 : -1) * (Math.sin(swim * 0.8 - 0.8) * 0.4 + f.joy * 0.5), 0, 0));
      piece.size(trunk, 1, 1 + Math.sin(swim * 0.8) * 0.025, 1 + Math.sin(swim * 0.8) * 0.02);
      gaze(f, whale, 4, want);
      const lid = Math.max(0.1, (1 - blink(f, 7)) * smooth((f.awake - 0.15) / 0.5));
      eyes.forEach(eye => { eye.scale.y = lid; eye.rotation.set(want.y * 0.2, want.x * 0.3, 0); });
      piece.turn(hat, 0, 0, Math.sin(f.t * 1.3) * 0.05 + (jet >= 0 && jet < 0.3 ? bump(jet / 0.3) * 0.5 : 0));
      lit.emissiveIntensity = 0.75 + Math.sin(f.t * 2.1) * 0.2 + f.night * 0.4;
      twinkle.show();
      for (let i = 0; i < 10; i += 1) { const [x, y, z] = sky[i * 3], u = Math.max(0, Math.sin(f.t * (0.7 + hash(i) * 0.8) + i * 2)) ** 8; twinkle.set(i, x, y + 0.004, z * 1.03, u, 0, 0, f.t); }
      spout.show(jet >= 0);
      for (let i = 0; i < 20; i += 1) { const u = clamp01(jet * 1.5 - hash(i) * 0.35), a = hash(i + 2) * TAU, r = u * (0.05 + hash(i + 4) * 0.09); spout.set(i, -0.06 + Math.cos(a) * r, 0.12 + u * 0.42 - u * u * 0.34, Math.sin(a) * r, bump(u) * (0.6 + hash(i + 6) * 0.8), f.t * 4, i); }
      glow.set(0.12 + f.night * 0.4 + f.world.study * 0.12 + f.joy * 0.4);
      moon.rotation.z = Math.sin(f.t * 0.6) * 0.12;
    };
  }), {
    keep(stage) {
      flukes.add(put(bow(0xff8fb3), -0.05, 0.02, 0, 0.13, 0, Math.PI / 2, 0));
      if (stage < 2) return;
      const ring = put(starRing(0.2, 16, 0.0105), -0.01, 0, 0, 1, 0.35, 0, 0.12);
      whale.add(ring);
      return f => { ring.rotation.y = f.t * 0.5; };
    },
  });
}

/* 雲朵小羊: it makes its own weather, which is whatever yours is. */
export function buildCloudLamb(young?: Young<{ look: Animal; horns: THREE.Mesh[]; fleece: THREE.Group; lamb: THREE.Group }>): THREE.Object3D {
  // Fleece, not fur: short, curled and thick, darker deep down (realism/).
  const fleece_ = { fur: { length: 0.07, spacing: 0.3, thickness: 0.8, curl: 1, clump: 0.35, lean: 0.4, root: 0.5 } };
  const wool = real(furred(0xf4f8ff), fleece_), shade = real(furred(0xd3e0f2), fleece_);
  const look = animal({ fur: 0x4b4660, pale: 0x6b6482, ears: "none", muzzle: 0.17, nose: 0xf0a6b6, eye: 0.09, iris: undefined });
  look.head.scale.set(0.86, 1.02, 0.9);
  const horns: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.16, 14, 10), furred(0x4b4660), side * 0.56, 0.06, -0.05); ear.scale.set(1.15, 0.5, 0.35); ear.rotation.z = side * -0.35; look.head.add(ear); look.ears.push(ear);
    const horn = mesh(taperedTube(new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => { const a = i * 0.5; const r = 0.13 * (1 - i * 0.05); return new THREE.Vector3(side * (0.36 + Math.sin(a) * r + i * 0.004), 0.32 + Math.cos(a) * r, 0.02 + i * 0.014); })), t => 0.056 * (1 - t) + 0.01, 30, 10), phys(0xf6dfb4, { roughness: 0.4 })); look.head.add(horn); horns.push(horn);
    
  }
  look.head.add(bake(group(...[[0, 0.42, 0.12, 0.24], [-0.22, 0.38, 0.06, 0.19], [0.22, 0.38, 0.06, 0.19], [0, 0.36, 0.3, 0.17], [0, 0.56, 0.02, 0.17]].map(([x, y, z, r]) => mesh(new THREE.SphereGeometry(r, 16, 12), wool, x, y, z)))));
  const face = group(look.group); face.scale.setScalar(0.27); face.position.set(-0.13, 0.12, 0.2);
  const fleece = group(...([[0.04, 0.06, 0.06, 0.15], [0.16, 0.08, 0.05, 0.13], [0.1, 0.17, 0.03, 0.12], [-0.04, 0.12, 0.05, 0.11], [0.22, 0.0, 0.05, 0.1], [0.02, -0.02, 0.1, 0.11], [0.14, -0.02, 0.12, 0.11], [0.2, 0.15, 0.02, 0.09]] as const).map(([x, y, z, r]) => mesh(new THREE.SphereGeometry(r, 16, 11), wool, x, y, z)));
  const tail = mesh(new THREE.SphereGeometry(0.055, 14, 10), wool, 0.315, 0.06, 0.05);
  const legs = [[-0.04, 0.17], [0.05, 0.19], [0.14, 0.17], [0.21, 0.13]].map(([x, z]) => { const leg = group(mesh(new THREE.CapsuleGeometry(0.021, 0.07, 5, 10), furred(0x4b4660), 0, -0.05, 0)); leg.position.set(x, -0.07, z); return leg; });
  const lamb = group(fleece, tail, ...legs, face);
  young?.({ look, horns, fleece, lamb });
  // What it stands on, of the same stuff.
  const cloudStuff = phys(0xffffff, { roughness: 0.95, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xdfeaff) });
  const cloud = group(...([[-0.22, -0.22, 0.09, 0.1], [-0.1, -0.2, 0.12, 0.13], [0.04, -0.21, 0.13, 0.135], [0.17, -0.2, 0.11, 0.125], [0.28, -0.22, 0.08, 0.095], [-0.02, -0.27, 0.11, 0.11], [0.12, -0.27, 0.1, 0.11]] as const).map(([x, y, z, r], i) => { const puff = mesh(new THREE.SphereGeometry(r, 16, 11), i > 4 ? shade : cloudStuff, x, y, z); puff.scale.y = 0.72; return puff; }));
  const cup = group(eggShell("cup", 0.62), freckles("cup", 0.62)); cup.position.set(0.27, -0.12, 0.2); cup.rotation.set(0.35, 0, -0.5);
  return grows(alive(group(cloud, lamb, cup), piece => {
    const root = cloud.parent!;
    const rain = new Motes(piece, root, 16, new THREE.SphereGeometry(0.008, 8, 6), phys(0x7fc4f2, { roughness: 0.05, clearcoat: 1 }));
    const snow = new Motes(piece, root, 14, new THREE.OctahedronGeometry(0.0105, 0), phys(0xffffff, { roughness: 0.4 }));
    const tufts = new Motes(piece, root, 10, new THREE.SphereGeometry(0.022, 9, 7), wool);
    const warm = std(0xffc94a, 0, 0.5, { emissive: 0xffb02c, emissiveIntensity: 0.45 });
    const sun = piece.bring(root, bake(group(mesh(new THREE.SphereGeometry(0.062, 20, 14), warm), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU; const ray = mesh(new THREE.CapsuleGeometry(0.007, 0.024, 4, 8), warm, Math.cos(a) * 0.093, Math.sin(a) * 0.093, 0); ray.rotation.z = a - Math.PI / 2; return ray; }))));
    const stars = new Motes(piece, root, 7, new THREE.OctahedronGeometry(0.012, 0), std(0xfff3c4, 0, 0.4, { emissive: 0xffe9a8, emissiveIntensity: 0.95 }));
    const snore = new Snore(piece, root, [0.0, 0.32, 0.3], 0.075);
    const mood = new THREE.Color(), calm = cloudStuff.color.clone(), storm = new THREE.Color(0x93a3b8);
    piece.whenStill(() => cloudStuff.color.copy(calm));
    return f => {
      const k = smooth(f.awake), wet = f.world.rain, cold = f.world.snow;
      look.live(f, 6, f.awake > 0.3 ? smooth((f.awake - 0.3) / 0.4) : 0);
      // It walks on it as you would on a bed.
      const spring = f.act(1, 7, 2.4), jump = Math.max(spring >= 0 ? Math.abs(Math.sin(spring * Math.PI * 3)) * (1 - spring * 0.4) * k : 0, f.joy * Math.abs(Math.sin(f.t * 8)));
      piece.move(lamb, Math.sin(f.c * 0.4) * 0.02, jump * 0.085 - (1 - k) * 0.045, 0);
      piece.move(cup, 0, -jump * 0.01, 0);
      piece.size(cloud, 1 + (1 - jump) * 0.02, 1 - (1 - jump) * 0.03 + Math.sin(f.t * 1.2) * 0.03, 1);
      cloud.children.forEach((puff, i) => piece.move(puff, 0, Math.sin(f.t * 0.9 + i * 1.3) * 0.006, 0));
      legs.forEach((leg, i) => piece.turn(leg, (1 - k) * 1.2, 0, Math.sin(f.t * 9 + i * 2) * 0.35 * jump));
      const shake = f.joy * Math.sin(f.t * 30) * 0.1;
      piece.turn(fleece, shake * 0.4, 0, shake * 0.3);
      fleece.children.forEach((puff, i) => piece.size(puff, 1 + Math.sin(f.t * 1.6 + i) * 0.018 + f.joy * 0.05));
      piece.turn(face, (1 - k) * 0.35, 0, (1 - k) * 0.22 + Math.sin(f.c * 0.6) * 0.05 + shake * 0.5);
      piece.move(face, 0, -(1 - k) * 0.05, 0);
      piece.move(tail, Math.sin(f.t * 16) * 0.012 * Math.max(f.joy, spring >= 0 ? 1 : 0), 0, 0);
      cloudStuff.color.lerp(mood.copy(calm).lerp(storm, wet * 0.75), 1 - Math.exp(-f.dt * 2));
      rain.show(wet > 0.04);
      for (let i = 0; i < 16; i += 1) { const u = (f.t * 1.1 + hash(i)) % 1; rain.set(i, -0.24 + (i / 15) * 0.54, -0.32 - u * 0.26, 0.1 + (hash(i + 3) - 0.5) * 0.08, 1, 0, 0, 0, 0, 1); const on = (1 - smooth((u - 0.7) / 0.3)) * wet; rain.set(i, -0.24 + (i / 15) * 0.54, -0.31 - u * u * 0.28, 0.1 + (hash(i + 3) - 0.5) * 0.08, on, 0, 0, 0, on * 1.9, on); }
      snow.show(cold > 0.04);
      for (let i = 0; i < 14; i += 1) { const u = (f.t * 0.24 + hash(i)) % 1; snow.set(i, -0.24 + (i / 13) * 0.54 + Math.sin(f.t + i * 2) * 0.03, -0.31 - u * 0.28, 0.12, bump(u) * cold * 1.2, f.t * 2, i); }
      // Clear: the sun comes up behind it, or the stars do.
      const fair = 1 - Math.max(wet, cold), day = f.world.hour > 5.5 && f.world.hour < 18.5 && f.night < 0.5 ? 1 : 0;
      sun.visible = fair * day > 0.05;
      sun.position.set(0.275, 0.3 + Math.sin(f.t * 0.7) * 0.01, 0.02); sun.scale.setScalar(Math.max(0.01, fair * day)); sun.rotation.z = f.t * 0.35;
      stars.show(day < 0.5 && fair > 0.1);
      for (let i = 0; i < 7; i += 1) stars.set(i, -0.3 + i * 0.105, 0.34 + Math.sin(i * 2.3) * 0.07, -0.02, fair * (1 - day) * (0.5 + 0.5 * Math.sin(f.t * 1.5 + i * 2)), 0, 0, f.t * 0.4 + i);
      tufts.show(f.joy > 0.02);
      for (let i = 0; i < 10; i += 1) { const a = hash(i) * TAU, u = 1 - f.joy; tufts.set(i, 0.08 + Math.cos(a) * (0.16 + u * 0.22), 0.08 + Math.sin(a) * (0.14 + u * 0.16) + u * 0.1, 0.16, f.joy * (0.5 + hash(i + 3))); }
      snore.update(f);
    };
  }), {
    keep(stage) {
      look.head.add(put(bell(0xf2b33d), 0, -0.47, 0.36, 0.58));
      if (stage > 1) look.head.add(put(wreath(0.36, [0xff9fb8, 0xffd25a, 0xa9d8ff], 0.2, 9), 0, 0.5, 0.1, 1, 0.22));
    },
  });
}

/* 開花小鹿: a word for every blossom. (Made finer, Chi, 2026-12-15: souls/deerShape.ts.) */
export function buildForestFawn(young?: Young<{ look: Animal; front: (x: number, y: number) => number; tines: Tine[]; blooms: THREE.Object3D[]; pendant: THREE.Group; R: number; petals: THREE.Material; green: THREE.Material; metal: THREE.Material }>): THREE.Object3D {
  const gold = brass(), metal = jewelGold(0xe2ac52), bark = wood({ dust: 0.05, lit: 0.75 }), green = jade({ gilded: 0.3 }), petalOf = petalSkin();
  const R = 0.2, pendant = group();
  pendant.position.set(0, -0.36, 0.09);
  // Its hoop: two twigs of cherry wound about each other.
  const twine = (turn: number, r: number, wide: number) => bough(Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + turn * 0.1 + (i / 24) * TAU * 1.02, w = a * 7 + turn * Math.PI, far = R + Math.cos(w) * wide; return [Math.cos(a) * far, Math.sin(a) * far, Math.sin(w) * wide] as const; }), r, bark, { segments: 44, around: 5, tip: 0.62, old: 0x6a3018, young: 0xa8552e });
  const hoop = bake(group(twine(0, 0.0105, 0.0055), twine(1, 0.0078, 0.0085)));
  const leaves = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * TAU + 0.22, side = i % 2 ? 1 : -1, one = sprig(0.058 + hash(i) * 0.016, green, i), held = group(one); held.position.set(Math.cos(a) * (R + side * 0.008), Math.sin(a) * (R + side * 0.008), 0.01); held.rotation.set(0.3 * side, 0.3, a - Math.PI / 2 - side * 0.75 + (side < 0 ? 0 : Math.PI * 0.12)); return held; });
  // Three buds open on it already.
  const opened = bake(group(...([[2.5, 0.03], [2.82, 0.021], [0.5, 0.025]] as const).map(([a, r], i) => { const one = sakura(r, petalOf, metal, { seed: i }); one.position.set(Math.cos(a) * R, Math.sin(a) * R, 0.018); one.rotation.set(-0.2, 0.2, i); return one; })));

  const coat = DEER, fur = fox(coat.fur, 0.5), pale = fox(coat.pale, 0.6), shin = fox(coat.leg, 0.3);
  const made = deerHeadShape({ coat, eyes: DEER_EYES[young ? 1 : 0], grown: young ? 0.35 : 0, ears: young ? 0.52 : 0.5 }), { look } = made;
  const horned = antlers(young ? 1 : 0, young ? 0.82 : 0.6, bark, young ? 0.036 : 0.033, { young: 0xb0623a });
  look.head.add(horned.wood);
  // A bud on each tine; its words open them.
  if (!young) look.head.add(bake(group(...horned.tines.map(({ tip }, i) => { const one = sakura(0.042, petalOf, metal, { open: 0.12, seed: i }); one.position.set(...tip); one.rotation.set(-0.9, (i % 2 ? 1 : -1) * 0.4, i); return one; }))));
  const face = group(look.group); face.scale.setScalar(0.205); face.position.set(0, -0.03, 0.05);
  // Sitting on the hoop's foot: its chest white, plum blossoms on its haunches.
  const torso = [tube(fur, [[0, -0.07, 0.012], [0, -0.115, 0.0], [0, -0.165, -0.018]], [0.044, 0.058, 0.064], 8), ...[-1, 1].map(side => ball(fur, [side * 0.07, -0.162, -0.004], [0.04, 0.046, 0.058]))];
  const spotAt = onFront(torso);
  const spots = ([[0.072, -0.135, 0.0085], [0.092, -0.152, 0.0075], [0.066, -0.16, 0.0075], [0.084, -0.176, 0.0065]] as const).flatMap(([x, y, r]) => [-1, 1].map(side => { const { at, out } = spotAt(side * x, y); return dapple(pale, at, out, r); }));
  const chest = group(...torso, ball(pale, [0, -0.11, 0.034], [0.034, 0.05, 0.032]), ball(pale, [0, -0.15, 0.03], [0.03, 0.036, 0.03]), ...spots);
  const hooves = [-1, 1].map(side => {
    const foot = hoof(0.0135, horn(), young ? metal : undefined); foot.position.y = -0.072;
    const leg = group(tube(fur, [[0, 0.004, -0.004], [0, -0.028, 0.002]], [0.021, 0.0145], 5), tube(shin, [[0, -0.026, 0.002], [0, -0.048, 0.001], [0, -0.056, 0]], [0.0145, 0.0112, 0.012], 6), foot);
    leg.position.set(side * 0.03, -0.122, 0.048);
    return leg;
  });
  const hind = [-1, 1].map(side => { const foot = hoof(0.0128, horn(), young ? metal : undefined); foot.position.set(side * 0.088, -0.195, 0.05); foot.rotation.y = side * 0.3; return group(tube(shin, [[side * 0.078, -0.186, 0.0], [side * 0.087, -0.178, 0.048]], [0.018, 0.0125], 5), foot); });
  const scut = ball(pale, [-0.096, -0.142, -0.05], [0.022, 0.027, 0.022]);
  const fawn = finerSkin(group(chest, ...hooves, ...hind, scut, face));
  const cup = group(eggShell("cup", 0.5), freckles("cup", 0.5)); cup.position.set(0.15, -0.15, 0.02); cup.rotation.z = -0.55;
  const bail = mesh(new THREE.TorusGeometry(0.026, 0.008, 8, 20), gold, 0, R + 0.028, 0);
  pendant.add(hoop, ...leaves, opened, fawn, cup, bail);
  const kept: THREE.Object3D[] = [];
  young?.({ look, front: made.face, tines: horned.tines, blooms: kept, pendant, R, petals: petalOf, green, metal });
  return grows(alive(group(fineChain(gold), pendant), piece => {
    // (The next form's are its own, on it from the first: `kept`.)
    const blooms = (kept.length ? kept : horned.tines.map(({ tip }, i) => { const one = piece.bring(look.head, sakura(0.1, petalOf, metal, { seed: i + 3 })); one.position.set(tip[0], tip[1], tip[2] + 0.03); return one; })).map(one => ({ one, spring: new Spring(kept.length ? 1 : 0, 1.6, 0.42) }));
    const petals = new Motes(piece, pendant, 10, sakuraPetal(0.02, petalOf).geometry, petalOf);
    const snore = new Snore(piece, face, [0.5, 0.4, 0.5], 0.24);
    const breeze = new Glow(piece, pendant, 0xffe0a0, 0.5);
    return f => {
      const k = smooth(f.awake);
      look.live(f, 12, f.awake > 0.3 ? smooth((f.awake - 0.3) / 0.4) : 0);
      piece.move(face, 0, -(1 - k) * 0.045 + f.joy * 0.012, (1 - k) * 0.012);
      look.head.rotation.x += (1 - k) * 0.3;
      look.head.rotation.z += Math.sin(f.c * 0.5) * 0.06 + (1 - k) * 0.16;
      look.ears.forEach((ear, i) => { const flick = f.act(3 + i * 4, 4.5 + i, 0.5); ear.rotation.z = (i ? 1 : -1) * (-(1 - k) * 0.42 + (flick >= 0 ? Math.sin(flick * Math.PI * 4) * 0.3 * k : 0) + f.joy * 0.3); });
      // Two are always out; the day's words open the rest. A finger opens them all.
      const open = 2 + f.world.study * (blooms.length - 2);
      blooms.forEach(({ one, spring }, i) => {
        const out = Math.max(0, spring.to(Math.max(clamp01(open - i), smooth(f.joy * 2 - i * 0.08)) * (0.62 + k * 0.38), f.dt));
        if (kept.length) { piece.size(one, 0.66 + Math.min(1.1, out) * 0.34); return; }
        one.visible = out > 0.02; one.scale.setScalar(Math.max(0.01, out) * 1.15);
        one.rotation.set(-0.2 + Math.sin(f.t * 1.1 + i) * 0.14, Math.sin(f.t * 0.8 + i * 2) * 0.2, f.t * 0.08 + i);
      });
      leaves.forEach((held, i) => piece.turn(held, Math.sin(f.t * 1.5 + i * 0.7) * 0.08, 0, Math.sin(f.t * 1.2 + i * 0.9) * 0.07 + f.joy * Math.sin(f.t * 15 + i) * 0.12));
      const stamp = f.act(8, 8, 1.6);
      hooves.forEach((hoof, i) => piece.turn(hoof, stamp >= 0 ? Math.max(0, Math.sin(stamp * Math.PI * 4 + i * Math.PI)) * -0.7 * k : 0, 0, 0));
      piece.size(chest, 1 + Math.sin(f.t * 1.7) * 0.02);
      petals.show();
      for (let i = 0; i < 10; i += 1) { const u = (f.t * 0.16 + hash(i)) % 1; petals.set(i, (hash(i + 2) - 0.5) * 0.24 + Math.sin(u * 8 + i) * 0.035, 0.13 - u * 0.4, 0.1, bump(u) * (i < 3 ? 0.9 : Math.max(f.world.study, f.joy)), u * 6, u * 5 + i, i); }
      breeze.set(0.06 + f.night * 0.16 + f.joy * 0.25);
      snore.update(f);
    };
  }), {
    size: [pendant], hung: R + 0.028,
    keep(stage) {
      look.head.add(put(blossom(0xffffff), 0.36, 0.42, 0.16, 0.3, 0, 0.3), put(blossom(0xff9fb8), 0.5, 0.32, 0.12, 0.22, 0, 0.4));
      if (stage > 1) look.head.add(put(wreath(0.42, [0xffd25a, 0xffffff, 0xa9d8ff], 0.22, 8), 0, -0.42, 0.06, 1, 0.3));
    },
  });
}

/* 羽鰓六角恐龍: it has never once stopped smiling. */
export function buildAxolotl(stage: 0 | 1 = 0): THREE.Object3D {
  const d = axoDress({ lit: 0.6, scale: 0.0125 }), skin = d.flesh(PINK), belly = d.flesh(PALE), tips = d.flesh(ROSE);
  const face = axoHead(stage, d, { scale: 0.345, at: [0, 0, 0], gills: stage ? 0.72 : 0.62 }), { smile } = face, breathe = breathing(face.gills);
  const head = group(face.face);
  const hat = group(eggShell("lid", 0.58), freckles("lid", 0.58)); hat.position.set(...face.crown([0.1, 1, -0.15], -0.12).map(v => v * 0.345) as [number, number, number]); hat.rotation.z = -0.2; head.add(hat);
  head.position.set(0, 0.135, 0.07);
  const hands = [-1, 1].map(side => group(tube(skin, [[side * -0.02, 0.05, -0.05], [0, 0.015, 0], [0, -0.03, 0.005]], [0.026, 0.021, 0.018], 6, 8), ...axoHand(skin, tips, 0.044)));
  hands.forEach((hand, i) => { hand.position.set((i ? 1 : -1) * 0.1, 0.045, 0.13); hand.rotation.x = -0.3; });
  const body = ball(skin, [0, 0.055, -0.03], [0.115, 0.088, 0.135]);
  // Its hind feet, out to either side of it.
  const feet = [-1, 1].map(side => { const foot = group(...axoHand(skin, tips, 0.042)); foot.position.set(side * 0.1, 0.02, -0.02); foot.rotation.set(-1.1, 0, side * 1.1, "YXZ"); return foot; });
  const tail = new Tendril(skin, 0.36, t => 0.058 * (1 - t) ** 0.75 + 0.006, 20, 12);
  const keel = new Tendril(phys(stage ? 0xc4ecff : 0xffb9cb, { roughness: 0.3, clearcoat: 0.6, transparent: true, opacity: 0.8 }), 0.38, t => 0.085 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)) + 0.002, 20, 10); keel.mesh.scale.z = 0.1;
  const tailAt = group(tail.mesh, keel.mesh); tailAt.position.set(0.07, 0.06, -0.06); tailAt.rotation.z = -Math.PI / 2 + 0.25;
  tail.pose(-0.5, 0.1, 0); keel.pose(-0.5, 0.1, 0);
  const all = finerSkin(group(body, ball(belly, [0, 0.04, 0.03], [0.08, 0.065, 0.085]), tailAt, head, ...hands, ...feet), 5600);
  // Older, it wears a drop of the river's ice.
  if (stage) {
    const drop = setGem(0.1, d.ice, d.metal, { sides: 10, claws: 6 }), at = face.crown([0, 0.62, 1], 0.012);
    drop.position.set(...at); drop.rotation.x = -0.55;
    face.look.head.add(drop);
  }
  all.scale.setScalar(1.18);
  // Out from the tube is up, toward the reader is forward.
  const perch = named("perch", group(all));
  perch.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
  perch.position.set(TUBE_RADIUS * 0.82, TUBE_FRONT * 0.42, 0);
  // On its own it is on level ground, facing the reader (outfit.ts, buildCreature).
  perch.userData.stands = 0;
  return grows(alive(group(perch), piece => {
    const bubbles = new Motes(piece, all, 12, new THREE.SphereGeometry(0.018, 11, 8), phys(0xeafaff, { roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.55, iridescence: 1 }));
    const drops = new Motes(piece, all, 8, new THREE.SphereGeometry(0.009, 8, 6), phys(0x8fd2f6, { roughness: 0.05, clearcoat: 1 }));
    const hearts = new Ripple(piece, all, 0xff9fc0, 0.05, 0.32, [0, 0.13, 0.2]);
    const snore = new Snore(piece, all, [0.16, 0.24, 0.1], 0.07);
    return f => {
      const k = smooth(f.awake), glad = Math.max(f.joy, f.world.rain * 0.5);
      face.look.live(f, 8, f.awake);
      face.mouth.set(clamp01(f.say * 2));
      piece.move(head, Math.sin(f.c * 0.8) * 0.008, -(1 - k) * 0.028 + Math.sin(f.t * 1.4) * 0.004, 0);
      piece.turn(head, (1 - k) * 0.18, 0, Math.sin(f.c * 0.62) * 0.12 + (1 - k) * 0.12 + f.joy * Math.sin(f.t * 12) * 0.14);
      piece.size(smile, 1 + glad * 0.06, 1, 1 + glad * 0.01);
      // A breath is all six feathers swept back and let go.
      breathe(piece, f.t, glad);
      const wave = f.act(4, 8, 2.2), hi = wave >= 0 ? hold(wave, 0.2) * k : 0;
      hands.forEach((hand, i) => { piece.turn(hand, -(i ? hi : 0) * 1.9 - f.joy * 1.1, 0, (i ? 1 : -1) * (Math.sin(f.t * 1.1 + i) * 0.08) + (i ? hi * Math.sin(f.t * 11) * 0.5 : 0)); piece.move(hand, 0, (i ? hi : 0) * 0.04, (i ? hi : 0) * 0.02); });
      const swish = -0.5 + Math.sin(f.c * 1.1) * 0.45 + f.joy * Math.sin(f.t * 13) * 0.5;
      tail.pose(swish, 0.16, f.t * 2, 0.1); keel.pose(swish, 0.16, f.t * 2, 0.1);
      piece.size(body, 1 + Math.sin(f.t * 1.5) * 0.025);
      const blow = f.act(6, 6, 3.4);
      bubbles.show();
      for (let i = 0; i < 12; i += 1) { const u = i < 5 ? clamp01((blow >= 0 ? blow : 0) * 1.6 - i * 0.12) : (f.t * 0.6 + hash(i)) % 1; const on = i < 5 ? (u > 0 && u < 1 ? smooth(u * 5) * (1 - smooth((u - 0.8) * 5)) * k : 0) : bump(u) * glad; bubbles.set(i, Math.sin(u * 6 + i * 2) * 0.05 + (i < 5 ? 0 : (hash(i + 3) - 0.5) * 0.36), 0.12 + u * 0.34, 0.24, on * (0.6 + hash(i) * 0.7)); }
      drops.show(f.world.rain > 0.05);
      for (let i = 0; i < 8; i += 1) { const u = (f.t * 0.9 + hash(i)) % 1, on = f.world.rain * (1 - smooth((u - 0.75) * 4)); drops.set(i, (hash(i + 2) - 0.5) * 0.5, 0.5 - u * u * 0.42, 0.08, on, 0, 0, 0, on * 1.8, on); }
      hearts.set(f.joy > 0.02 ? 1 - f.joy : -1, 0.8);
      snore.update(f);
    };
  }), {
    size: [all],
    keep(stage) {
      head.add(put(pearls(0.118, 15, 0.0125), 0, -0.098, 0.012, 1, 0.25));
      if (stage > 1) head.add(put(crown(0x53c7f0), -0.085, 0.1, 0.03, 0.15, 0.1, 0, 0.35));
    },
  });
}

export const HATCH_CHARM: Record<string, () => THREE.Object3D> = { "egg-yumi": buildEgg, "hatch-dragon": buildDragon };
export const HATCH_HEAD: Record<string, () => THREE.Object3D> = { "hatch-phoenix": buildPhoenix };
export const HATCH_EARRINGS: Record<string, () => THREE.Object3D> = { "hatch-star-whale": buildStarWhale };
export const HATCH_PIN: Record<string, () => THREE.Object3D> = { "hatch-cloud-lamb": buildCloudLamb };
export const HATCH_NECKLACE: Record<string, () => THREE.Object3D> = { "hatch-forest-fawn": buildForestFawn };
export const HATCH_BROW: Record<string, () => THREE.Object3D> = { "hatch-axolotl": () => buildAxolotl() };

/** Every id here, for the catalogue's test. */
export const HATCH_BUILDABLE: readonly string[] = [HATCH_CHARM, HATCH_HEAD, HATCH_EARRINGS, HATCH_PIN, HATCH_NECKLACE, HATCH_BROW, HATCH_NECK].flatMap(record => Object.keys(record));
