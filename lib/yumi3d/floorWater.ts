/* =========================================================
   The homes' floor as endless water (Chi, 2026-12-07: 透視無邊地面)

   Home's rings used to be drawn only inside Yumi's reflection: below the
   line she stands on and within a box her width, so their back halves were
   never there and their sides stopped dead. Now the floor is a plane seen
   in perspective, running back to a horizon at her eye (the camera looks at
   her straight on, so that is where the horizon is) and forward past the
   screen's foot. A ring is a circle on that plane: its back half recedes
   toward the horizon, flatter and finer the further it goes, and its front
   half swells toward the reader and leaves the screen by its sides and its
   foot. Nothing cuts it; it ends where it is finer than a pixel, or old.

   Lengths on the floor are measured in CSS px as they are at the floor
   line, where the pressing is the old TILT, so a ring leaves her exactly as
   it used to. With H the floor line's height under the horizon on screen,
   the floor line lies at depth Z0 = H / TILT, and a floor point (u, z)
   (u across, from the vanishing point; z away from the reader) is drawn at
     x = vanishX + u · Z0 / z,   y = horizon + H · Z0 / z.

   This file is the arithmetic, for the CPU: the region a ring needs drawn
   and the height under a key that floats on the water. `floorWaterChunk` is
   the same arithmetic in GLSL for ground.ts's shaders; keep the two alike.
   ========================================================= */

/** How the floor is pressed at the line she stands on: the radar pad's scaleY(0.26). */
export const FLOOR_TILT = 0.27;
/** How fast a ring runs out, floor px per second. */
export const FLOOR_SPEED = 150;
/** A ring's life on the endless floor, seconds: long enough to leave the screen. */
export const FLOOR_LIFE = 5.2;
/** The smallest height of the floor line under the horizon, CSS px. */
const MIN_RISE = 40;

export type FloorView = {
  /** The horizon, CSS px from the canvas's top. */
  horizon: number;
  /** The line she stands on, CSS px from the canvas's top. */
  floorY: number;
  /** The vanishing point's x, CSS px. */
  vanishX: number;
};

export type FloorRipple = { x: number; age: number; strength: number };

/** The floor line's height under the horizon, and its depth. */
export function floorDepth(view: FloorView) {
  const rise = Math.max(MIN_RISE, view.floorY - view.horizon);
  return { rise, z0: rise / FLOOR_TILT };
}

/** Where a screen point lies on the floor, or null above the horizon. */
export function onFloor(view: FloorView, x: number, y: number) {
  const { rise, z0 } = floorDepth(view);
  const below = y - (view.floorY - rise);
  if (below <= 0.5) return null;
  const z = (z0 * rise) / below;
  return { u: ((x - view.vanishX) * z) / z0, z };
}

/** Where a floor point is drawn, or null behind the reader. */
export function onScreen(view: FloorView, u: number, z: number) {
  if (z <= 1e-3) return null;
  const { rise, z0 } = floorDepth(view);
  return { x: view.vanishX + (u * z0) / z, y: view.floorY - rise + (rise * z0) / z };
}

/** A ring's train of waves at distance d from its source, its front at f: height and slope along d. */
export function packet(d: number, f: number): [number, number] {
  const w = 8 + f * 0.035;
  const k = 0.46 - Math.min(f, 300) * 0.0005;
  const x = d - f;
  const g = Math.exp(-(x * x) / (w * w));
  return [g * Math.cos(x * k), g * ((-2 * x) / (w * w) * Math.cos(x * k) - k * Math.sin(x * k))];
}

/** How strong a ring still is: weaker as it spreads, and gone at the end of its life. */
export function ringWeight(age: number, strength: number, life = FLOOR_LIFE) {
  const f = age * FLOOR_SPEED;
  return strength * Math.pow(Math.max(0, 1 - age / life), 1.5) / Math.sqrt(1 + f / 70);
}

/** How far a ring's train reaches either side of its front. */
export function ringHalfWidth(f: number) {
  return 3 * (8 + f * 0.035);
}

/**
 * The water's height and its slope across the screen at a point of the line
 * she stands on (x in CSS px): what lifts and tips a key that floats there.
 */
export function floorLineWave(view: FloorView, ripples: readonly FloorRipple[], x: number, life = FLOOR_LIFE) {
  let height = 0;
  let slope = 0;
  for (const ripple of ripples) {
    if (ripple.strength <= 0) continue;
    const f = ripple.age * FLOOR_SPEED;
    const d = Math.abs(x - ripple.x);
    const [h, dh] = packet(d, f);
    const weight = ringWeight(ripple.age, ripple.strength, life);
    height += h * weight;
    slope += dh * weight * Math.sign(x - ripple.x);
  }
  return { height, slope };
}

