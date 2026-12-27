/* =========================================================
   One form into another where it stands (Chi, 2026-12-26: 原地變身)

   The landing's five forms were simply swapped under the finger, with
   nothing of an evolution to see, and the app's own film takes the whole
   screen for eight seconds: too much for somebody looking through them. So
   a second and a half on a canvas over Yumi's stage: grains of its
   element's light spiral in and close round it, inside them its shadow, lit
   white, flickers between the form it had and the one it is getting, and
   the light opens from the middle on the new one, alive.

   The light also hides the work. The new form is built and made ready under
   it (lib/landing/petHome.ts, `wear`), the first time for longer than the
   light needs: it stays closed, breathing, until told to open. A plain 2D
   canvas, so that nothing here asks anything of the driver while the form
   does.
   ========================================================= */

const GATHER = 0.36;
/** From closed, the least time the two forms flicker for. */
const MORPH = 0.62;
const OPEN = 0.54;
/** Of opening: it can be seen again, and may greet. */
const SEEN = 0.45;
/** A frame that came late moves the light no further than this, so a long one is never a jump. */
const STEP = 1 / 28;
const GRAINS = 76;

export type FormChange = {
  /**
   * Closes the light round it; resolved once nothing under it is seen.
   * Asked again before it has opened, it turns towards the newer form.
   */
  begin(from: string, to: string): Promise<void>;
  /** Opens on whoever is under it now; resolved as soon as they are seen. */
  open(): Promise<void>;
  dispose(): void;
};

