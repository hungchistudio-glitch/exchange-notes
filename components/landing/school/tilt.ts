/* =========================================================
   Which way the phone is tipped, for the first screen's depth
   (Chi, 2026-12-06: 傾斜手機有景深)

   The layers of the first screen part a little as the phone is tipped:
   the near fish move with it and the far against it, the Earth turns, the
   light underneath slides the other way and the words float a little over
   it all (FishSchool.tsx). This says how far it is tipped, -1..1 each
   way, in the screen's axes (x right, y down), relative to how it has
   been held for the last few seconds: nobody holds a phone level, and
   holding it still lets the layers settle.

   The landing never asks for the phone's motion (Chi, 2026-11-23: 不要在
   主頁詢問): it listens, and where a browser sends the readings without
   asking (most Android phones), it has them. Where none come (an iPhone
   that has not been allowed, a computer), the finger or the pointer leans
   the layers instead, and with neither they drift slowly on their own, so
   the depth is still seen. Nothing here is sent anywhere.
   ========================================================= */

export type Tilt = { x: number; y: number };

export type TiltSource = {
  /** How far it is tipped now, smoothed; `now` in ms. */
  read(now: number): Tilt;
  dispose(): void;
};

const RAD = Math.PI / 180;
/** Degrees of tipping that are a whole lean. */
const FULL_DEGREES = 18;
/** How long a new way of holding the phone takes to become level, s. */
const SETTLE_SECONDS = 3.2;
/** How quickly the layers follow, per second. */
const FOLLOW = 5;

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/** The phone's reading in the screen's axes, -1..1 per FULL_DEGREES. */
export function tiltFromOrientation(beta: number, gamma: number, screenAngle: number): Tilt {
  const x = Math.sin(gamma * RAD) / Math.sin(FULL_DEGREES * RAD);
  const y = Math.sin(beta * RAD) / Math.sin(FULL_DEGREES * RAD);
  const a = (((screenAngle % 360) + 360) % 360) * RAD;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: x * c + y * s, y: -x * s + y * c };
}

/** A slow drift of its own, for when nothing leans the layers. */
export function idleDrift(now: number): Tilt {
  const t = now / 1000;
  return { x: 0.32 * Math.sin(t * 0.37), y: 0.22 * Math.sin(t * 0.29 + 1.3) };
}

export function createTilt(win: Window): TiltSource {
  const target: Tilt = { x: 0, y: 0 };
  const shown: Tilt = { x: 0, y: 0 };
  let neutral: Tilt | null = null;
  let lastReading = 0;
  let lastPointer = -Infinity;
  const pointer: Tilt = { x: 0, y: 0 };
  let last = 0;

  const onOrientation = (event: DeviceOrientationEvent) => {
    if (event.beta === null || event.gamma === null) return;
    const angle = win.screen?.orientation?.angle ?? 0;
    const raw = tiltFromOrientation(event.beta, event.gamma, angle);
    const now = win.performance.now();
    const dt = lastReading ? Math.min(0.25, (now - lastReading) / 1000) : 0;
    lastReading = now;
    if (!neutral) neutral = { ...raw };
    const k = 1 - Math.exp(-dt / SETTLE_SECONDS);
    neutral.x += (raw.x - neutral.x) * k;
    neutral.y += (raw.y - neutral.y) * k;
    target.x = clamp(raw.x - neutral.x);
    target.y = clamp(raw.y - neutral.y);
  };
  const onPointer = (event: PointerEvent) => {
    pointer.x = clamp((event.clientX / Math.max(1, win.innerWidth)) * 2 - 1);
    pointer.y = clamp((event.clientY / Math.max(1, win.innerHeight)) * 2 - 1);
    lastPointer = win.performance.now();
  };
  win.addEventListener("deviceorientation", onOrientation);
  win.addEventListener("pointermove", onPointer, { passive: true });
  win.addEventListener("pointerdown", onPointer, { passive: true });

  return {
    read(now) {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      // The phone, while it speaks; else the finger, for a few seconds after
      // it moved; else the drift.
      const phone = lastReading && now - lastReading < 1500;
      let aim: Tilt;
      if (phone) aim = target;
      else if (now - lastPointer < 4000) aim = { x: pointer.x * 0.7, y: pointer.y * 0.5 };
      else aim = idleDrift(now);
      const k = 1 - Math.exp(-dt * FOLLOW);
      shown.x += (aim.x - shown.x) * k;
      shown.y += (aim.y - shown.y) * k;
      return { x: shown.x, y: shown.y };
    },
    dispose() {
      win.removeEventListener("deviceorientation", onOrientation);
      win.removeEventListener("pointermove", onPointer);
      win.removeEventListener("pointerdown", onPointer);
    },
  };
}