/**
 * The screen rectangle a ring needs drawn (its whole train, inside and all),
 * clipped to `view`: the circle's outline sampled, plus where it crosses the
 * screen's foot, since the part nearer than that is never seen.
 */
export function ringBounds(
  view: FloorView,
  ripple: FloorRipple,
  clip: { x0: number; y0: number; x1: number; y1: number },
) {
  const { rise, z0 } = floorDepth(view);
  const horizon = view.floorY - rise;
  const f = ripple.age * FLOOR_SPEED;
  const r = f + ringHalfWidth(f);
  const su = ripple.x - view.vanishX;
  /* The depth the screen's foot shows. */
  const footZ = clip.y1 > horizon + 0.5 ? (z0 * rise) / (clip.y1 - horizon) : z0;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const take = (x: number, y: number) => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  };
  const steps = 32;
  for (let i = 0; i < steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const z = z0 + r * Math.sin(a);
    if (z < footZ) continue;
    const p = onScreen(view, su + r * Math.cos(a), z);
    if (p) take(p.x, p.y);
  }
  /* Where the circle crosses the screen's foot. */
  const across = r * r - (footZ - z0) * (footZ - z0);
  if (across >= 0) {
    const half = Math.sqrt(across);
    for (const u of [su - half, su + half]) {
      const p = onScreen(view, u, footZ);
      if (p) take(p.x, p.y);
    }
    /* Between those two the ring's inside reaches the foot all along. */
    take(x0, clip.y1);
  }
  if (!Number.isFinite(x0)) return null;
  const box = {
    x0: Math.max(clip.x0, Math.floor(x0 - 2)),
    y0: Math.max(clip.y0, Math.floor(Math.max(y0, horizon) - 2)),
    x1: Math.min(clip.x1, Math.ceil(x1 + 2)),
    y1: Math.min(clip.y1, Math.ceil(y1 + 2)),
  };
  return box.x1 - box.x0 > 2 && box.y1 - box.y0 > 2 ? box : null;
}

/* The same arithmetic for the shaders (ground.ts). `packet` is shared with
   the plinth's water, which declares it first. Uniforms it reads: uFloorY,
   uHorizon, uVanishX, uRipples[], uLife. */
export function floorWaterChunk(ripples: number) {
  return /* glsl */ `
  /* A screen point on the floor: (u, z), and the floor px per screen px there. */
  vec3 floorAt(vec2 px) {
    float rise = max(${MIN_RISE.toFixed(1)}, uFloorY - uHorizon);
    float z0 = rise / ${FLOOR_TILT.toFixed(2)};
    float below = px.y - (uFloorY - rise);
    float z = z0 * rise / max(below, 0.5);
    float u = (px.x - uVanishX) * z / z0;
    /* Across, a screen px is z / z0 of the floor; along, z² / (z0 · rise). */
    return vec3(u, z, max(z / z0, z * z / (z0 * rise)));
  }

  /* The floor's height at a floor point, and its slope across (u) and away (z). */
  vec3 floorWave(vec2 q, float z0) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < ${ripples}; i++) {
      vec3 ripple = uRipples[i];
      if (ripple.z <= 0.0) continue;
      float f = ripple.y * ${FLOOR_SPEED.toFixed(1)};
      vec2 s = vec2(ripple.x - uVanishX, z0);
      vec2 away = q - s;
      float d = length(away);
      if (abs(d - f) > 3.0 * (8.0 + f * 0.035)) continue;
      float weight = ripple.z * pow(max(0.0, 1.0 - ripple.y / uLife), 1.5) * inversesqrt(1.0 + f / 70.0);
      vec2 wave = packet(d, f) * weight;
      sum += vec3(wave.x, (d > 0.001 ? away / d : vec2(0.0)) * wave.y);
    }
    return sum;
  }

  /* Where a ring's waves are finer than a pixel (far back), what is left of
     it: the band its train covers, as one soft line, so the back half still
     runs on to the horizon rather than vanishing behind her. */
  float floorEnvelope(vec2 q, float z0) {
    float sum = 0.0;
    for (int i = 0; i < ${ripples}; i++) {
      vec3 ripple = uRipples[i];
      if (ripple.z <= 0.0) continue;
      float f = ripple.y * ${FLOOR_SPEED.toFixed(1)};
      float w = 8.0 + f * 0.035;
      float x = length(q - vec2(ripple.x - uVanishX, z0)) - f;
      if (abs(x) > 3.0 * w) continue;
      float weight = ripple.z * pow(max(0.0, 1.0 - ripple.y / uLife), 1.5) * inversesqrt(1.0 + f / 70.0);
      sum += weight * exp(-x * x / (w * w));
    }
    return sum;
  }
`;
}
