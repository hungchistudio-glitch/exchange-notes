import { elementOf, type PetElement } from "@/lib/shop/elements";

/* =========================================================
   What the light round a show is drawn with (Chi, 2027-01-01: 火系捲火，
   水系捲水)

   Each little one's own matter: flames, drops, leaves, bamboo, plum petals,
   shards of stone, small stars. Every picture is drawn once, small, and then
   only stamped: a hundred petals are a hundred copies of one.

   By day these are colours on a pale page and by night they are light: an
   additive glow is nothing at all on white. Who draws says which (`add`).
   ========================================================= */

export type Rgb = readonly [number, number, number];
export type Matter = "flame" | "drop" | "leaf" | "bamboo" | "petal" | "shard" | "starlet";
export type Tone = {
  matter: Matter;
  /** On a pale page, and in the dark. */
  ink: Rgb;
  light: Rgb;
};

const TONES: Readonly<Record<PetElement, Tone>> = {
  fire: { matter: "flame", ink: [232, 78, 24], light: [255, 186, 112] },
  water: { matter: "drop", ink: [31, 134, 206], light: [168, 222, 255] },
  grass: { matter: "leaf", ink: [44, 134, 78], light: [178, 236, 158] },
  wood: { matter: "bamboo", ink: [96, 138, 44], light: [212, 238, 158] },
  stone: { matter: "shard", ink: [34, 138, 168], light: [158, 234, 255] },
  divine: { matter: "starlet", ink: [98, 112, 226], light: [214, 224, 255] },
};
/** The fawn's wood is a plum tree, and it flowers. */
const PLUM: Tone = { matter: "petal", ink: [221, 92, 138], light: [255, 190, 214] };
export const toneOf = (id: string): Tone => (id === "hatch-forest-fawn" ? PLUM : TONES[elementOf(id) ?? "divine"]);

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lin = (a: number, b: number, t: number) => clamp((t - a) / (b - a));
export const ease = (a: number, b: number, t: number) => { const k = lin(a, b, t); return k * k * (3 - 2 * k); };
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Quick away, slow to stop. */
export const out = (k: number) => 1 - (1 - k) ** 3;
/** Past it, and back. */
export const back = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
/** Up and down again between the two. */
export const hump = (a: number, b: number, t: number) => Math.sin(Math.PI * lin(a, b, t));
/** The same number for the same thing, every time. */
export const chance = (i: number) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a).toFixed(3)})`;

type Ctx = CanvasRenderingContext2D;

// ------------------------------------------------- small pictures, made once

const made = new Map<string, HTMLCanvasElement>();
function picture(name: string, size: number, draw: (g: Ctx) => void): HTMLCanvasElement {
  const kept = made.get(name);
  if (kept) return kept;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (g) { g.translate(size / 2, size / 2); g.scale(size / 96, size / 96); draw(g); }
  made.set(name, canvas);
  return canvas;
}

/** One petal, its notch up, as tall as twice `r`. */
export function petalPath(g: Ctx, r: number) {
  g.beginPath();
  g.moveTo(0, r);
  g.bezierCurveTo(-r * 1.05, r * 0.3, -r * 0.8, -r * 0.9, -r * 0.18, -r);
  g.lineTo(0, -r * 0.72);
  g.lineTo(r * 0.18, -r);
  g.bezierCurveTo(r * 0.8, -r * 0.9, r * 1.05, r * 0.3, 0, r);
  g.closePath();
}
function leafPath(g: Ctx, r: number, wide: number) {
  g.beginPath();
  g.moveTo(0, r);
  g.bezierCurveTo(-r * wide, r * 0.35, -r * wide * 0.8, -r * 0.55, 0, -r);
  g.bezierCurveTo(r * wide * 0.8, -r * 0.55, r * wide, r * 0.35, 0, r);
  g.closePath();
}
function flamePath(g: Ctx, r: number) {
  g.beginPath();
  g.moveTo(0, r);
  g.bezierCurveTo(-r * 0.95, r * 0.9, -r * 0.8, -r * 0.05, -r * 0.1, -r);
  g.bezierCurveTo(-r * 0.05, -r * 0.4, r * 0.3, -r * 0.5, r * 0.34, -r * 0.78);
  g.bezierCurveTo(r * 0.95, 0, r * 0.85, r * 0.9, 0, r);
  g.closePath();
}
function starPath(g: Ctx, r: number, points: number, waist: number) {
  g.beginPath();
  for (let i = 0; i < points * 2; i += 1) { const a = (i * Math.PI) / points - Math.PI / 2, k = i % 2 ? r * waist : r; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
  g.closePath();
}
const shaded = (g: Ctx, from: number, to: number, stops: readonly (readonly [number, string])[]) => {
  const f = g.createLinearGradient(0, from, 0, to);
  for (const [at, colour] of stops) f.addColorStop(at, colour);
  return f;
};

const MATTER: Readonly<Record<Matter, (g: Ctx) => void>> = {
  petal(g) {
    petalPath(g, 40);
    g.fillStyle = shaded(g, 40, -40, [[0, "#e2658f"], [0.45, "#f7a9c2"], [1, "#ffe3ec"]]);
    g.fill();
  },
  flame(g) {
    flamePath(g, 42);
    g.fillStyle = shaded(g, 42, -42, [[0, "#ffd15c"], [0.35, "#ff8a2b"], [1, "#e2361a"]]);
    g.fill();
    g.translate(0, 15);
    flamePath(g, 22);
    g.fillStyle = shaded(g, 22, -22, [[0, "#fffbe6"], [1, "#ffd76a"]]);
    g.fill();
  },
  drop(g) {
    g.beginPath();
    g.moveTo(0, -42);
    g.bezierCurveTo(10, -18, 30, -4, 30, 14);
    g.arc(0, 14, 30, 0, Math.PI);
    g.bezierCurveTo(-30, -4, -10, -18, 0, -42);
    g.closePath();
    g.fillStyle = shaded(g, -42, 44, [[0, "#d6f1ff"], [0.5, "#7fcbf5"], [1, "#2b87d3"]]);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.85)";
    g.beginPath();
    g.ellipse(-11, 10, 6, 11, 0.4, 0, TAU);
    g.fill();
  },
  leaf(g) {
    leafPath(g, 42, 0.95);
    g.fillStyle = shaded(g, 42, -42, [[0, "#2c8049"], [0.5, "#5cb169"], [1, "#b7e39a"]]);
    g.fill();
    g.strokeStyle = "rgba(240,252,222,.75)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 38);
    g.lineTo(0, -30);
    for (const y of [-12, 8]) { g.moveTo(0, y + 10); g.lineTo(-16, y - 4); g.moveTo(0, y + 10); g.lineTo(16, y - 4); }
    g.stroke();
  },
  bamboo(g) {
    leafPath(g, 46, 0.42);
    g.fillStyle = shaded(g, 46, -46, [[0, "#5d8a2c"], [0.6, "#93bb4a"], [1, "#dcef9f"]]);
    g.fill();
    g.strokeStyle = "rgba(248,255,222,.7)";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(0, 42);
    g.lineTo(0, -36);
    g.stroke();
  },
  shard(g) {
    const points = [[0, -44], [21, -14], [13, 40], [-15, 34], [-22, -8]] as const, middle = [-3, 2] as const;
    const faces = ["#e2fbff", "#7fd6ec", "#2e8fb0", "#1d5f7e", "#a8ecfb"];
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      g.fillStyle = faces[i];
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.lineTo(middle[0], middle[1]);
      g.closePath();
      g.fill();
    });
  },
  starlet(g) {
    starPath(g, 44, 5, 0.46);
    g.fillStyle = shaded(g, -44, 44, [[0, "#ffffff"], [0.45, "#ccd6ff"], [1, "#7c8cf0"]]);
    g.fill();
    g.lineJoin = "round";
    g.lineWidth = 3;
    g.strokeStyle = "rgba(255,226,150,.95)";
    g.stroke();
  },
};
export const matterPicture = (matter: Matter) => picture(matter, 96, MATTER[matter]);

const hazy = (g: Ctx, stops: readonly (readonly [number, string])[]) => {
  const f = g.createRadialGradient(0, 0, 0, 0, 0, 48);
  for (const [at, colour] of stops) f.addColorStop(at, colour);
  g.fillStyle = f;
  g.fillRect(-48, -48, 96, 96);
};
/** A soft light of its own colour: for the dark, white at its heart; by day all colour. */
export const glowOf = (tone: Tone, dark: boolean) => picture(`glow:${tone.matter}:${dark}`, 96, g => hazy(g, dark
  ? [[0, "rgba(255,255,255,1)"], [0.22, rgba(tone.light, 0.72)], [1, rgba(tone.ink, 0)]]
  : [[0, rgba(tone.ink, 0.55)], [0.4, rgba(tone.ink, 0.26)], [1, rgba(tone.ink, 0)]]));
export const moonlight = () => picture("moonlight", 96, g => hazy(g, [[0, "rgba(255,255,255,1)"], [0.25, "rgba(200,224,255,.75)"], [1, "rgba(140,180,255,0)"]]));
/** What the watch keeps out, grey against the night; and the dust of a fall, by day. */
export const mist = () => picture("mist", 96, g => hazy(g, [[0, "rgba(150,154,182,.9)"], [0.45, "rgba(122,126,158,.55)"], [1, "rgba(104,110,140,0)"]]));
export const puff = () => picture("puff", 96, g => hazy(g, [[0, "rgba(255,255,255,.95)"], [0.5, "rgba(214,223,238,.6)"], [1, "rgba(196,208,228,0)"]]));
/** A star in the sky: four long rays and four short, a light round it. */
export const star = () => picture("star", 96, g => {
  g.save();
  g.scale(0.62, 0.62);
  hazy(g, [[0, "rgba(255,255,255,1)"], [0.25, "rgba(200,224,255,.75)"], [1, "rgba(140,180,255,0)"]]);
  g.restore();
  g.fillStyle = "#fff";
  g.beginPath();
  for (let i = 0; i < 8; i += 1) { const r = i % 2 ? 7 : 41, a = (i * TAU) / 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath();
  g.fill();
});

// ------------------------------------------------- and laid down

export function stamp(c: Ctx, what: HTMLCanvasElement, x: number, y: number, size: number, { a = 1, rot = 0, sx = 1, sy = 1, add = false } = {}) {
  if (a <= 0.004 || size <= 0.3 || !what.width) return;
  c.save();
  c.globalAlpha *= clamp(a);
  if (add) c.globalCompositeOperation = "lighter";
  c.translate(x, y);
  if (rot) c.rotate(rot);
  c.scale(sx, sy);
  c.drawImage(what, -size / 2, -size / 2, size, size);
  c.restore();
}
/** A thin thing, or one that is mostly light, has to be larger to be seen as much of. */
const BIG: Readonly<Record<Matter, number>> = { petal: 1, leaf: 1.1, bamboo: 1.4, flame: 1.55, drop: 1.3, shard: 1.15, starlet: 1.1 };
/** One piece of its matter in the air, turning over as it goes; a flame points up. */
export function flutter(c: Ctx, tone: Tone, x: number, y: number, size: number, seed: number, t: number, a = 1) {
  const up = tone.matter === "flame" || tone.matter === "drop";
  stamp(c, matterPicture(tone.matter), x, y, size * BIG[tone.matter], {
    a,
    rot: up ? Math.sin(t * 3 + seed) * 0.35 : seed * 9 + t * (1 + chance(seed) * 2),
    sx: up ? 0.85 + 0.15 * Math.sin(t * 9 + seed * 3) : 0.35 + 0.65 * Math.abs(Math.cos(t * (1.6 + chance(seed + 5) * 2) + seed)),
    sy: tone.matter === "flame" ? 1 + 0.18 * Math.sin(t * 11 + seed * 5) : 1,
  });
}
/** Rings going out from a place, one after another. */
export function rings(c: Ctx, x: number, y: number, t: number, { count = 3, gap = 0.16, life = 1, r = 90, flat = 1, colour, width = 3 }: { count?: number; gap?: number; life?: number; r?: number; flat?: number; colour: Rgb; width?: number }) {
  for (let i = 0; i < count; i += 1) {
    const k = (t - i * gap) / life;
    if (k <= 0 || k >= 1) continue;
    c.strokeStyle = rgba(colour, (1 - k) * 0.9);
    c.lineWidth = width * (1 - k * 0.6);
    c.beginPath();
    c.ellipse(x, y, r * out(k), r * out(k) * flat, 0, 0, TAU);
    c.stroke();
  }
}
/** A handful of its matter thrown out from a place, and falling. */
export function burst(c: Ctx, tone: Tone, x: number, y: number, t: number, { count = 20, seed = 0, speed = 90, fall = 90, life = 1.7, size = 13, up = 40 } = {}) {
  if (t <= 0 || t >= life) return;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * TAU + chance(seed + i), v = speed * (0.4 + chance(seed + i + 40) * 0.8), k = out(lin(0, life * 0.8, t));
    flutter(c, tone, x + Math.cos(a) * v * k + Math.sin(t * 3 + i) * 5, y + Math.sin(a) * v * k * 0.8 - up * k + fall * t * t * 0.5, size * (0.6 + chance(seed + i + 9) * 0.6), seed + i, t, 1 - ease(life * 0.55, life, t));
  }
}
/** The shade under it. */
export function shade(c: Ctx, x: number, y: number, r: number, a: number) {
  if (a <= 0.01 || r <= 1) return;
  c.save();
  c.translate(x, y);
  c.scale(1, 0.24);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(13,20,44,${clamp(a).toFixed(3)})`);
  g.addColorStop(1, "rgba(13,20,44,0)");
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fill();
  c.restore();
}
/** Its sign, drawn round on the floor as a compass would: two circles and its matter five or six times about the middle. */
export function floorSign(c: Ctx, tone: Tone, x: number, y: number, r: number, turn: number, a: number, drawn: number) {
  if (a <= 0 || drawn <= 0) return;
  const count = tone.matter === "petal" || tone.matter === "starlet" ? 5 : 6;
  c.save();
  c.translate(x, y);
  c.scale(1, 0.27);
  c.rotate(turn);
  c.globalAlpha *= clamp(a);
  c.globalCompositeOperation = "lighter";
  c.strokeStyle = rgba(tone.light, 0.95);
  c.lineWidth = Math.max(2, r * 0.022);
  c.beginPath();
  c.arc(0, 0, r, 0, TAU * drawn);
  c.stroke();
  c.lineWidth = Math.max(1, r * 0.011);
  c.beginPath();
  c.arc(0, 0, r * 0.9, 0, TAU * drawn);
  c.stroke();
  for (let i = 0; i < count; i += 1) {
    const k = lin(i / (count + 1), i / (count + 1) + 0.33, drawn);
    if (k <= 0) continue;
    c.save();
    c.rotate((i * TAU) / count);
    c.translate(0, -r * 0.46);
    c.scale(k, k);
    if (tone.matter === "petal") petalPath(c, r * 0.38);
    else if (tone.matter === "flame" || tone.matter === "drop") flamePath(c, r * 0.36);
    else if (tone.matter === "starlet") starPath(c, r * 0.36, 5, 0.46);
    else if (tone.matter === "shard") starPath(c, r * 0.38, 3, 0.5);
    else leafPath(c, r * 0.4, tone.matter === "bamboo" ? 0.42 : 0.8);
    c.fillStyle = rgba(tone.ink, 0.42);
    c.fill();
    c.lineWidth = Math.max(1.4, r * 0.016);
    c.strokeStyle = rgba(tone.light, 0.95);
    c.stroke();
    c.restore();
  }
  c.restore();
}
/** A note of music, its head at the place. */
export function note(c: Ctx, x: number, y: number, size: number, colour: string, two: boolean) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.fillStyle = c.strokeStyle = colour;
  c.lineWidth = 2;
  const head = (hx: number) => {
    c.beginPath();
    c.ellipse(hx, 0, 5, 3.8, -0.4, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(hx + 4.3, -1);
    c.lineTo(hx + 4.3, -19);
    c.stroke();
  };
  head(0);
  c.beginPath();
  if (two) { head(13); c.lineWidth = 4; c.beginPath(); c.moveTo(3.3, -18); c.lineTo(18.3, -18); }
  else { c.lineWidth = 2.6; c.moveTo(4.3, -18); c.quadraticCurveTo(12, -14, 9, -7); }
  c.stroke();
  c.restore();
}

