/* =========================================================
   Her sharpness, when the device cannot keep up (Chi, 2026-12-15: 目前很卡)

   She is drawn at twice the page's resolution, and most devices do it with
   everything on her and time to spare. One that does not gets a little less
   sharpness rather than fewer frames: while her frames come late, the
   resolution goes down a step (2, 1.7, 1.45), and it stays down only if that
   brought the frames back. Where it did not, the resolution was not what
   held them up (a phone saving its battery runs at thirty a second whatever
   is drawn), so she is sharp again and it is not tried any more.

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
  /** How late they were before the last step down, until it has been judged. */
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
      const middle = gaps.sort((a, b) => a - b)[LOOK >> 1];
      look();
      if (before > 0 && middle > before * WORTH) {
        // No better for it.
        step -= 1;
        decided = true;
        return;
      }
      before = 0;
      if (middle <= LATE) return;
      if (step === STEPS.length - 1) { decided = true; return; }
      before = middle;
      step += 1;
    },
  };
}
