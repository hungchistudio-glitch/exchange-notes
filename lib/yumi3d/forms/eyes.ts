/* =========================================================
   Its eyes as it grows (Chi, 2026-12-12: 豎瞳＋整顆發光 · 眼角發光紋路,
   面罩後透光的眼, 眼神行為變穩; 2026-12-14: 帥氣但溫和 · 眼睛睜大一點、
   眉毛放平，看得出是同一隻長大了，仍然有氣勢. They used to narrow to a blade
   under a frown, and every grown one looked cross.)

   The first form keeps the round black beads of the shop's picture. After it:

     1 少年   almond eyes, a coloured iris, a round pupil
     2 成年   open, their outer corners just lifted, a level brow, a short
              line of light from each outer corner
     3 完全體 a little longer, the pupil an upright oval, the lines longer
     4 究極體 large and calm, the whole iris alight round an upright pupil,
              the lines longest

   Each animal's eyes are built in its own file (souls/*Shape.ts); how steady
   the gaze is goes with them: `calmFor` is the animal's `calm`
   (souls/creatures.ts), slower blinks and a held look.
   ========================================================= */

export type EyeStage = 1 | 2 | 3 | 4;

/** How steady its gaze is at each form. */
export const calmFor = (stage: number) => Math.min(1, Math.max(0, stage / 4));
