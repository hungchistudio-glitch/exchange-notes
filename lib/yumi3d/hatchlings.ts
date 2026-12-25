import * as THREE from "three";

import { TUBE_FRONT, TUBE_RADIUS } from "./anatomy";
import { eggShade } from "@/lib/shop/companionCollection";

import { breakAt, EGG_A as A, EGG_B as B, eggPoint, eggShell, freckles, shellMaterial } from "./eggShell";
import { life } from "./livingPieces";
import { alive, fineChain, Snore, type Young } from "./companions";
import { bake, brass, group, mesh, named, phys, std, taperedTube } from "./outfitKit";
import { bell, bow, crown, flower as blossom, grows, pearls, put, starRing, wreath } from "./keepsakes";
import { HATCH_NECK } from "./parrot";
import { shapes } from "./shapes";
import { jumpRing, rod, tubeClamp } from "./station33Outfit";
import { gold as jewelGold, setGem } from "./forms/jewels";
import { finerSkin } from "./skin";
import { growsOut } from "./skin/field";
import type { Tail } from "./forms/kit";
import { BatWing } from "./souls/batShape";
import { beakOpen, foldedWing, trail, type BirdHead } from "./souls/birdShape";
import { axoHead, breathing, dressOf as axoDress, hand as axoHand, PALE, PINK, ROSE } from "./souls/axoShape";
import { blink, gaze, Tendril, type Animal } from "./souls/creatures";
import { antlers, bough, dapple, DEER, DEER_EYES, deerHeadShape, hoof, horn, onFront, petalSkin, sakura, sakuraPetal, sprig, type Tine } from "./souls/deerShape";
import { bellyPlates, dragonDress, dragonFoot, dragonHead, SKIN, tailFan, THIN, type DragonDress, type DragonHead } from "./souls/dragonShape";
import { ball, fox, tube } from "./souls/foxShape";
import { cloudStuff, lambDress, lambHead, lambLeg, ramHorn, type LambDress, type LambHead } from "./souls/lambShape";
import { jade } from "./souls/leafShape";
import { COAT, COVERT, coatOf, crestOf, FLAME, phoenixHead, quillsOf } from "./souls/phoenixLook";
import { Glow, Motes, Puffs, Ripple } from "./souls/props";
import { surfaceOf } from "./souls/seaShape";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU } from "./souls/soul";
import { whaleBody, whaleDress, whaleHead, type WhaleBody, type WhaleDress, type WhaleHead } from "./souls/whaleShape";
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
function nest(y: number, radius: number, top: number, /** Where its three cords are, round it. */ cords = [0, 1, 2].map(i => (i / 3) * TAU + Math.PI / 6)): THREE.Object3D {
  const gold = brass(), pale = std(0xf2dca2, 0.85, 0.3);
  const g = group();
  for (let i = 0; i < 11; i += 1) {
    const turn = mesh(shapes.torus(radius * (0.9 + hash(i) * 0.16), 0.0062 + hash(i + 4) * 0.003, 5, 30), i % 3 ? gold : pale, 0, y + (i % 5) * 0.011 - 0.02, 0);
    turn.rotation.set(Math.PI / 2 + (hash(i + 1) - 0.5) * 0.34, (hash(i + 2) - 0.5) * 0.34, 0);
    g.add(turn);
  }
  for (const a of cords) {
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
    const within = piece.bring(egg, mesh(shapes.sphere(1, 24, 16), std(0x2a1c2e, 0, 0.9)));
    const eyes = piece.bring(egg, group(...[0, 1].map(() => group(
      mesh(shapes.sphere(0.021, 16, 12), phys(0xffffff, { roughness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.25 })),
      mesh(shapes.sphere(0.0135, 14, 10), std(0x08090b, 0.1, 0.08), 0, 0, 0.012),
      mesh(shapes.sphere(0.0042, 6, 5), std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.9 }), -0.005, 0.006, 0.024),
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
    const bits = new Motes(piece, egg, 12, shapes.tetrahedron(0.011, 0), phys(0xdcecf8, { roughness: 0.2, clearcoat: 1 }));
    const rays = new Motes(piece, egg, 10, shapes.octahedron(0.008, 0), std(0xffe2a0, 0, 0.4, { emissive: 0xffd480, emissiveIntensity: 0.9 }));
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
export function buildDragon(young?: Young<{ d: DragonDress; head: DragonHead; spade: THREE.Group; dragon: THREE.Group }>): THREE.Object3D {
  // The same dragon its later forms are (souls/dragonShape.ts): coral scales edged in gold, cream plates down its front.
  const d = dragonDress({ scale: 0.017, gilt: 0.4, metalScale: 0.03 });
  const Y = -0.47;
  const cup = group(eggShell("cup"), freckles("cup"));
  cup.position.y = Y;
  const UP = [0, 0.2, 0.035] as const, DOWN = [0, 0.12, 0.085] as const;
  const head = dragonHead(young ? 1 : 0, d, { scale: 0.222, at: [0, 0, 0], horns: young ? undefined : 0.3, tines: 1, fine: 0.7 }), { look, mouth, face } = head;
  const trunk = [ball(d.coat, [0, 0, -0.012], [0.085, 0.115, 0.085]), tube(d.coat, [[0, 0.05, -0.005], [0, 0.1, 0.005], [0, 0.16, 0.02]], [0.066, 0.055, 0.055], 7, 9), ball(d.back, [0, 0.01, -0.055], [0.06, 0.1, 0.052])];
  const belly = bellyPlates(d, surfaceOf(trunk), [[[0, 0.115, 0], [0, -0.1, 1]], [[0, 0.05, 0], [0, 0, 1]], [[0, -0.06, 0], [0, 0.1, 1]]], 6, { wide: 0.92, far: 0.16, lift: 0.0045, cols: 6 });
  const body = group(...trunk, belly);
  const arms = [-1, 1].map(side => tube(d.coat, [[side * 0.058, 0.04, 0.03], [side * 0.08, 0.06, 0.075], [side * 0.066, 0.062, 0.104]], [0.026, 0.021, 0.018], 7, 7));
  const paws = [0, 1].map(i => { const paw = dragonFoot(d, 0.0235, { open: 1.1 }); paw.position.set((i ? 1 : -1) * 0.064, 0.058, 0.112); return group(paw); });
  // Skin on its own fingers, folded by its sides till it flaps them.
  const wings = [-1, 1].map(side => { const wing = new BatWing({ side, width: 0.21, height: 0.17, wrap: 0.085, colours: [SKIN, THIN, 0xd9683a], rows: 6, cols: 5, bone: 0.03 }, d.web); wing.mesh.position.set(side * 0.04, 0.085, -0.055); wing.mesh.rotation.set(0.1, side * 0.5, side * 0.12); wing.pose(0.9, -0.3); return wing; });
  const tail = new Tendril(d.coat, 0.3, t => 0.03 * (1 - t) ** 0.8 + 0.006, 20, 10);
  const fan = tailFan(d, 0.085, { wide: 0.7, fine: 3 }), spade = group(fan);
  fan.position.y -= 0.014;
  const tailAt = group(tail.mesh, spade); tailAt.position.set(0.085, 0.04, 0.02); tailAt.rotation.set(0.1, 0, -1.9);
  const sweep = (bend: number, t: number) => { tail.pose(bend, 0.12, t, 0.05, 1, bend * 0.5); spade.position.copy(tail.tip); spade.rotation.z = -(bend * 1.5); };
  sweep(-1.1, 0);
  face.position.set(...UP);
  const dragon = group(body, ...arms, ...wings.map(w => w.mesh), tailAt, ...paws, face);
  dragon.position.y = Y;
  young?.({ d, head, spade, dragon });
  finerSkin(dragon);
  return grows(alive(group(jumpRing(0.032, 0.01, brass()), nest(Y - 0.09, 0.128, -0.03, [-1.5, 1.5, Math.PI]), cup, dragon), piece => {
    const snore = new Snore(piece, face, [0.45, 0.4, 0.4], 0.24);
    const rings = [0, 1, 2].map(() => piece.bring(dragon, mesh(shapes.torus(1, 0.17, 5, 18), phys(0xffffff, { roughness: 1, transparent: true, opacity: 0.6, depthWrite: false }))));
    const flame = new Motes(piece, dragon, 14, shapes.octahedron(0.021, 1), std(0xff8a2c, 0, 0.5, { emissive: 0xff7a1c, emissiveIntensity: 0.95 }));
    const glow = new Glow(piece, dragon, 0xff9a3c, 0.4, [0, 0.16, 0.24]);
    const drift = head.whiskers;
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
      mouth.say(f, Math.max(out, smoke >= 0 && smoke < 0.4 ? 0.35 + Math.sin(f.t * 9) * 0.1 : 0));
      rings.forEach((ring, i) => {
        const u = smoke >= 0 ? clamp01(smoke * 1.7 - i * 0.2) : 0, on = u > 0 && u < 1;
        ring.visible = on;
        if (!on) return;
        const s = 0.012 + u * (0.045 + i * 0.008);
        ring.scale.set(s, s * (1 + Math.sin(f.t * 5 + i) * 0.08), s * (1 - u * 0.4));
        ring.position.set(Math.sin(u * 3 + i) * 0.02, 0.185 + u * u * 0.2, 0.19 + u * 0.1);
        (ring.material as THREE.MeshStandardMaterial).opacity = 0.62 * (1 - smooth((u - 0.45) / 0.55));
      });
      flame.show(out > 0.01);
      for (let i = 0; i < 14; i += 1) { const u = ((sneeze - 0.4) * 3.2 + hash(i)) % 1, a = hash(i + 3) * TAU; flame.set(i, Math.cos(a) * u * 0.03, 0.145 - u * 0.015 + Math.sin(a) * u * 0.03, 0.18 + u * 0.17, bump(u) * out * (1.5 - u * 0.6)); }
      glow.set(out * 0.9);
      const flap = f.act(5, 6.5, 1.6);
      const flying = Math.max(flap >= 0 ? hold(flap, 0.2) * f.awake : 0, f.joy);
      wings.forEach(wing => wing.pose(mix(0.2, 0.95, Math.max(k * 0.9, flying)), -0.3 + Math.sin(f.t * 1.4) * 0.1 + Math.sin(f.t * 19) * 0.6 * flying));
      piece.move(dragon, 0, flying * (0.018 + Math.abs(Math.sin(f.t * 9.5)) * 0.016), 0);
      sweep(-1.1 + Math.sin(f.c * 0.9) * 0.4 + f.joy * Math.sin(f.t * 14) * 0.4, f.c * 1.6);
      paws.forEach((paw, i) => piece.turn(paw, Math.max(0, Math.sin(f.c * 1.3 + i * 2)) * 0.4, 0, 0));
      piece.size(body, 1 + Math.sin(f.t * 1.8) * 0.03);
      drift.forEach((one, i) => piece.turn(one, Math.sin(f.t * 1.1 + i) * 0.1, (i ? 1 : -1) * out * 0.5, Math.sin(f.t * 0.8 + i * 2) * 0.12 + (i ? 1 : -1) * f.joy * 0.2));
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
  const coals = bake(group(...Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, r = Math.sqrt(i / 22) * 0.175; const coal = mesh(shapes.dodecahedron(0.022 + hash(i) * 0.016, 0), i % 3 ? ash : cinder, Math.sin(a) * r, 0.2 + hash(i + 4) * 0.012, Math.cos(a) * r); coal.rotation.set(i, i * 2, 0); return coal; })));
  const roost = group(cup, coals, chick);
  roost.scale.setScalar(1.3);
  roost.position.y = -0.03;
  young?.({ chick, look, face, crest, tail, flames });
  finerSkin(chick);
  return grows(alive(group(named("hatch-band", group(tubeClamp(brass(), 0.02))), roost), piece => {
    const embers = new Motes(piece, chick, 18, shapes.octahedron(0.009, 0), std(0xffb23c, 0, 0.4, { emissive: 0xff8a1c, emissiveIntensity: 1 }));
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
      const cheep = f.act(3, 5, 1.1), say = Math.max(cheep >= 0 ? Math.max(0, Math.sin(cheep * Math.PI * 5)) * f.awake : 0, beakOpen(f));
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
export function buildStarWhale(young?: Young<{ d: WhaleDress; head: WhaleHead; body: WhaleBody; whale: THREE.Group }>): THREE.Object3D {
  const silver = std(0xdfe6ee, 0.9, 0.2), grown = young ? 1 : 0;
  // The same whale its later forms are (souls/whaleShape.ts), all head and throat: the stars are in its back.
  const d = whaleDress({ scale: 0.062, stars: 0.5, pleats: 0.75, lit: 0.75, metalScale: 0.03 });
  const head = whaleHead(grown, d, { scale: 0.252, at: [0, 0, 0.075], blush: true });
  const body = whaleBody(0.335, 0.122, d, { flukes: 0.14, arms: 0.14, rise: 0.26, sweep: 0.6 });
  // Its flukes lifted, so whoever it passes sees the whole of them.
  body.tail.rotation.x = 0.62;
  // Swimming toward -X, its face turned to whoever it passes.
  const fish = group(body.trunk, body.tail, ...body.fins, head.face);
  fish.rotation.y = -Math.PI / 2;
  head.face.rotation.y = 0.62;
  const UP = [0, 0.02, 0] as const, DOWN = [0, -0.05, 0.02] as const;
  // The brightest of its stars, down its back.
  const lit = std(0xffffff, 0, 0.4, { emissive: 0xfff4cf, emissiveIntensity: 0.95 });
  const sky = Array.from({ length: 11 }, (_, i) => body.spine(0.04 + hash(i * 3) * 0.86, (hash(i * 3 + 1) - 0.5) * 2.3, 0.0004).at);
  const stars = bake(group(...sky.map((star, i) => mesh(shapes.octahedron(i % 4 ? 0.0034 + hash(i) * 0.0014 : 0.0062, 0), lit, ...star))));
  body.trunk.add(growsOut(stars));
  // A bit of shell for a hat.
  const hat = group(eggShell("lid", 0.5), freckles("lid", 0.5)); hat.position.set(0, 0.36, 0.06); hat.rotation.x = 0.14; hat.scale.setScalar(3.9);
  head.look.head.add(hat);
  head.look.group.position.set(...UP);
  const whale = group(fish);
  whale.position.set(0, -0.36, 0.03); whale.rotation.y = 0.3; whale.scale.setScalar(1.06);
  const { look } = head;
  young?.({ d, head, body, whale });
  finerSkin(fish);
  const sickle = new THREE.Shape(); sickle.absarc(0, 0, 0.034, 0.75, TAU - 0.75, false); sickle.absarc(0.0178, 0, 0.0242, TAU - 1.27, 1.27, true);
  const moon = mesh(new THREE.ExtrudeGeometry(sickle, { depth: 0.007, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 24 }), std(0xffe3a0, 0.3, 0.3, { emissive: 0xffd98a, emissiveIntensity: 0.35 }), 0.004, -0.068, 0.006);
  const line = mesh(shapes.cylinder(0.0035, 0.0035, 0.16, 6), silver, 0, -0.18, 0.012);
  return grows(alive(group(jumpRing(0.028, 0.009, silver), moon, line, whale), piece => {
    const spout = new Motes(piece, fish, 20, shapes.octahedron(0.0095, 0), std(0xfff2c0, 0, 0.4, { emissive: 0xffe9a8, emissiveIntensity: 0.95 }));
    const twinkle = new Motes(piece, fish, 10, shapes.octahedron(0.011, 0), lit);
    const glow = new Glow(piece, whale, 0x7fa8ff, 0.7);
    const calf = new Spring(0, 0.9, 0.5), [, blowY, blowZ] = head.blow.map(v => v * 0.252);
    let blow = -1, was = false;
    return f => {
      if (f.joy > 0.6 && !was) blow = 0;
      was = f.joy > 0.3;
      const own = blow < 0 && f.awake > 0.6 ? f.act(2, 12, 2.6) : -1;
      if (blow >= 0) { blow += f.dt / 2; if (blow > 1) blow = -1; }
      const jet = blow >= 0 ? blow : own, k = smooth(f.awake);
      const swim = f.t * mix(0.9, 1.9, f.awake) * (1 + f.joy * 0.7);
      const dive = calf.to(Math.sin(f.c * 0.5) * 0.2 + f.joy * -0.35, f.dt);
      piece.move(whale, Math.sin(f.c * 0.33) * 0.035, Math.sin(swim * 0.7) * 0.014, 0);
      piece.turn(whale, Math.sin(f.c * 0.41) * 0.14, Math.sin(f.c * 0.29) * 0.4, dive);
      // Its tail is what moves it: up, and slowly down.
      piece.turn(body.tail, Math.sin(swim * 1.6) * 0.5, 0, 0);
      body.fins.forEach((fin, i) => piece.turn(fin, 0, 0, (i ? 1 : -1) * (Math.sin(swim * 0.8 - 0.8) * 0.34 + f.joy * 0.5)));
      piece.size(body.trunk, 1 + Math.sin(swim * 0.8) * 0.02, 1 + Math.sin(swim * 0.8) * 0.025, 1);
      // It looks about, blinks and sleeps (souls/creatures.ts); it hums as it blows.
      look.live(f, 4, f.awake > 0.2 ? smooth((f.awake - 0.2) / 0.5) : 0);
      piece.move(look.group, 0, (DOWN[1] - UP[1]) * (1 - k), (DOWN[2] - UP[2]) * (1 - k));
      head.mouth.say(f, jet >= 0 && jet < 0.35 ? bump(jet / 0.35) * 0.5 : 0);
      piece.turn(hat, Math.sin(f.t * 1.3) * 0.05 - (jet >= 0 && jet < 0.3 ? bump(jet / 0.3) * 0.5 : 0), 0, 0);
      lit.emissiveIntensity = 0.75 + Math.sin(f.t * 2.1) * 0.2 + f.night * 0.4;
      twinkle.show();
      for (let i = 0; i < 10; i += 1) { const [x, y, z] = sky[i], u = Math.max(0, Math.sin(f.t * (0.7 + hash(i) * 0.8) + i * 2)) ** 8; twinkle.set(i, x * 1.03, y + 0.004, z, u, 0, 0, f.t); }
      spout.show(jet >= 0);
      for (let i = 0; i < 20; i += 1) { const u = clamp01(jet * 1.5 - hash(i) * 0.35), a = hash(i + 2) * TAU, r = u * (0.05 + hash(i + 4) * 0.09); spout.set(i, Math.sin(a) * r, blowY + u * 0.42 - u * u * 0.34, 0.075 + blowZ + Math.cos(a) * r, bump(u) * (0.6 + hash(i + 6) * 0.8), f.t * 4, i); }
      glow.set(0.12 + f.night * 0.4 + f.world.study * 0.12 + f.joy * 0.4);
      moon.rotation.z = Math.sin(f.t * 0.6) * 0.12;
    };
  }), {
    keep(stage) {
      body.tail.add(put(bow(0xff8fb3), 0, 0.02, 0.05, 0.13, 0, 0, 0));
      if (stage < 2) return;
      const ring = put(starRing(0.2, 16, 0.0105), -0.01, 0, 0, 1, 0.35, 0, 0.12);
      whale.add(ring);
      return f => { ring.rotation.y = f.t * 0.5; };
    },
  });
}

/* 雲朵小羊: it makes its own weather, which is whatever yours is. */
export function buildCloudLamb(young?: Young<{ d: LambDress; head: LambHead; horns: THREE.Group[]; fleece: THREE.Group; lamb: THREE.Group }>): THREE.Object3D {
  // The same lamb its later forms are (souls/lambShape.ts): a dark face, curls for a fleece.
  const d = lambDress({ scale: 0.125, turns: 1.9, metalScale: 0.03 }), head = lambHead(young ? 1 : 0, d, { scale: 0.272, at: [-0.13, 0.125, 0.2], ears: 0.46, wool: 1.06 }), { look, face } = head;
  const { wool } = d;
  const horns = [-1, 1].map((side, i) => {
    const one = group(ramHorn(side, 0.15, 0.62, d.horn, { thick: 0.42, rings: 7, flare: 0.5, young: true, around: 8 }).object);
    one.position.set(...head.horns[i]);
    return one;
  });
  if (!young) look.head.add(...horns);
  const fleece = group(...([[0.06, 0.06, 0.06, 0.15], [0.17, 0.08, 0.05, 0.13], [0.1, 0.17, 0.03, 0.12], [-0.04, 0.12, 0.05, 0.11], [0.22, 0.0, 0.05, 0.1], [0.02, -0.02, 0.1, 0.11], [0.14, -0.02, 0.12, 0.11], [0.2, 0.15, 0.02, 0.09], [0.1, 0.09, 0.14, 0.11], [0.2, 0.08, 0.12, 0.08]] as const).map(([x, y, z, r]) => ball(wool, [x, y, z], [r, r, r])));
  const tail = ball(wool, [0.315, 0.07, 0.05], [0.06, 0.05, 0.05]);
  const legs = [[-0.04, 0.17], [0.05, 0.19], [0.14, 0.17], [0.21, 0.13]].map(([x, z]) => { const leg = lambLeg(d, 0.1, 0.0185); leg.position.set(x, -0.06, z); return leg; });
  const lamb = group(fleece, tail, ...legs, face);
  young?.({ d, head, horns, fleece, lamb });
  finerSkin(lamb);
  // What it stands on, of the same stuff.
  const cloudy = cloudStuff(0xfafcff, { scale: 0.15 }), shade = cloudStuff(0xbccbea, { scale: 0.15 });
  const cloud = group(...([[-0.22, -0.22, 0.09, 0.1], [-0.1, -0.2, 0.12, 0.13], [0.04, -0.21, 0.13, 0.135], [0.17, -0.2, 0.11, 0.125], [0.28, -0.22, 0.08, 0.095], [-0.02, -0.27, 0.11, 0.11], [0.12, -0.27, 0.1, 0.11], [-0.15, -0.265, 0.1, 0.085], [0.23, -0.265, 0.09, 0.08]] as const).map(([x, y, z, r], i) => { const puff = mesh(shapes.sphere(r, 14, 10).deleteAttribute("uv"), i > 4 ? shade : cloudy, x, y, z); puff.scale.y = 0.72; return puff; }));
  const cup = group(eggShell("cup", 0.62), freckles("cup", 0.62)); cup.position.set(0.27, -0.12, 0.2); cup.rotation.set(0.35, 0, -0.5);
  return grows(alive(group(cloud, lamb, cup), piece => {
    const root = cloud.parent!;
    const rain = new Motes(piece, root, 16, shapes.sphere(0.008, 8, 6), phys(0x7fc4f2, { roughness: 0.05, clearcoat: 1 }));
    const snow = new Motes(piece, root, 14, shapes.octahedron(0.0105, 0), phys(0xffffff, { roughness: 0.4 }));
    const tufts = new Motes(piece, root, 10, shapes.sphere(0.022, 9, 7), wool);
    const warm = std(0xffc94a, 0, 0.5, { emissive: 0xffb02c, emissiveIntensity: 0.45 });
    const sun = piece.bring(root, bake(group(mesh(shapes.sphere(0.062, 20, 14), warm), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU; const ray = mesh(shapes.capsule(0.007, 0.024, 4, 8), warm, Math.cos(a) * 0.093, Math.sin(a) * 0.093, 0); ray.rotation.z = a - Math.PI / 2; return ray; }))));
    const stars = new Motes(piece, root, 7, shapes.octahedron(0.012, 0), std(0xfff3c4, 0, 0.4, { emissive: 0xffe9a8, emissiveIntensity: 0.95 }));
    const snore = new Snore(piece, root, [0.0, 0.32, 0.3], 0.075);
    const mood = new THREE.Color(), calm = cloudy.color.clone(), storm = new THREE.Color(0x93a3b8);
    piece.whenStill(() => cloudy.color.copy(calm));
    return f => {
      const k = smooth(f.awake), wet = f.world.rain, cold = f.world.snow;
      look.live(f, 6, f.awake > 0.3 ? smooth((f.awake - 0.3) / 0.4) : 0);
      // Its mouth was made and never opened: it says its words now.
      head.mouth.say(f);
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
      cloudy.color.lerp(mood.copy(calm).lerp(storm, wet * 0.75), 1 - Math.exp(-f.dt * 2));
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
  const bail = mesh(shapes.torus(0.026, 0.008, 8, 20), gold, 0, R + 0.028, 0);
  pendant.add(hoop, ...leaves, opened, fawn, cup, bail);
  const kept: THREE.Object3D[] = [];
  young?.({ look, front: made.face, tines: horned.tines, blooms: kept, pendant, R, petals: petalOf, green, metal });
  return grows(alive(group(fineChain(gold), pendant), piece => {
    // (The next form's are its own, on it from the first: `kept`.)
    const blooms = (kept.length ? kept : horned.tines.map(({ tip }, i) => { const one = piece.bring(look.head, sakura(0.1, petalOf, metal, { seed: i + 3 })); one.position.set(tip[0], tip[1], tip[2] + 0.03); return one; })).map(one => ({ one, spring: new Spring(kept.length ? 1 : 0, 1.6, 0.42) }));
    const petals = new Motes(piece, pendant, 10, sakuraPetal(0.02, petalOf).geometry, petalOf);
    const snore = new Snore(piece, face, [0.5, 0.4, 0.5], 0.24);
    const breeze = new Glow(piece, pendant, 0xffe0a0, 0.5);
    // Its nose, which says its words (deerShape.ts marks it).
    let nose: THREE.Object3D | null = null;
    look.head.traverse(part => { if (part.userData.nose) nose ??= part; });
    const noseRest = (nose as THREE.Object3D | null)?.position.y ?? 0;
    return f => {
      const k = smooth(f.awake);
      look.live(f, 12, f.awake > 0.3 ? smooth((f.awake - 0.3) / 0.4) : 0);
      piece.move(face, 0, -(1 - k) * 0.045 + f.joy * 0.012, (1 - k) * 0.012);
      look.head.rotation.x += (1 - k) * 0.3;
      look.head.rotation.z += Math.sin(f.c * 0.5) * 0.06 + (1 - k) * 0.16;
      /* No mouth to say it with, and its face stays as it is (Chi's own dog's):
         its ears lift and its nose twitches on each syllable (Chi, 2026-12-20:
         用身體別的部分跟著念). */
      const talk = f.mouth;
      look.ears.forEach((ear, i) => { const flick = f.act(3 + i * 4, 4.5 + i, 0.5); ear.rotation.z = (i ? 1 : -1) * (-(1 - k) * 0.42 + (flick >= 0 ? Math.sin(flick * Math.PI * 4) * 0.3 * k : 0) + f.joy * 0.3 + talk * 0.32); });
      const said = nose as THREE.Object3D | null;
      if (said) { said.position.y = noseRest + talk * 0.012; said.rotation.x = -0.3 - talk * 0.12; }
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
    const bubbles = new Motes(piece, all, 12, shapes.sphere(0.018, 11, 8), phys(0xeafaff, { roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.55, iridescence: 1 }));
    const drops = new Motes(piece, all, 8, shapes.sphere(0.009, 8, 6), phys(0x8fd2f6, { roughness: 0.05, clearcoat: 1 }));
    const hearts = new Ripple(piece, all, 0xff9fc0, 0.05, 0.32, [0, 0.13, 0.2]);
    const snore = new Snore(piece, all, [0.16, 0.24, 0.1], 0.07);
    return f => {
      const k = smooth(f.awake), glad = Math.max(f.joy, f.world.rain * 0.5);
      face.look.live(f, 8, f.awake);
      face.mouth.say(f);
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
