import * as THREE from "three";

import { cjkSansFor } from "@/lib/fonts/cjkFaces";

import { alive, fineChain } from "./companions";
import { brass, group, mesh, phys, std } from "./outfitKit";
import { jumpRing } from "./station33Outfit";
import { Glow, Motes } from "./souls/props";
import { bump, clamp01, hash, mix, smooth, type SoulFrame } from "./souls/soul";

/* =========================================================
   今日單字墜子 · a nameplate that sets itself (Chi, 2026-12-10)

   A gold composing stick of type. Its blocks clack over, letter by letter
   from the left, until they have set the last word the reader kept, in the
   language being learned (`SoulWorld.word`); the tray is as long as the
   word. A word longer than the tray walks past a block at a time. With
   nothing kept yet, and in the shop's picture, it says YUMI.

   Each glyph is drawn once on a small canvas that lives on the CPU
   (`willReadFrequently`) and handed to its block as a DataTexture: never a
   page canvas on the GPU (livingSkins.ts says why).
   ========================================================= */

const MOST = 10;
const W = 56, H = 72;
const IVORY = [247, 242, 230] as const, INK = [18, 34, 66] as const;

let sheet: CanvasRenderingContext2D | null | undefined;
const drawn = new Map<string, Uint8Array>();

/** A glyph's pixels on an ivory block, bottom row first. */
function glyph(letter: string, word: string): Uint8Array {
  const script = cjkSansFor(word);
  const key = `${letter}|${script}`;
  const known = drawn.get(key);
  if (known) return known;
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i += 1) data.set([...IVORY, 255], i * 4);
  if (sheet === undefined) {
    const canvas = typeof document === "undefined" ? null : document.createElement("canvas");
    if (canvas) { canvas.width = W; canvas.height = H; }
    try { sheet = canvas?.getContext("2d", { willReadFrequently: true }) ?? null; } catch { sheet = null; }
  }
  if (sheet && letter.trim()) {
    sheet.clearRect(0, 0, W, H);
    sheet.fillStyle = "#fff";
    sheet.textAlign = "center";
    sheet.textBaseline = "alphabetic";
    let size = 54;
    do { sheet.font = `700 ${size}px "Noto Sans", ${script}, system-ui, sans-serif`; size -= 4; } while (size > 20 && (sheet.measureText(letter)?.width ?? 0) > W - 8);
    sheet.fillText(letter, W / 2, H * 0.72);
    const pixels = sheet.getImageData(0, 0, W, H)?.data;
    if (pixels) for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
      const a = pixels[((H - 1 - y) * W + x) * 4 + 3] / 255, i = (y * W + x) * 4;
      for (let c = 0; c < 3; c += 1) data[i + c] = mix(IVORY[c], INK[c], a);
    }
  }
  // A reader's words are few; a long session's are still bounded.
  if (drawn.size > 400) drawn.clear();
  drawn.set(key, data);
  return data;
}

/** A word as the blocks that set it. */
export function typeFor(word: string): string[] {
  const clean = word.normalize("NFC").replace(/\s+/g, " ").trim();
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(clean), part => part.segment);
  return Array.from(clean);
}

const REST = "YUMI";
/** What goes by on the way to a letter: its own script's. */
function passing(letter: string, k: number): string {
  const pool = /\p{Script=Hangul}/u.test(letter) ? "가나다라마바사아자차카타파하" : /[぀-ヿ]/.test(letter) ? "あいうえおかきくけこさしすせそ" : /\p{Script=Han}/u.test(letter) ? "日月山水火木金土人心手口" : "aeinorstlucdmp";
  return pool[Math.floor(hash(k) * pool.length)];
}

