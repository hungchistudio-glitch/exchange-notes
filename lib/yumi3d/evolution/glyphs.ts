/* =========================================================
   Glyphs of an old script, made up (Chi, 2026-12-19: 古文字編譯 · 封印解除)

   The evolution's tech-myth look writes in a script nobody reads: the
   capsule's seal ring carries it, the studio's glyphs orbit the cocoon and
   are compiled into it, and the new form's name is decoded out of it. No
   real script is quoted and no font is fetched: each glyph is a handful of
   strokes on a 10 × 10 grid, drawn from a seed, in the manner of seal
   script (square, balanced, often mirrored, every stroke one width).

   Pure arithmetic: the same seed is the same glyph on the server, in the
   page (SVG) and in the studio (a canvas atlas).
   ========================================================= */

/** A stroke: a polyline on the 10 × 10 grid, as [x0, y0, x1, y1, …]. */
export type Stroke = readonly number[];

function seeded(seed: number) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The strokes of glyph `seed`, inside 1..9 on both axes. */
export function glyph(seed: number): Stroke[] {
  const random = seeded(seed + 1);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
  const strokes: Stroke[] = [];
  const mirrored = random() < 0.55;

  // A frame, or part of one: seal script likes its glyphs boxed in.
  const frame = pick(["none", "box", "top", "sides", "open"] as const);
  if (frame === "box") strokes.push([2, 2, 8, 2, 8, 8, 2, 8, 2, 2]);
  else if (frame === "top") strokes.push([1.5, 2, 8.5, 2]);
  else if (frame === "sides") strokes.push([2, 1.5, 2, 8.5], [8, 1.5, 8, 8.5]);
  else if (frame === "open") strokes.push([2, 8.5, 2, 2, 8, 2, 8, 8.5]);

  const left: Stroke[] = [];
  const parts = 2 + Math.floor(random() * 3);
  for (let i = 0; i < parts; i += 1) {
    const x = 2.5 + Math.round(random() * 4) * 0.5;
    const y = 2.5 + Math.round(random() * 9) * 0.5;
    switch (pick(["bar", "post", "hook", "meander", "cell", "fork", "wave"] as const)) {
      case "bar": left.push([x - 1, y, 5, y]); break;
      case "post": left.push([x, Math.max(1.5, y - 2.5), x, Math.min(8.5, y + 2)]); break;
      case "hook": left.push([x, y - 2, x, y + 1.5, x + 1.5, y + 1.5]); break;
      case "meander": left.push([x + 1.5, y - 1.5, x - 0.5, y - 1.5, x - 0.5, y + 1, x + 1, y + 1, x + 1, y]); break;
      case "cell": left.push([x - 0.5, y - 1, x + 1, y - 1, x + 1, y + 0.5, x - 0.5, y + 0.5, x - 0.5, y - 1]); break;
      case "fork": left.push([x, y + 2, x, y], [x, y, x - 1.2, y - 1.6], [x, y, x + 1.2, y - 1.6]); break;
      case "wave": left.push([x - 1.5, y, x - 0.75, y - 0.8, x, y, x + 0.75, y + 0.8, x + 1.5, y]); break;
    }
  }
  const clamp = (v: number) => Math.min(9, Math.max(1, v));
  for (const stroke of left) {
    const kept = stroke.map(clamp);
    strokes.push(kept);
    // Balanced as seal script is: what is on the left is on the right too.
    if (mirrored) strokes.push(kept.map((v, i) => (i % 2 === 0 ? 10 - v : v)));
  }
  // A spine down the middle holds a mirrored glyph together.
  if (mirrored && random() < 0.6) strokes.push([5, 1.5 + random() * 2, 5, 6.5 + random() * 2]);
  return strokes;
}

/** An SVG path of the glyph, `size` px across. */
export function glyphPath(seed: number, size = 10): string {
  const k = size / 10;
  const r = (v: number) => Math.round(v * k * 100) / 100;
  return glyph(seed)
    .map(stroke => {
      let d = `M${r(stroke[0])} ${r(stroke[1])}`;
      for (let i = 2; i < stroke.length; i += 2) d += `L${r(stroke[i])} ${r(stroke[i + 1])}`;
      return d;
    })
    .join("");
}

/** A seed for each character of a text, so a name always decodes from the same glyphs. */
export function seedsOf(text: string, salt = 0): number[] {
  return Array.from(text).map((char, i) => ((char.codePointAt(0) ?? 0) * 131 + i * 977 + salt * 7919) % 100_000);
}

/**
 * The glyphs drawn white into a square canvas, `columns` × `columns` cells of
 * `cell` px, for the studio's atlas: a faint wide stroke under a sharp one.
 */
export function drawGlyphAtlas(canvas: { getContext(kind: "2d"): CanvasRenderingContext2D | null; width: number; height: number }, seeds: readonly number[], columns: number, cell: number) {
  const context = canvas.getContext("2d");
  if (!context) return false;
  canvas.width = canvas.height = columns * cell;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.lineCap = "round";
  context.lineJoin = "round";
  const k = (cell * 0.78) / 10;
  const pad = cell * 0.11;
  seeds.slice(0, columns * columns).forEach((seed, index) => {
    const ox = (index % columns) * cell + pad;
    const oy = Math.floor(index / columns) * cell + pad;
    const strokes = glyph(seed);
    for (const [width, alpha] of [[cell * 0.16, 0.22], [cell * 0.065, 1]] as const) {
      context.strokeStyle = `rgba(255,255,255,${alpha})`;
      context.lineWidth = width;
      context.beginPath();
      for (const stroke of strokes) {
        context.moveTo(ox + stroke[0] * k, oy + stroke[1] * k);
        for (let i = 2; i < stroke.length; i += 2) context.lineTo(ox + stroke[i] * k, oy + stroke[i + 1] * k);
      }
      context.stroke();
    }
  });
  return true;
}
