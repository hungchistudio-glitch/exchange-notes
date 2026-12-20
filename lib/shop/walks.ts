/* =========================================================
   Who is walking over, and who is going home (Chi, 2026-12-20: 換的時候看牠
   走過來／回家)

   The paw key's fan (components/family/BesideHerFan.tsx) brings one beside
   her or sends one home. The homes then dress her again, and her scene
   (lib/yumi3d/outfit.ts) asks here whether the one it puts on or takes off
   was sent: if so it walks in from the key's corner, or back to it, rather
   than appearing or vanishing where it stands. A word kept here is taken
   once, and lapses after a few seconds, so a dress much later (another
   page, a reload) never walks anyone.

   No React and no three.js: both sides import it.
   ========================================================= */

export type Way = "in" | "out";

/** Long enough for her to be dressed again, even on a slow phone. */
const FRESH_MS = 6000;

const sent = new Map<string, { way: Way; at: number }>();
const now = () => (typeof performance === "undefined" ? Date.now() : performance.now());

/** `id` has been sent: brought beside her ("in") or home ("out"). */
export function sendWalking(id: string, way: Way) {
  sent.set(id, { way, at: now() });
}

/** Whether `id` was just sent this way; it is forgotten as it is told. */
export function takeWalk(id: string, way: Way): boolean {
  const one = sent.get(id);
  if (!one || one.way !== way) return false;
  sent.delete(id);
  return now() - one.at <= FRESH_MS;
}

/** For a test. */
export function forgetWalks() {
  sent.clear();
}