function buildWordLocket(): THREE.Object3D {
  const gold = brass(), night = std(0x14233f, 0.2, 0.55);
  const side = phys(0xe9dfc8, { roughness: 0.35, clearcoat: 0.5 });
  const pendant = group();
  pendant.position.set(0, -0.31, 0.08);
  const blocks = Array.from({ length: MOST }, (_, i) => {
    const map = new THREE.DataTexture(new Uint8Array(glyph(REST[i] ?? " ", REST)), W, H);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    const face = phys(0xffffff, { map, roughness: 0.4, clearcoat: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.94, 0.4), side);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), face); front.position.z = 0.204;
    const block = group(body, front);
    return { block, map, face, shows: REST[i] ?? " " };
  });
  const back = mesh(new THREE.BoxGeometry(1, 1, 0.012), night, 0, 0, -0.03);
  const bars = [1, -1].map(() => { const bar = mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 1, 12), gold); bar.rotation.z = Math.PI / 2; return bar; });
  const ends = [-1, 1].map(() => group(mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 1, 12), gold), mesh(new THREE.SphereGeometry(0.019, 16, 12), gold), mesh(new THREE.SphereGeometry(0.019, 16, 12), gold)));
  const eyes = [-1, 1].map(() => jumpRing(0.017, 0.0055, gold, 0.012));
  const links = [-1, 1].map(() => mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 8), gold));
  const bail = mesh(new THREE.TorusGeometry(0.024, 0.0075, 8, 22), gold, 0, 0.215, 0);
  const tray = group(back, ...blocks.map(b => b.block), ...bars, ...ends, ...eyes, ...links);
  pendant.add(tray, bail);
  /** Lays the tray out for `n` blocks (a fraction while it is changing). */
  const lay = (n: number) => {
    const wide = Math.min(0.118, 0.8 / n), tall = Math.min(0.15, wide * 1.36), half = (wide * n) / 2;
    blocks.forEach(({ block }, i) => {
      const here = clamp01(n - i + 0.001);
      block.visible = here > 0.02;
      block.position.set(-half + wide * (i + 0.5), 0, 0);
      block.scale.set(wide * here, tall, 0.05);
    });
    back.scale.set(half * 2, tall, 1);
    bars.forEach((bar, i) => { bar.position.set(0, (i ? -1 : 1) * (tall / 2 + 0.006), 0); bar.scale.y = half * 2 + 0.02; });
    ends.forEach((end, i) => {
      end.position.set((i ? 1 : -1) * (half + 0.01), 0, 0);
      end.children[0].scale.y = tall;
      end.children[1].position.y = tall / 2 + 0.006; end.children[2].position.y = -tall / 2 - 0.006;
    });
    // Hung by two wires to the one ring.
    const hook = half * 0.72, top = tall / 2 + 0.02;
    eyes.forEach((ring, i) => ring.position.set((i ? 1 : -1) * hook, top, 0));
    links.forEach((wire, i) => {
      const x = (i ? 1 : -1) * hook, dx = -x, dy = 0.205 - top - 0.014;
      wire.position.set(x / 2, (top + 0.014 + 0.205) / 2, 0);
      wire.scale.y = Math.hypot(dx, dy);
      wire.rotation.z = Math.atan2(-dx, dy);
    });
    return { wide, tall };
  };
  lay(REST.length);

  return alive(group(fineChain(gold), pendant), piece => {
    const sparks = new Motes(piece, pendant, 14, new THREE.OctahedronGeometry(0.0085, 0), std(0xffe7a8, 0, 0.4, { emissive: 0xffd98a, emissiveIntensity: 0.9 }));
    const glow = new Glow(piece, pendant, 0xffe2a8, 0.9);
    const set = (i: number, letter: string, word: string) => {
      const block = blocks[i];
      if (block.shows === letter) return;
      block.shows = letter;
      (block.map.image.data as Uint8Array).set(glyph(letter, word));
      block.map.needsUpdate = true;
    };
    /** How far each block is through its flips; 1 is done. */
    const turn = blocks.map(() => 1);
    const flips = blocks.map(() => 0);
    let word = REST, type = typeFor(REST), count = REST.length, want = REST.length, first = 0, walk = 0, shine = 0, was = false;
    const letterAt = (i: number) => type[(i + first) % type.length] ?? " ";
    const shuffle = (strength: number) => turn.forEach((_, i) => { turn[i] = -i * 0.09; flips[i] = strength; });
    piece.whenStill(() => {
      word = REST; type = typeFor(REST); count = want = REST.length; first = 0; turn.fill(1);
      blocks.forEach((b, i) => { set(i, REST[i] ?? " ", REST); b.face.emissiveIntensity = 0; });
      lay(REST.length);
    });
    return (f: SoulFrame) => {
      const next = f.world.word?.trim() || REST;
      if (next !== word) {
        word = next; type = typeFor(next); first = 0; walk = -1.6; shine = 1;
        want = Math.min(MOST, Math.max(2, type.length));
        // Anything past the tray's end walks by, with a gap before it comes round.
        if (type.length > MOST) type = [...type, " ", "·", " "];
        shuffle(5);
      }
      if (f.joy > 0.6 && !was) { shuffle(4); shine = 1; }
      was = f.joy > 0.3;
      count += (want - count) * (1 - Math.exp(-f.dt * 5));
      if (Math.abs(want - count) < 0.01) count = want;
      const { wide, tall } = lay(count);
      if (type.length > MOST) { walk += f.dt * (0.5 + f.awake); if (walk > 0.8) { walk = 0; first = (first + 1) % type.length; } }
      // Now and then a hand goes along it, as you would run a finger over type.
      const sweep = f.act(1, 8, 1.6);
      blocks.forEach(({ block, face }, i) => {
        turn[i] = Math.min(1, turn[i] + f.dt * (flips[i] ? 1.35 : 1));
        const k = clamp01(turn[i]);
        if (k < 1 && turn[i] > 0) {
          const at = smooth(k) * flips[i], n = Math.floor(at), part = at - n;
          set(i, n >= flips[i] - 1 && part >= 0.5 ? letterAt(i) : passing(letterAt(i), i * 13 + n + (part >= 0.5 ? 1 : 0) + Math.floor(f.t)), word);
          // Over the top, and the next letter comes down.
          block.rotation.x = part < 0.5 ? part * Math.PI : (part - 1) * Math.PI;
        } else if (k >= 1) { set(i, letterAt(i), word); block.rotation.x = 0; }
        const here = sweep >= 0 ? bump(clamp01((sweep * 1.5 - (i / Math.max(1, count)) * 0.8) / 0.5)) * f.awake : 0;
        block.position.z = here * 0.022 + Math.sin(f.t * 1.2 + i * 0.7) * 0.0025;
        block.rotation.x += here * -0.22;
        block.rotation.z = (1 - smooth(f.awake)) * Math.sin(i * 2.4) * 0.05;
        face.emissiveIntensity = f.night * 0.3 + here * 0.12 + f.world.study * f.night * 0.12;
      });
      shine = Math.max(0, shine - f.dt * 0.55);
      const burst = shine > 0 ? 1 - shine : -1;
      sparks.show(burst > 0.5);
      for (let i = 0; i < 14; i += 1) { const u = clamp01((burst - 0.5) * 2.2 - hash(i) * 0.12), a = hash(i + 4) * Math.PI * 2; sparks.set(i, (i / 13 - 0.5) * wide * count + Math.cos(a) * u * 0.05, Math.sin(a) * (tall / 2 + u * 0.1), 0.04, bump(u), f.t * 4, i); }
      glow.set(f.night * 0.12 + shine * 0.3);
    };
  });
}

export const LOCKET_NECKLACE: Record<string, () => THREE.Object3D> = { "word-locket": buildWordLocket };
