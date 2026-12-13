import * as THREE from "three";

import { cjkSansFor } from "@/lib/fonts/cjkFaces";
import type { LanguageCode } from "@/lib/languages";

import { alive, Snore, type Young } from "./companions";
import { eggShell, freckles } from "./eggShell";
import { bow, crown, grows, put } from "./keepsakes";
import { bake, brass, clothBand, group, mesh, named, phys, std, taperedTube, type NeckPiece } from "./outfitKit";
import { real } from "./realism";
import { rod } from "./station33Outfit";
import { blink, furred, gaze, Tendril } from "./souls/creatures";
import { Glow, Motes, Ripple } from "./souls/props";
import { bump, clamp01, hash, hold, mix, smooth, Spring, TAU } from "./souls/soul";

/* =========================================================
   七語小鸚鵡 · the seventh hatchling, for the seven languages (Chi,
   2026-12-11: 總共七個，因為有七種語言)

   A young violet budgerigar, sitting where a scarf goes: its seven tail
   feathers hang down her like the ends of one, a colour for each language
   the app teaches. It listens for its living, in two halves of its own
   eggshell. A word kept in one of them (`SoulWorld.tongues`) lights that
   feather: the light climbs it, the parrot hears it, and says it back. The
   languages kept today stay a little lit.

   Grown, its tail is longer, and at the last it greets in all seven, one
   after another.
   ========================================================= */

/** The seven, from the reader's left: a feather each, and how each says hello. */
export const TONGUES: ReadonlyArray<readonly [code: LanguageCode, colour: number, hello: string]> = [
  ["zh-TW", 0xee3f52, "你好"],
  ["es", 0xff8b2e, "¡Hola!"],
  ["ko", 0xffcf33, "안녕"],
  ["it", 0x3fbf6b, "Ciao!"],
  ["en", 0x27b7c9, "Hello!"],
  ["fr", 0x3b6df0, "Bonjour"],
  ["ja", 0xb457e6, "こんにちは"],
];

const VIOLET = 0x8f7be8, DEEP = 0x5b45b8;

/** A tail feather's own cloth: violet at the root, then its colour; a pale quill, and barbs off it. */
function vane(colour: number): THREE.DataTexture {
  const W = 32, H = 128;
  const data = new Uint8Array(W * H * 4);
  const root = new THREE.Color(DEEP), own = new THREE.Color(colour), tip = new THREE.Color(colour).lerp(new THREE.Color(0xffffff), 0.22), white = new THREE.Color(0xffffff), c = new THREE.Color();
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const t = y / (H - 1);
    // Round the feather its flat front is a quarter of the way, and its back three.
    const off = Math.abs(((x / W) * 2) % 1 - 0.5) * 2;
    c.copy(root).lerp(own, smooth((t - 0.06) / 0.26)).lerp(tip, smooth((t - 0.78) / 0.22));
    c.multiplyScalar(0.92 - 0.2 * Math.max(0, Math.sin((t * 26 + off * 2.2) * TAU)) * smooth(off * 3));
    c.lerp(white, (1 - smooth((off - 0.02) / 0.09)) * 0.5 * (1 - t * 0.7));
    c.convertLinearToSRGB();
    data.set([clamp01(c.r) * 255, clamp01(c.g) * 255, clamp01(c.b) * 255, 255], (y * W + x) * 4);
  }
  return cloth(data, W, H);
}