// ------------------------------------------------- its soul, for the one who plays dead

type Feature = "antlers" | "ears" | "round" | "bat" | "crest" | "feelers" | "fins" | "arms" | "gills" | "casque" | "claws" | "wool" | "horns";
const FEATURE: Readonly<Record<string, Feature>> = {
  "hatch-forest-fawn": "antlers", "pal-fox": "ears", "pal-red-panda": "round", "pal-bat": "bat", "hatch-phoenix": "crest", "hatch-parrot": "crest", "pal-hummingbird": "crest",
  "pal-firefly-jar": "feelers", "pal-caterpillar": "feelers", "pal-snail": "feelers", "pal-goldfish": "fins", "hatch-star-whale": "fins", "pal-jellyfish": "arms", "pal-octopus": "arms",
  "hatch-axolotl": "gills", "pal-chameleon": "casque", "pal-hermit-crab": "claws", "hatch-cloud-lamb": "wool", "hatch-dragon": "horns",
};
/** What is known of it, in white, on a small ghost whose head is 20 wide about (0, -10). */
function feature(c: Ctx, id: string, tone: Tone, t: number) {
  const fill = (path: () => void) => { c.beginPath(); path(); c.closePath(); c.fill(); };
  for (const k of [-1, 1]) switch (FEATURE[id]) {
    case "antlers":
      c.beginPath();
      c.moveTo(k * 9, -24); c.lineTo(k * 15, -42); c.moveTo(k * 12, -33); c.lineTo(k * 23, -38);
      c.stroke();
      stamp(c, matterPicture("petal"), k * 16, -45, 11, { rot: k });
      stamp(c, matterPicture("petal"), k * 25, -39, 9, { rot: -k });
      break;
    case "ears": fill(() => { c.moveTo(k * 4, -25); c.lineTo(k * 17, -46); c.lineTo(k * 20, -14); }); break;
    case "round": fill(() => c.arc(k * 15, -27, 8, 0, TAU)); break;
    case "bat":
      fill(() => { c.moveTo(k * 2, -24); c.lineTo(k * 15, -50); c.lineTo(k * 20, -14); });
      fill(() => { c.moveTo(k * 18, 2); c.lineTo(k * 44, -14 + 5 * Math.sin(t * 8)); c.lineTo(k * 38, 6); c.lineTo(k * 30, 4); c.lineTo(k * 24, 14); });
      break;
    case "crest":
      if (k > 0) for (const [x, h] of [[-7, 17], [0, 22], [7, 17]]) fill(() => c.ellipse(x * 1.2, -27 - h / 2, 4, h / 2 + 3, x * 0.06, 0, TAU));
      fill(() => c.ellipse(k * 23, 8 + 3 * Math.sin(t * 7), 11, 6, k * 0.7, 0, TAU));
      break;
    case "feelers":
      c.beginPath();
      c.moveTo(k * 6, -24); c.quadraticCurveTo(k * 8, -42, k * 17, -45);
      c.stroke();
      fill(() => c.arc(k * 17, -45, 4, 0, TAU));
      break;
    case "fins": fill(() => { c.moveTo(k * 16, 2); c.quadraticCurveTo(k * 40, -12 + 4 * Math.sin(t * 6), k * 38, 12); c.quadraticCurveTo(k * 26, 8, k * 17, 16); }); break;
    case "arms": for (const at of [14, 24, 34]) { c.beginPath(); c.moveTo(k * 8, at); c.quadraticCurveTo(k * (26 + 3 * Math.sin(t * 5 + at)), at + 2, k * 27, at - 12); c.stroke(); } break;
    case "gills": for (const a of [-0.75, -0.2, 0.35]) fill(() => c.ellipse(k * (20 + 9 * Math.cos(a)), -10 + 22 * Math.sin(a), 11, 3.8, k * a, 0, TAU)); break;
    case "casque": if (k > 0) fill(() => { c.moveTo(-15, -20); c.quadraticCurveTo(-6, -50, 12, -40); c.quadraticCurveTo(8, -30, 16, -18); }); break;
    case "claws":
      c.beginPath(); c.moveTo(k * 16, 8); c.lineTo(k * 30, -6); c.stroke();
      c.beginPath(); c.arc(k * 32, -16, 10, k > 0 ? -1.1 : -1.5, (k > 0 ? -1.1 : -1.5) + TAU - 0.9); c.lineTo(k * 32, -16); c.closePath(); c.fill();
      break;
    case "wool":
      for (const [x, y, r] of [[4, -31, 9], [14, -25, 8], [19, -14, 7]]) fill(() => c.arc(k * x, y, r, 0, TAU));
      fill(() => c.ellipse(k * 26, -6, 9, 4.5, k * 0.5, 0, TAU));
      break;
    case "horns":
      fill(() => { c.moveTo(k * 5, -25); c.quadraticCurveTo(k * 8, -40, k * 20, -46); c.quadraticCurveTo(k * 17, -32, k * 14, -22); });
      fill(() => { c.moveTo(k * 18, 4); c.lineTo(k * 40, -14 + 5 * Math.sin(t * 7)); c.lineTo(k * 34, 10); });
      break;
    default: stamp(c, matterPicture(tone.matter), k * 14, -36, 14);
  }
}
export function ghost(c: Ctx, id: string, tone: Tone, x: number, y: number, size: number, t: number, a: number, shocked: boolean, dark: boolean) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha *= clamp(a);
  stamp(c, dark ? moonlight() : glowOf(tone, false), x, y + 4 * size, 150 * size, { a: dark ? 0.6 : 0.9, add: dark });
  c.translate(x, y);
  c.rotate(Math.sin(t * 2.4) * 0.12);
  c.scale(size, size);
  c.fillStyle = "rgba(255,255,255,.96)";
  c.strokeStyle = "rgba(255,255,255,.96)";
  c.lineWidth = 3;
  c.lineCap = c.lineJoin = "round";
  feature(c, id, tone, t);
  c.beginPath();
  c.moveTo(-20, 0);
  c.bezierCurveTo(-22, -34, 22, -34, 20, 0);
  c.bezierCurveTo(20, 22, 12 + Math.sin(t * 5) * 5, 34, 2 + Math.sin(t * 4) * 9, 52);
  c.bezierCurveTo(-3, 34, -20, 24, -20, 0);
  c.fill();
  // Its edge, where the page behind it is as pale as it is.
  c.lineWidth = 1.2;
  c.strokeStyle = rgba(tone.ink, dark ? 0.25 : 0.5);
  c.stroke();
  c.fillStyle = "#1b2850";
  for (const k of [-7, 7]) { c.beginPath(); c.ellipse(k, -7, shocked ? 3.6 : 2.6, shocked ? 4.6 : 3.2, 0, 0, TAU); c.fill(); }
  c.beginPath();
  c.ellipse(0, 3, shocked ? 3.4 : 2, shocked ? 4.6 : 1.4, 0, 0, TAU);
  c.fill();
  c.restore();
}
