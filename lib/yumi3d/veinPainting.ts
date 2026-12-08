import type { Rand } from "./seeded";

/* =========================================================
   The X-ray skins' veins, painted (Chi, 2026-12-07: 透視標本玻璃)

   Painted in a worker (veinWorker.ts), or on the page where a worker
   cannot paint. A canvas drawn on the page is rasterized by the GPU,
   and these few hundred soft strokes kept it busy 1.7 to 5.7 s on the
   first X-ray try-on, every frame of the app waiting behind them
   (2026-12-07). Drawn by the CPU on the page, the longest frame was
   0.6 s; in a worker, none of it is on the page. So this file has no
   three.js and no DOM: only the strokes.
   ========================================================= */

export type VeinPalette = { vein: string; capillary: string; edge: string; blooms: [string, string] };
export type VeinContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export const VEIN_WIDTH = 2048;
export const VEIN_HEIGHT = 512;

/* The veins, painted once: three trunks along the C that taper as they go,
   branching into finer vessels with a node at each fork and a bright core
   down the larger ones; capillaries between; pale nerve cords with their
   ganglia; little blossoms like the mantis' garden. */
export function paintVeins(ctx: VeinContext, p: VeinPalette, rand: Rand, w = VEIN_WIDTH, h = VEIN_HEIGHT) {
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Each stroke three times, so what crosses the seam round the tube joins up.
  const stroke = (points: Array<[number, number]>, width: number, style: string, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const dy of [-h, 0, h]) points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + dy) : ctx.moveTo(x, y + dy)));
    ctx.stroke();
  };
  const dot = (x: number, y: number, r: number, style: string, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = style;
    ctx.beginPath();
    for (const dy of [-h, 0, h]) { ctx.moveTo(x + r, y + dy); ctx.arc(x, y + dy, r, 0, Math.PI * 2); }
    ctx.fill();
  };
  const forks: Array<[number, number, number]> = [];
  const grow = (x: number, y: number, angle: number, width: number, length: number, depth: number) => {
    const points: Array<[number, number]> = [[x, y]];
    const step = 6;
    for (let travelled = 0; travelled < length; travelled += step) {
      angle += (rand() - 0.5) * 0.34;
      x += Math.cos(angle) * step;
      y += Math.sin(angle) * step * 0.55;
      points.push([x, y]);
      if (depth < 4 && rand() < 0.045 + depth * 0.015) {
        const side = rand() < 0.5 ? -1 : 1;
        const along = travelled / length;
        forks.push([x, y, width * (1 - along * 0.6)]);
        grow(x, y, angle + side * (0.55 + rand() * 0.7), width * (1 - along * 0.6) * (0.5 + rand() * 0.15), length * (0.22 + rand() * 0.25), depth + 1);
      }
    }
    // A soft glow under the vessel, then the vessel in runs that narrow toward its end.
    stroke(points, width * 3.2, p.vein, 0.1);
    const RUN = 12;
    const runs = Math.ceil((points.length - 1) / RUN);
    for (let r = 0; r < runs; r += 1) {
      const taper = 1 - (r / runs) * 0.6;
      stroke(points.slice(r * RUN, r * RUN + RUN + 1), width * taper, depth < 2 ? p.vein : p.capillary, 0.95 - depth * 0.08);
    }
    // Light down the middle of a full vessel.
    if (width > 1.8) stroke(points.slice(0, Math.ceil(points.length * 0.7)), width * 0.26, "#ffffff", 0.32);
  };
  for (let i = 0; i < 3; i += 1) grow(-20, h * (0.16 + i * 0.3 + rand() * 0.08), (rand() - 0.5) * 0.3, 4.8 - i * 0.8, w + 80, 0);
  for (const [x, y, r] of forks) dot(x, y, Math.max(1.1, r * 0.85), p.vein, 0.9);

  // Nerve cords: long, slow, pale, with a ganglion now and then.
  for (let i = 0; i < 4; i += 1) {
    const y0 = h * (0.08 + i * 0.25 + rand() * 0.05);
    const phase = rand() * Math.PI * 2;
    const points: Array<[number, number]> = [];
    for (let x = -20; x <= w + 20; x += 8) points.push([x, y0 + Math.sin(x * 0.006 + phase) * 26 + Math.sin(x * 0.021 + phase * 2) * 7]);
    stroke(points, 3.2, p.edge, 0.12);
    stroke(points, 0.9, p.edge, 0.6);
    for (let k = 0; k < points.length; k += 18 + Math.floor(rand() * 10)) {
      const [x, y] = points[k];
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = p.edge;
      ctx.beginPath();
      ctx.ellipse(x, y, 4.2 + rand() * 2, 2.4 + rand(), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Capillaries: short, fine, everywhere.
  for (let i = 0; i < 220; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const points: Array<[number, number]> = [[x, y]];
    let a = rand() * Math.PI * 2;
    let px = x;
    let py = y;
    for (let k = 0; k < 7; k += 1) { a += (rand() - 0.5) * 1.1; px += Math.cos(a) * 8; py += Math.sin(a) * 5; points.push([px, py]); }
    stroke(points, 0.5 + rand() * 0.6, p.capillary, 0.24);
  }
  // Blossoms: five petals round a dot.
  for (let i = 0; i < 90; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 2 + rand() * 2.2;
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = rand() < 0.6 ? p.blooms[1] : p.blooms[0];
    ctx.beginPath();
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * Math.PI * 2;
      ctx.moveTo(x + Math.cos(a) * r + r * 0.62, y + Math.sin(a) * r);
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.62, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