type Rgb = readonly [number, number, number];
const rgbOf = (hex: string): Rgb => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const towards = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t)) as unknown as Rgb;
const ink = ([r, g, b]: Rgb, alpha: number) => `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
const WHITE: Rgb = [255, 255, 255];
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const easeOut = (x: number) => 1 - (1 - clamp(x)) ** 3;

export function createFormChange(canvas: HTMLCanvasElement, { tint: hex, night }: { tint: string; night: boolean }): FormChange | null {
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  const tint = rgbOf(hex);
  /* By day a deeper light than the stage, so a white figure stands out in it; by night the dark itself, lit from within. */
  const body = night ? towards(tint, [13, 27, 50], 0.7) : towards(tint, WHITE, 0.34);
  const rim = night ? towards(tint, WHITE, 0.3) : towards(tint, WHITE, 0.62);

  let phase: "idle" | "gather" | "hold" | "open" = "idle";
  let cover = 0, held = 0, opened = 0, clock = 0, last = 0, frame = 0, disposed = false, mayOpen = false;
  let from = "", to = "";
  let covered: Array<() => void> = [], seen: Array<() => void> = [];
  const settle = (list: Array<() => void>) => { for (const done of list.splice(0)) done(); };

  /* A form's picture as a white figure with its light round it. */
  const figures = new Map<string, HTMLCanvasElement>();
  function figure(url: string) {
    if (figures.has(url) || !url) return;
    const image = new Image();
    image.onload = () => {
      if (disposed) return;
      const side = 440, pad = 44;
      const flat = document.createElement("canvas"), lit = document.createElement("canvas");
      flat.width = flat.height = lit.width = lit.height = side + pad * 2;
      const a = flat.getContext("2d"), b = lit.getContext("2d");
      if (!a || !b) return;
      a.drawImage(image, pad, pad, side, side);
      a.globalCompositeOperation = "source-in";
      a.fillStyle = "#ffffff";
      a.fillRect(0, 0, flat.width, flat.height);
      b.shadowColor = ink(WHITE, 0.9);
      b.shadowBlur = 34;
      b.drawImage(flat, 0, 0);
      figures.set(url, lit);
    };
    image.src = url;
  }

  const grain = document.createElement("canvas");
  grain.width = grain.height = 32;
  const speck = grain.getContext("2d");
  if (speck) {
    const glow = speck.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.22, ink(night ? towards(tint, WHITE, 0.55) : tint, 0.95));
    glow.addColorStop(1, ink(tint, 0));
    speck.fillStyle = glow;
    speck.fillRect(0, 0, 32, 32);
  }
  const grains = Array.from({ length: GRAINS }, (_, i) => {
    const r = (n: number) => { const x = Math.sin((i + 1) * n) * 43758.5453; return x - Math.floor(x); };
    return { angle: r(12.9898) * Math.PI * 2, far: 1.5 + r(78.233) * 0.9, near: 0.82 + r(37.719) * 0.42, tilt: (r(4.1414) - 0.5) * 1.1, speed: 2.4 + r(9.7331) * 2.6, size: 3 + r(26.651) * 7, late: r(63.7264) * 0.3 };
  });

  let width = 0, height = 0;
  function sized() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === width && h === height && canvas.width) return;
    width = w; height = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    pen!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    const g = pen!;
    g.clearRect(0, 0, width, height);
    if (phase === "idle") return;
    const x = width / 2, y = height / 2, R = Math.min(width * 0.4, height * 0.42);
    const reach = Math.hypot(width, height) / 2;
    const out = phase === "open" ? opened : 0;
    const shut = smooth(cover);

    // The light it is in: whole at the middle, thin at the corners; as it opens, from the middle.
    const hole = easeOut(out) * reach * 1.15, spread = Math.max(1, (0.35 + 0.65 * shut) * reach * 1.1);
    const veil = g.createRadialGradient(x, y, 0, x, y, Math.max(spread, hole + 2));
    const span = Math.max(spread, hole + 2), at = (r: number) => clamp(r / span);
    const fade = 1 - smooth(out);
    if (out > 0) {
      veil.addColorStop(0, ink(body, 0));
      veil.addColorStop(at(hole * 0.62), ink(rim, 0));
      veil.addColorStop(at(hole * 0.94), ink(WHITE, 0.9 * fade));
      veil.addColorStop(at(hole + 1), ink(rim, 0.95 * fade));
      veil.addColorStop(1, ink(body, 0.5 * fade));
    } else {
      veil.addColorStop(0, ink(night ? towards(tint, [30, 62, 110], 0.45) : towards(body, WHITE, 0.3), shut));
      veil.addColorStop(at(R * 0.7), ink(body, shut));
      veil.addColorStop(at(R * 1.28), ink(body, shut));
      veil.addColorStop(1, ink(rim, 0.35 * shut));
    }
    g.fillStyle = veil;
    g.fillRect(0, 0, width, height);

    // Rays turning slowly behind the figure.
    if (shut > 0.5 && out < 0.5) {
      const strength = (shut - 0.5) * 2 * (1 - out * 2) * 0.34;
      g.save();
      g.translate(x, y);
      g.rotate(clock * 0.7);
      const ray = g.createRadialGradient(0, 0, R * 0.15, 0, 0, R * 1.5);
      ray.addColorStop(0, ink(WHITE, strength));
      ray.addColorStop(1, ink(WHITE, 0));
      g.fillStyle = ray;
      for (let i = 0; i < 12; i += 1) {
        g.rotate(Math.PI / 6);
        const half = 0.055 + 0.03 * Math.sin(clock * 3 + i * 1.7);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(-half) * R * 1.5, Math.sin(-half) * R * 1.5);
        g.lineTo(Math.cos(half) * R * 1.5, Math.sin(half) * R * 1.5);
        g.fill();
      }
      g.restore();
    }

    // The far half of the grains, the figure, then the near half over it.
    const orbit = (behind: boolean) => {
      const inward = phase === "gather" ? cover : 1;
      for (const one of grains) {
        const come = smooth((inward - one.late) / (1 - one.late));
        const turn = one.angle + clock * one.speed + come * 2.2;
        const deep = Math.sin(turn);
        if (deep < 0 !== behind) continue;
        const wide = R * (one.far + (one.near - one.far) * come + easeOut(out) * one.far * 0.9);
        const px = x + Math.cos(turn) * wide, py = y + (deep * 0.34 + one.tilt) * wide;
        const size = one.size * (1 + deep * 0.35);
        g.globalAlpha = clamp(come * 1.6) * (1 - smooth(out)) * (behind ? 0.6 : 1);
        g.drawImage(grain, px - size, py - size, size * 2, size * 2);
      }
      g.globalAlpha = 1;
    };
    orbit(true);
    const old = figures.get(from), next = figures.get(to);
    const m = clamp(held / MORPH);
    const flicker = clamp(m * 1.15 + 0.62 * Math.sin(m * m * 21) * (1 - m) * (m > 0.06 ? 1 : 0));
    const present = smooth((shut - 0.35) / 0.65) * (1 - smooth(out / 0.4));
    const breath = 1 + 0.025 * Math.sin(clock * 9);
    const stamp = (one: HTMLCanvasElement | undefined, alpha: number, scale: number) => {
      if (!one || alpha <= 0.01) return;
      const side = R * 1.9 * scale * (528 / 440);
      g.globalAlpha = alpha;
      g.drawImage(one, x - side / 2, y - side / 2, side, side);
      g.globalAlpha = 1;
    };
    stamp(old, present * (1 - flicker), (1 - 0.14 * flicker) * breath);
    stamp(next, present * flicker, (0.8 + 0.2 * flicker) * breath * (1 + 0.12 * easeOut(out)));
    orbit(false);

    // As it opens: a flash, and a ring going out.
    if (out > 0) {
      g.fillStyle = ink(WHITE, (night ? 0.45 : 0.72) * (1 - smooth(out / 0.3)));
      g.fillRect(0, 0, width, height);
      g.lineWidth = 1 + 5 * (1 - out);
      g.strokeStyle = ink(night ? towards(tint, WHITE, 0.5) : tint, 0.8 * (1 - smooth(out)));
      g.beginPath();
      g.arc(x, y, R * (0.5 + 1.25 * easeOut(out)), 0, Math.PI * 2);
      g.stroke();
    }
  }

  function step(now: number) {
    frame = 0;
    if (disposed) return;
    const dt = Math.min(STEP, last ? (now - last) / 1000 : 0);
    last = now;
    clock += dt;
    if (phase === "gather") {
      cover = Math.min(1, cover + dt / GATHER);
      if (cover === 1) phase = "hold";
    } else if (phase === "hold") {
      held += dt;
      if (mayOpen && held >= MORPH) { phase = "open"; opened = 0; }
    } else if (phase === "open") {
      opened = Math.min(1, opened + dt / OPEN);
      if (opened >= SEEN) settle(seen);
      if (opened === 1) { phase = "idle"; cover = 0; }
    }
    sized();
    draw();
    // After it is drawn: only then is nothing under it seen.
    if (phase === "hold") settle(covered);
    if (phase !== "idle") frame = requestAnimationFrame(step);
  }

  return {
    begin(was, next) {
      figure(was);
      figure(next);
      mayOpen = false;
      if (phase === "hold" || (phase === "gather" && from)) {
        // Already on its way: from whichever of the two it was nearer to.
        if (phase === "hold" && held > MORPH * 0.5) from = to;
        to = next;
        held = 0;
      } else {
        cover = phase === "open" ? 1 - opened : 0;
        from = was;
        to = next;
        held = opened = 0;
        phase = "gather";
      }
      settle(seen);
      return new Promise<void>(done => {
        if (disposed) { done(); return; }
        covered.push(done);
        if (!frame) { last = 0; frame = requestAnimationFrame(step); }
      });
    },
    open() {
      mayOpen = true;
      if (disposed || phase === "idle") return Promise.resolve();
      return new Promise<void>(done => { seen.push(done); });
    },
    dispose() {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      phase = "idle";
      pen.clearRect(0, 0, width, height);
      settle(covered);
      settle(seen);
      covered = [];
      seen = [];
      figures.clear();
    },
  };
}