/** Its coat: the small feathers laid over each other. On the body they pale over the breast; on a wing each has a pale edge. */
function down(wing = false): THREE.DataTexture {
  const W = 128, H = 64;
  const data = new Uint8Array(W * H * 4);
  const coat = new THREE.Color(wing ? DEEP : VIOLET), pale = new THREE.Color(0xd8cfff), c = new THREE.Color();
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    // The front of a lathe is where it begins and ends.
    const u = Math.min(x, W - x) / (W / 2), v = y / (H - 1);
    const breast = Math.exp(-((u / 0.27) ** 2) - ((v - 0.46) / 0.26) ** 2);
    const rows = wing ? 7 : 15, round = wing ? 10 : 22;
    const row = Math.floor(v * rows), k = ((x / W) * round + (row % 2) / 2) % 1, rim = Math.abs(k - 0.5) * 2, at = v * rows - row;
    const edge = wing ? smooth((0.14 + rim * rim * 0.62 - at) / 0.14) : smooth((1 - at - (1 - rim * rim) * 0.42) / 0.3);
    if (wing) c.copy(coat).multiplyScalar(0.8 + at * 0.35).lerp(pale, edge * 0.62);
    else c.copy(coat).lerp(pale, breast * 0.85).multiplyScalar(1 - 0.16 * edge * (0.35 + breast * 0.65));
    c.convertLinearToSRGB();
    data.set([clamp01(c.r) * 255, clamp01(c.g) * 255, clamp01(c.b) * 255, 255], (y * W + x) * 4);
  }
  return cloth(data, W, H);
}

/** A texture from pixels, smooth near and far; `times` round where it repeats. */
function cloth(data: Uint8Array, W: number, H: number, times = 1): THREE.DataTexture {
  const map = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, W, H);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(times, 1);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

/** The silk the parrot sits on: violet, a thread of each language going round it. */
function silk(): THREE.DataTexture {
  const W = 84, H = 64;
  const data = new Uint8Array(W * H * 4);
  const base = new THREE.Color(0xe9e5fb), c = new THREE.Color(), thread = new THREE.Color();
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const k = (((x / W) * 7 + (y / H) * 7) % 7 + 7) % 7, n = Math.floor(k), off = Math.abs(k - n - 0.5) * 2;
    c.copy(base).multiplyScalar(0.82 + 0.18 * (1 - off * off));
    c.lerp(thread.set(TONGUES[n][1]), (1 - smooth((off - 0.22) / 0.16)) * 0.85);
    c.convertLinearToSRGB();
    data.set([clamp01(c.r) * 255, clamp01(c.g) * 255, clamp01(c.b) * 255, 255], (y * W + x) * 4);
  }
  return cloth(data, W, H, 7);
}

/** A long feather's width along it: narrow, wide past the middle, and a round end. */
const plume = (wide: number) => (t: number) => wide * (0.3 + 0.7 * smooth(t / 0.62)) * (t > 0.8 ? Math.sqrt(Math.max(0.0006, 1 - ((t - 0.8) / 0.2) ** 2)) : 1);

// ---------------------------------------------------------- what it says

const BUBBLE_W = 256, BUBBLE_H = 112;
let sheet: CanvasRenderingContext2D | null | undefined;
/** A word in a speech bubble, its pixels from a canvas that stays on the CPU (wordLocket.ts says why). */
function bubble(word: string, colour: number): Uint8ClampedArray | null {
  if (sheet === undefined) {
    const canvas = typeof document === "undefined" ? null : document.createElement("canvas");
    if (canvas) { canvas.width = BUBBLE_W; canvas.height = BUBBLE_H; }
    try { sheet = canvas?.getContext("2d", { willReadFrequently: true }) ?? null; } catch { sheet = null; }
  }
  const ctx = sheet;
  if (!ctx?.roundRect) return null;
  const ink = `#${new THREE.Color(colour).lerp(new THREE.Color(0x14233f), 0.52).getHexString()}`;
  ctx.clearRect(0, 0, BUBBLE_W, BUBBLE_H);
  let size = 52;
  do { ctx.font = `700 ${size}px "Noto Sans", ${cjkSansFor(word)}, system-ui, sans-serif`; size -= 4; } while (size > 20 && ctx.measureText(word).width > BUBBLE_W - 56);
  const wide = Math.max(84, ctx.measureText(word).width + 44), x = (BUBBLE_W - wide) / 2;
  ctx.fillStyle = "#fffffff2";
  ctx.beginPath(); ctx.roundRect(x, 4, wide, 80, 40); ctx.fill();
  // Its point, down toward the beak.
  ctx.beginPath(); ctx.moveTo(x + 34, 78); ctx.quadraticCurveTo(x + 32, 98, x + 14, 106); ctx.quadraticCurveTo(x + 52, 102, x + 62, 78); ctx.fill();
  ctx.fillStyle = ink;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(word, BUBBLE_W / 2, 46);
  return ctx.getImageData(0, 0, BUBBLE_W, BUBBLE_H).data;
}

