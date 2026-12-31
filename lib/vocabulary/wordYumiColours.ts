import type { VocabularyStatus } from "@/lib/types/app";

/* =========================================================
   What a colour means in Word Yumi (Chi, 2026-12-01: 顏色依熟練度; one set of
   them everywhere, 2026-12-31)

   How far a word has come is its colour: new ice, learning gold, mastered
   white. What is to be reviewed today has a rose frame. Her cards' edges
   (lib/yumi3d/wordSculpture.ts), the keys that filter by them, the list and
   the locked word's panel (components/vocabulary/WordSculpture.tsx) all
   read them here: until then a word being learnt was gold on her, teal in
   the list and blue in its panel.
   ========================================================= */

export type StatusColours = Record<VocabularyStatus | "due", string>;

export const STATUS_COLOURS: Record<"standard" | "cosmic", StatusColours> = {
  standard: { new: "#8fcdea", learning: "#d6a54e", mastered: "#cfdcd7", due: "#c2335a" },
  cosmic: { new: "#3fb7ff", learning: "#e0a83f", mastered: "#ffffff", due: "#f29bb0" },
};
