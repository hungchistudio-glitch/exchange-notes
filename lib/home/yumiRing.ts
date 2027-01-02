/*
 * Whether Yumi's ring is actually on screen.
 *
 * Standard Mode's home screen hides the dock, because the ring she opens
 * carries every key the dock has and she is the one it does not. But the ring
 * is drawn by the WebGL scene — on a device that cannot start one there is no
 * ring at all. That was survivable while the home still carried ten modules
 * with links of their own. It is not survivable now that the screen is only
 * Yumi: no dock and no ring is a screen with no way off it.
 *
 * So the dock asks this before hiding itself.
 *
 * Three states rather than a boolean, and the third is the point. "pending"
 * hides the dock exactly as before, which is what stops a dock flashing in
 * during the moment the scene is starting; only a real failure — the import
 * rejecting, the context refusing, or the scene simply never arriving —
 * brings it back. The normal path never sees a dock at all.
 */
export type YumiRingState = "pending" | "live" | "failed";

let state: YumiRingState = "pending";
const listeners = new Set<() => void>();

export function setYumiRingState(next: YumiRingState) {
  if (state === next) return;
  state = next;
  for (const listener of listeners) listener();
}

export function subscribeToYumiRing(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getYumiRingState(): YumiRingState {
  return state;
}

/*
 * The server has no WebGL and no opinion. Both renders agree on "pending",
 * so hydration has nothing to disagree about, and the real answer arrives a
 * frame later the same way the reader's own clock used to.
 */
export function getServerYumiRingState(): YumiRingState {
  return "pending";
}

/* =========================================================
   Where Yumi is on the Standard home, for what stands round her

   The ring overlay knows, every frame, where her eye is; the two orbits
   follow it, and a capsule let go asks for it. It used to be two custom
   properties on the home's stage. A custom property is inherited, so each
   whole pixel she breathed had the browser work out the styles of all 380
   elements under the stage again, seventeen times a second, for the two
   that read it: half of the home's work at rest on a slow phone (Chi,
   2027-01-01: 檢查卡頓的原因). Written on the orbits themselves, it is two
   transforms and nothing else.
   ========================================================= */

type Place = { x: number; y: number };

const places = new WeakMap<HTMLElement, Place>();
const orbits = new WeakMap<HTMLElement, HTMLElement[]>();

/** Her eye is at `x`, `y` of the window. Written only when a whole pixel changes, or what follows it is new. */
export function placeYumi(stage: HTMLElement, x: number, y: number) {
  let round = orbits.get(stage);
  const known = !!round?.length && round.every(orbit => orbit.isConnected);
  if (!known || !round) {
    round = Array.from(stage.querySelectorAll<HTMLElement>("[data-yumi-orbit]"));
    orbits.set(stage, round);
  }
  const at = { x: Math.round(x), y: Math.round(y) };
  const last = places.get(stage);
  if (known && last && last.x === at.x && last.y === at.y) return;
  places.set(stage, at);
  for (const orbit of round) orbit.style.transform = `translate(${at.x}px, ${at.y}px)`;
}

/** Where it was last, or null before her first frame. */
export function yumiPlace(stage: HTMLElement | null | undefined): Place | null {
  return (stage && places.get(stage)) ?? null;
}