// ------------------------------------------------------------- the parrot

const FAN = 0.145;

export function buildParrot(young?: Young<{ head: THREE.Group; bird: THREE.Group }>): NeckPiece {
  // Feathers of barbs on vanes; dark eyes under a cornea (realism/).
  const plumage = { skin: { kind: "feather" as const, flow: [0, -1, -0.3] as const } };
  const coat = real(furred(VIOLET), plumage), cream = real(furred(0xfffaf0), plumage);
  const ink = real(phys(0x0a0a10, { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 }), { skin: { kind: "eye" } }), shine = std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.9 });
  const honey = phys(0xf3b65c, { roughness: 0.28, clearcoat: 0.9 }), rosy = phys(0xc99aa8, { roughness: 0.55 });

  // Its body: one round shape from the neck to where the tail comes out.
  const outline = new THREE.CatmullRomCurve3([[0.004, -0.262], [0.078, -0.24], [0.142, -0.172], [0.176, -0.07], [0.168, 0.03], [0.134, 0.11], [0.09, 0.16], [0.004, 0.185]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const body = mesh(new THREE.LatheGeometry(outline.getPoints(22).map(p => new THREE.Vector2(Math.max(0.0001, p.x), p.y)), 32), real(phys(0xffffff, { map: down(), roughness: 0.86, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xcfc5ff) }), plumage));
  body.scale.z = 0.94;
// Its breast paler, as if the light came up through the down.

  // Wings: pale-edged scales over long dark feathers.
  const feathered = real(phys(0xffffff, { map: down(true), roughness: 0.8, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xa795f5) }), plumage);
  const wings = [-1, 1].map(side => {
    const long = real(furred(0x3b2c86), plumage);
    const shoulder = mesh(new THREE.SphereGeometry(0.1, 22, 16), feathered, side * 0.012, -0.05, 0); shoulder.scale.set(0.3, 1.05, 0.95);
    const quills = [0, 1, 2].map(i => { const q = mesh(new THREE.SphereGeometry(0.06, 14, 10), long, side * (0.006 - i * 0.005), -0.17 - i * 0.026, -0.032 - i * 0.018); q.scale.set(0.2, 1.7 - i * 0.12, 0.52); q.rotation.x = 0.28; return q; });
    const wing = named(side < 0 ? "wing0" : "wing1", group(bake(group(shoulder, ...quills))));
    wing.position.set(side * 0.162, 0.052, 0.03);
    wing.rotation.set(0.1, side * -0.5, side * 0.1);
    return wing;
  });

  // Its head: a pale face, a violet crown, and the shell it listens in.
  const head = group();
  const skull = mesh(new THREE.SphereGeometry(0.172, 28, 22), coat); skull.scale.set(1.06, 0.97, 0.97);
  const mask = mesh(new THREE.SphereGeometry(0.154, 24, 18), cream, 0, -0.016, 0.037); mask.scale.set(1.04, 0.97, 0.98);
  const cheeks = [-1, 1].map(side => { const c = mesh(new THREE.SphereGeometry(0.034, 14, 10), phys(0x8465f5, { roughness: 0.5 }), side * 0.113, -0.07, 0.127); c.scale.set(1, 0.7, 0.4); c.rotation.set(0.3, side * 0.66, side * -0.25); return c; });
  const eyes = [-1, 1].map(side => {
    const eye = bake(group(mesh(new THREE.SphereGeometry(0.0335, 20, 16), ink), mesh(new THREE.SphereGeometry(0.0112, 10, 8), shine, -0.009, 0.013, 0.0262), mesh(new THREE.SphereGeometry(0.005, 8, 6), shine, 0.011, -0.011, 0.0285)));
    eye.position.set(side * 0.092, 0.006, 0.157); eye.rotation.y = side * 0.4;
    return eye;
  });
  const cere = [-1, 1].map(side => { const c = mesh(new THREE.SphereGeometry(0.0165, 14, 10), phys(0x8fc3f7, { roughness: 0.35, clearcoat: 0.6 }), side * 0.0125, 0.003, 0.187); c.scale.set(1.05, 0.72, 0.75); return c; });
  // Short, broad, and turned straight down.
  const upper = group(mesh(taperedTube(new THREE.CatmullRomCurve3([[0, 0.014, -0.012], [0, 0.012, 0.016], [0, -0.008, 0.031], [0, -0.034, 0.024]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), t => 0.0295 * Math.sqrt(Math.max(0.0004, 1 - t ** 1.7 * 0.99)), 20, 16), honey));
  upper.position.set(0, -0.027, 0.18);
  const chin = mesh(new THREE.SphereGeometry(0.0185, 14, 10), honey, 0, -0.006, 0.006); chin.scale.set(0.9, 0.6, 1);
  const tongue = mesh(new THREE.SphereGeometry(0.0125, 10, 8), phys(0xd8707e, { roughness: 0.4 }), 0, 0.003, 0.008); tongue.scale.set(0.8, 0.5, 1);
  const lower = group(chin, tongue); lower.position.set(0, -0.051, 0.172);
  // Three feathers standing up on its crown, not yet combed down.
  const tufts = [-1, 0, 1].map(i => { const one = mesh(new THREE.ConeGeometry(0.014, 0.075, 8), coat, i * 0.018, 0.188 - Math.abs(i) * 0.008, 0.014); one.rotation.set(0.35, 0, -i * 0.42); return one; });
  // Two halves of the shell it came out of, on a gold wire: it wears them to listen.
  const gold = brass();
  const S = 0.42;
  const cans = [-1, 1].map(side => { const cup = group(eggShell("cup", S), freckles("cup", S), mesh(new THREE.TorusGeometry(0.0485, 0.0095, 6, 22), furred(0xf6f2ff), 0, 0.01, 0)); cup.children[2].rotation.x = Math.PI / 2; cup.position.set(side * 0.196, 0.0, 0.012); cup.rotation.z = side * (Math.PI / 2 - 0.08); return cup; });
  const wire = rod(Array.from({ length: 7 }, (_, i): [number, number, number] => { const a = (i / 6 - 0.5) * Math.PI * 1.06; return [Math.sin(a) * 0.196, Math.cos(a) * 0.182 + 0.002, 0.004]; }), 0.0062, gold);
  head.add(bake(group(skull, mask, ...cheeks, ...cere, ...tufts, ...cans, wire)), ...eyes, upper, lower);
  head.position.set(0, 0.242, 0.026);

  const feet = bake(group(...[-1, 1].flatMap(side => [-1, 0, 1].map(i => { const toe = mesh(new THREE.CapsuleGeometry(0.0105, 0.044, 4, 8), rosy, side * 0.062 + i * 0.02, 0, 0); toe.rotation.set(0.5, 0, i * 0.22); return toe; }))));
  feet.position.set(0, -0.246, 0.086);

  // The seven, hung where a scarf's ends would be: the middle ones the longest.
  const feathers = TONGUES.map(([code, colour], i) => {
    const map = vane(colour), off = Math.abs(i - 3);
    const material = phys(0xffffff, { map, roughness: 0.5, clearcoat: 0.25, emissive: colour, emissiveMap: map, emissiveIntensity: 0.06 });
    const one = new Tendril(material, 0.66 - off * 0.052, plume(0.05), 21, 8);
    one.mesh.scale.z = 0.17;
    const root = group(one.mesh);
    root.position.set((i - 3) * 0.0155, -0.195, -0.018 - off * 0.012);
    root.rotation.set(0.06, 0, Math.PI + (i - 3) * FAN);
    one.pose((i - 3) * 0.05, 0.03, i * 0.7, 0.02);
    return { code, colour, one, root, material, lit: 0, kept: 0, heard: -1, far: 0.66 - off * 0.052 };
  });

  const bird = group(body, ...wings, head, feet, ...feathers.map(f => f.root));
  const perched = group(bird);
  perched.scale.setScalar(1.16);
  perched.position.set(-0.02, 0.19, 0.13);
  const front = group(perched);

  const weave = silk();
  const band = clothBand(phys(0xffffff, { map: weave, roughness: 0.5, sheen: 0.8, sheenColor: new THREE.Color(0xdcd4ff) }), 0.17, 0.052);

  let reach = 1, speaks = false;
  // Grown into its first form (forms/parrot.ts): its tail as long as it grew, and all seven to say.
  if (young) {
    young({ head, bird });
    reach = 1.13;
    speaks = true;
    feathers.forEach(({ one }, i) => one.pose((i - 3) * 0.05, 0.03, i * 0.7, 0.02, reach));
  }
  grows(alive(front, piece => {
    const rise = new Motes(piece, bird, 21, new THREE.OctahedronGeometry(0.0125, 0), std(0xffffff, 0, 0.4, { emissive: 0xfff4d6, emissiveIntensity: 1 }));
    const glows = feathers.map(f => new Glow(piece, f.root, f.colour, 0.34, [0, f.far * 0.88, 0]));
    const hears = new Ripple(piece, head, 0xcfc0ff, 0.08, 0.27, [0, 0, -0.02]);
    const snore = new Snore(piece, bird, [0.2, 0.42, 0.14], 0.075);
    const tilt = new Spring(0, 1.3, 0.55), open = new Spring(0, 1.6, 0.42), lift = new Spring(0, 2.2, 0.4);
    const want = { x: 0, y: 0 }, now = { x: 0, y: 0 };
    let first = true, hearing = -1, saying = 0, greeting = -1, hello = -1, said = -1, glad = false;
    let words: { sprite: THREE.Sprite; map: THREE.DataTexture } | null = null;
    /** Shows one greeting by its beak; false where there is nothing to draw it with. */
    const write = (i: number) => {
      const pixels = bubble(TONGUES[i][2], TONGUES[i][1]);
      if (!pixels) return false;
      if (!words) {
        const map = new THREE.DataTexture(new Uint8Array(BUBBLE_W * BUBBLE_H * 4), BUBBLE_W, BUBBLE_H);
        map.colorSpace = THREE.SRGBColorSpace;
        map.magFilter = map.minFilter = THREE.LinearFilter;
        const sprite = piece.bring(bird, new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 })));
        sprite.center.set(0.14, 0);
        sprite.renderOrder = 6;
        words = { sprite, map };
      }
      const row = BUBBLE_W * 4, into = words.map.image.data as Uint8Array;
      for (let y = 0; y < BUBBLE_H; y += 1) into.set(pixels.subarray((BUBBLE_H - 1 - y) * row, (BUBBLE_H - y) * row), y * row);
      words.map.needsUpdate = true;
      return true;
    };
    return f => {
      const k = smooth(f.awake), ease = 1 - Math.exp(-f.dt * 9);
      // A word kept since the last frame lights its feather, and is heard.
      for (const [i, one] of feathers.entries()) {
        const count = f.world.tongues[one.code] ?? 0;
        if (!first && count > one.kept) { one.heard = 0; hearing = i; saying = 0; }
        one.kept = count;
      }
      first = false;
      if (f.joy > 0.6 && !glad && speaks && greeting < 0) { greeting = 0; said = -1; }
      glad = f.joy > 0.3;

      // All seven, one after another: each shown while its feather is lit.
      let spoken = -1;
      if (greeting >= 0) {
        greeting += f.dt / 1.05;
        const i = Math.floor(greeting);
        if (i >= TONGUES.length) greeting = -1;
        else { spoken = i; hello = greeting - i; if (said !== i) { said = i; if (!write(i)) greeting = -1; } }
      }
      if (words) {
        const on = spoken >= 0 ? smooth(hello * 6) * (1 - smooth((hello - 0.86) / 0.14)) : 0;
        words.sprite.visible = on > 0.02;
        words.sprite.material.opacity = on;
        words.sprite.position.set(0.1, 0.43 + (1 - on) * -0.03, 0.2);
        words.sprite.scale.set(0.58 * mix(0.8, 1, on), 0.58 * (BUBBLE_H / BUBBLE_W) * mix(0.8, 1, on), 1);
      }

      gaze(f, bird, 12, want);
      now.x += (want.x - now.x) * ease; now.y += (want.y - now.y) * ease;
      // Head on one side, to hear better; or round to its shoulder, to see to a feather.
      const listen = f.act(3, 7, 3.4), preen = hearing >= 0 || spoken >= 0 || f.joy > 0.1 ? -1 : f.act(8, 13, 4.2);
      const side = hash(Math.floor(f.t / 7)) > 0.5 ? 1 : -1, tidy = preen >= 0 ? hold(preen, 0.18) * k : 0, hark = listen >= 0 ? hold(listen, 0.16) * k * (1 - tidy) : 0;
      const roll = tilt.to(hark * side * 0.52 + (hearing >= 0 ? -0.34 : 0) + Math.sin(f.c * 0.6) * 0.07, f.dt);
      const nibble = tidy * Math.max(0, Math.sin(f.t * 17)) * 0.5;
      const bob = Math.abs(Math.sin(f.t * 9)) * f.joy * 0.03;
      piece.move(head, tidy * side * 0.028, -(1 - k) * 0.05 + bob - tidy * 0.012, -(1 - k) * 0.004);
      piece.turn(head, (1 - k) * 0.42 - now.y * 0.2 * (1 - tidy) + tidy * 0.42 + nibble * 0.1, now.x * (spoken >= 0 ? 0.16 : 0.5) * (1 - tidy) + tidy * side * 1.25, roll * (1 - tidy * 0.6) + (1 - k) * 0.16);
      const lid = Math.max(0.08, (1 - blink(f, 9)) * smooth((f.awake - 0.18) / 0.5) * (1 - tidy * 0.45));
      for (const eye of eyes) eye.scale.y = lid;
      const breath = Math.sin(f.t * 1.6);
      piece.size(body, 1 + breath * 0.012 + (1 - k) * 0.05, 1, 1 + breath * 0.016 + (1 - k) * 0.05);
      piece.turn(bird, 0, 0, Math.sin(f.c * 0.7) * 0.035 + f.joy * Math.sin(f.t * 9) * 0.06);

      // It says back what it hears, and chatters a little of its own accord.
      const chat = f.act(5, 8, 1.6), chatter = chat >= 0 ? Math.max(0, Math.sin(chat * Math.PI * 9)) * k * 0.7 : 0;
      const loud = spoken >= 0 ? Math.max(0, Math.sin(hello * Math.PI * 5)) * hold(hello, 0.12) : 0;
      const back = saying > 0 ? Math.max(0, Math.sin(saying * Math.PI * 7)) * hold(clamp01(saying), 0.15) : 0;
      const say = Math.max(chatter, loud, back, nibble * 0.5);
      piece.turn(upper, -say * 0.24, 0, 0);
      piece.turn(lower, say * 0.5, 0, 0);

      // The tail: closed like a scarf's ends, and all seven thrown open when it is glad.
      const spread = open.to(f.joy * 1.5 + (spoken >= 0 ? 0.55 : 0) + (hearing >= 0 ? 0.28 : 0) + f.world.study * 0.12, f.dt);
      const raise = lift.to(f.joy, f.dt);
      const flow = mix(1.15, 0.5, f.night);
      rise.show();
      for (let i = 0; i < 21; i += 1) rise.set(i, 0, 0, 0, 0);
      feathers.forEach((one, i) => {
        const o = i - 3;
        if (one.heard >= 0) {
          one.heard += f.dt / 2.6;
          if (one.heard >= 1) one.heard = -1;
        }
        const up = one.heard >= 0 ? one.heard : -1;
        const aurora = f.night * (0.22 + 0.2 * Math.sin(f.t * 0.75 - i * 0.85)) * (0.35 + 0.65 * k);
        const target = Math.max(one.kept ? 0.34 : 0, aurora, up >= 0 ? hold(up, 0.12) * 1.5 : 0, spoken === i ? 1.4 : 0, f.joy * Math.max(0, Math.sin(f.t * 7 - i * 0.9)) * 1.1);
        one.lit += (target - one.lit) * (1 - Math.exp(-f.dt * 7));
        one.material.emissiveIntensity = 0.06 + one.lit * mix(0.75, 1.15, f.night);
        piece.turn(one.root, -raise * 0.42 - spread * 0.05, 0, o * FAN * spread * 1.15);
        one.one.pose(o * (0.05 + spread * 0.1) + Math.sin(f.c * 0.55 * flow) * mix(0.1, 0.22, f.night), mix(0.035, 0.1, f.night) + f.awake * 0.02 + f.world.study * 0.02, f.t * flow * (0.9 + f.awake * 0.7) - i * 0.5, mix(0.03, 0.09, f.night), reach, Math.sin(f.c * 0.4 + i * 0.6) * 0.1);
        glows[i].sprite.position.copy(one.one.tip).multiplyScalar(0.88);
        glows[i].set(one.lit * 0.55);
        // The light goes up it, from the end to the one who hears it.
        if (up >= 0) for (let n = 0; n < 3; n += 1) {
          const u = clamp01(up * 2.1 - n * 0.07), at = 1 - u;
          const a = Math.PI + o * FAN * (1 + spread * 1.15);
          const far = one.far * reach * at;
          const j = (i % 7) * 3 + n;
          rise.set(j, one.root.position.x - Math.sin(a) * far, one.root.position.y + Math.cos(a) * far, 0.06, u > 0.01 && u < 0.99 ? 1 + (2 - n) * 0.25 : 0, f.t * 5, j);
        }
      });
      if (hearing >= 0) {
        const heard = feathers[hearing].heard;
        saying = heard < 0 ? 1 : clamp01((heard - 0.5) / 0.4);
        hears.set(heard > 0.42 && heard < 0.8 ? (heard - 0.42) / 0.38 : -1, 0.5);
        if (heard < 0) { hearing = -1; saying = 0; }
      } else hears.set(-1);

      const flutter = f.act(6, 11, 1.1), beat = Math.max(flutter >= 0 ? bump(flutter) * k * 0.5 : 0, f.joy);
      wings.forEach((wing, i) => {
        const s = i ? 1 : -1;
        piece.turn(wing, -beat * 0.12, s * beat * 0.2, s * (beat * (0.75 + Math.sin(f.t * 36) * 0.4) + (1 - k) * -0.02 + (tidy && s === side ? tidy * 0.24 : 0)));
      });
      snore.update(f);
    };
  }), {
    size: [perched],
    keep(stage) {
      // A longer tail each time; at the last it has all seven to say.
      reach = stage > 1 ? 1.26 : 1.13;
      feathers.forEach(({ one }, i) => one.pose((i - 3) * 0.05, 0.03, i * 0.7, 0.02, reach));
      bird.add(put(bow(0x2a5bd7), 0.0, 0.085, 0.168, 0.22, -0.2));
      if (stage > 1) { speaks = true; head.add(put(crown(0xffcf4a), 0, 0.172, 0.02, 0.2, 0.1)); }
    },
  });
  return { band: named("hatch-band", group(band)), front, alive: true, upright: true };
}

export const HATCH_NECK: Record<string, () => NeckPiece> = { "hatch-parrot": buildParrot };
