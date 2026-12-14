import type { FormPiece } from "./crystal";
import { AXOLOTL_FORMS } from "./axolotl";
import { BAT_FORMS } from "./bat";
import { CATERPILLAR_FORMS } from "./caterpillar";
import { CHAMELEON_FORMS } from "./chameleon";
import { DRAGON_FORMS } from "./dragon";
import { FAWN_FORMS } from "./fawn";
import { FIREFLY_FORMS } from "./firefly";
import { FOX_FORMS } from "./fox";
import { GOLDFISH_FORMS } from "./goldfish";
import { HUMMINGBIRD_FORMS } from "./hummingbird";
import { JELLYFISH_FORMS } from "./jellyfish";
import { OCTOPUS_FORMS } from "./octopus";
import { PARROT_FORMS } from "./parrot";
import { PHOENIX_FORMS } from "./phoenix";
import { SNAIL_FORMS } from "./snail";
import { STAR_WHALE_FORMS } from "./starWhale";
import { HERMIT_CRAB_FORMS } from "./hermitCrab";
import { LAMB_FORMS } from "./lamb";
import { RED_PANDA_FORMS } from "./redPanda";

/* =========================================================
   Their forms (Chi, 2026-12-12: 5 個形態 · 像數碼寶貝一樣大變身 · 不分支)

   A companion's or a hatchling's first form is the piece of the shop's
   picture (companions.ts, hatchlings.ts, parrot.ts). At 9, 33, 99 and 333
   words it becomes another creature (lib/shop/growth.ts): one builder for
   each form after the first, worn in the same slot. A form that is not
   made yet falls back to the first, grown the old way (keepsakes.ts), so
   every one can be added on its own.

   Each little one has a route of its own, by its nature, a whole new body
   at every form and a new place on her as it grows, in crystal energy
   (Chi, 2026-12-12; crystal.ts says where and of what).
   ========================================================= */

export type FormStage = 1 | 2 | 3 | 4;

/* Whatever slot it came in: a form worn somewhere else on her (`at`) leaves
   its slot's mount empty; one without `at` is worn in the slot as the first
   was (outfit.ts). */
const FORMS: Record<string, Partial<Record<FormStage, () => FormPiece>>> = {
  "pal-fox": FOX_FORMS,
  "pal-red-panda": RED_PANDA_FORMS,
  "pal-bat": BAT_FORMS,
  "pal-chameleon": CHAMELEON_FORMS,
  "pal-hermit-crab": HERMIT_CRAB_FORMS,
  "pal-goldfish": GOLDFISH_FORMS,
  "pal-jellyfish": JELLYFISH_FORMS,
  "pal-hummingbird": HUMMINGBIRD_FORMS,
  "pal-octopus": OCTOPUS_FORMS,
  "pal-firefly-jar": FIREFLY_FORMS,
  "pal-snail": SNAIL_FORMS,
  "pal-caterpillar": CATERPILLAR_FORMS,
  "hatch-dragon": DRAGON_FORMS,
  "hatch-cloud-lamb": LAMB_FORMS,
  "hatch-forest-fawn": FAWN_FORMS,
  "hatch-axolotl": AXOLOTL_FORMS,
  "hatch-phoenix": PHOENIX_FORMS,
  "hatch-star-whale": STAR_WHALE_FORMS,
  "hatch-parrot": PARROT_FORMS,
};

/** The builder of this form of a little one, if it has been made. */
export function formFor(id: string, stage: number): (() => FormPiece) | null {
  if (stage < 1 || stage > 4) return null;
  return FORMS[id]?.[stage as FormStage] ?? null;
}

/** Whether this form of it has a look of its own. */
export const hasForm = (id: string, stage: number) => formFor(id, stage) !== null;
