/*
 * The curves every soul moves by. Apart from soul.ts, which needs three.js, so
 * that what only keeps time by them (shows.ts, and the light the page draws
 * round a show) is fetched without it: a phone that draws no 3D asks for none.
 */
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
/** Up and back down over 0..1. */
export const bump = (x: number) => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x));
/** In over the first `a` of 0..1, held, and out over the last `a`. */
export const hold = (x: number, a = 0.25) => (x <= 0 || x >= 1 ? 0 : smooth(Math.min(x / a, (1 - x) / a)));
export const TAU = Math.PI * 2;
