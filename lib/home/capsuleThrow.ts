/* =========================================================
   The capsules thrown out from Yumi (Chi, 2026-12-02: 膠囊從 Yumi 撒出)

   Home's arrival after the opening asks for it; the capsule field
   (components/home/yumi/FloatingCookieField.tsx) takes the request on its
   next frame — or when it first has capsules, if the library is still
   loading — and throws each one from her on an arc to where it floats,
   the words due for review last. A request nobody takes within a few
   seconds lapses: capsules that arrive late simply appear, as before.
   ========================================================= */

/** How long after its start a request still counts. */
export const THROW_LAPSE_MS = 4_000;

let pending: { at: number } | null = null;

/** Throw them `delay` ms from now. */
export function requestCapsuleThrow(delay = 0) {
  pending = { at: performance.now() + delay };
}

/** The field's side: the request, once. */
export function takeCapsuleThrow(): { at: number } | null {
  const request = pending;
  pending = null;
  return request;
}

/** Whether one is waiting (the field hides its capsules until it starts). */
export function capsuleThrowPending() {
  return pending !== null;
}
