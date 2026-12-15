/* =========================================================
   Her sharpness, when the device cannot keep up (Chi, 2026-12-15: 目前很卡)

   She is drawn at twice the page's resolution, and most devices do it with
   everything on her and time to spare. One that does not gets a little less
   sharpness rather than fewer frames: while her frames come late, the
   resolution goes down a step (2, 1.7, 1.45), and it stays down only if that
   brought the frames back. Where neither step did, the resolution was not
   what held them up (a phone saving its battery runs at thirty a second
   whatever is drawn), so she is sharp again and it is not tried any more.
   Both are tried first: a screen shows a frame at its own beat, so the first
   step can take a fifth off the work and still miss the same beat. Judged
   there, three guardians stayed at 37 frames a second where the second step
   gave them 55 (2026-12-15).

   It starts afresh, at full sharpness, when what she wears changes.
   ========================================================= */

const STEPS = [1, 0.85, 0.725];
/** Frames looked at before anything is decided: about a second. */
const LOOK = 50;
/** The first frames after a change (a program built, a canvas made again) say nothing. */
const SETTLE = 24;
/** Milliseconds between frames past which they are late: sixty a second is 16.7. */
const LATE = 19.2;
/** A step is worth its sharpness if the frames come this much sooner. */
const WORTH = 0.93;
/** Longer than this between two frames is a page that was away, not a slow one. */
const AWAY = 250;

export function createPace() {
  const gaps: number[] = [];
  let last = 0;
  let settle = SETTLE;
  let step = 0;
  /** How late they were at full sharpness, while a lower one is being tried. */
  let before = 0;
  let decided = false;

  const look = () => { gaps.length = 0; settle = SETTLE; };

  return {
    /** Its share of full resolution. */
    get share() { return STEPS[step]; },

    /** What is drawn has changed: full sharpness, and it may be tried again. */
    afresh() {
      step = 0; before = 0; decided = false;
      look();
    },

    /** Something is going on that is not how she is usually drawn: not judged. */
    wait() { look(); last = 0; },

    /** One drawn frame, at `nowMs`. */
    frame(nowMs: number) {
      const gap = nowMs - last;
      last = nowMs;
      if (decided || gap > AWAY) return;
      if (settle > 0) { settle -= 1; return; }
      gaps.push(gap);
      if (gaps.length < LOOK) return;
      // The average, of all but the few longest: the middle one only ever says one beat of the screen or two.
      gaps.sort((a, b) => a - b).length = LOOK - 5;
      const took = gaps.reduce((sum, one) => sum + one, 0) / gaps.length;
      look();
      if (took <= LATE) { decided = step === STEPS.length - 1; return; }
      if (step < STEPS.length - 1) {
        if (step === 0) before = took;
        step += 1;
        return;
      }
      // As low as it goes: kept if it was any help, or she is sharp again.
      if (took > before * WORTH) step = 0;
      decided = true;
    },
  };
}
