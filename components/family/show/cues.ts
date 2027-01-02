import { ELEMENTS, elementOf, type PetElement } from "@/lib/shop/elements";
import { petVoice } from "@/lib/shop/petVoices";
import { seedOf } from "@/lib/shop/petSituations";
import { petTune, type ShowSound } from "@/lib/sound/interfaceSounds";
import { BEATS, TIMES, type Show } from "@/lib/yumi3d/souls/shows";

/* =========================================================
   What is heard, and when (Chi, 2027-01-01: 每個動作有自己的聲音). By the
   show's own seconds (shows.ts, TIMES), so a sound is where its picture is,
   however long it waited. What the reader does is not here: a hand taken or
   an actor caught is heard as it happens (PetShow.tsx).
   ========================================================= */

export type Cue = readonly [at: number, kind: ShowSound, hz?: number];

/** How high the wind of each element goes, Hz: fire roars, leaves hiss. */
const WIND: Readonly<Record<PetElement, number>> = { fire: 820, water: 1400, grass: 2300, wood: 1900, stone: 640, divine: 2700 };

export function cuesOf(show: Show, pet: string): readonly Cue[] {
  const wind = WIND[elementOf(pet) ?? ELEMENTS[5]];
  switch (show) {
    case "hand": return [];
    case "spin": {
      const { from, burst } = TIMES.spin;
      return [[from, "rush", wind], [from + 0.7, "rush", wind * 1.15], [from + 1.4, "rush", wind * 1.3], [burst, "thump"], [burst, "bell", 784], [burst + 0.05, "bell", 1175], [burst + 0.1, "bell", 1568]];
    }
    case "flip": {
      const { aside, leap, through, land } = TIMES.flip;
      return [[aside, "tick"], [leap - 0.05, "rush", wind], [through - 0.04, "bell", 1047], [through, "bell", 1319], [through + 0.05, "bell", 1568], [land, "thump"]];
    }
    case "doze": {
      const { sway, thump, ghost, caught, up } = TIMES.doze;
      return [[sway, "low"], [thump, "thump"], [ghost, "soul"], [caught, "tick"], [caught + 0.03, "bell", 1319], [caught + 0.1, "rush", wind], [up, "thump"]];
    }
    case "sing": {
      const { from, beat } = TIMES.sing;
      return petTune(petVoice(pet)?.pitch ?? 1.2, seedOf(pet), BEATS).map((hz, i) => [from + i * beat, "note", hz] as const);
    }
    case "watch": {
      const { stamp, hit, hitAgain } = TIMES.watch;
      return [[stamp, "thump"], [stamp + 0.1, "bell", 392], [stamp + 0.3, "bell", 587], [stamp + 0.55, "bell", 784], [hit, "soul"], [hit, "bell", 1175], [hitAgain, "soul"], [hitAgain, "bell", 1397]];
    }
    case "stars": {
      const { rear, throw: thrown, lines, sign, fall } = TIMES.stars, run = [659, 784, 988, 1175, 1319] as const, each = (sign - lines) / run.length;
      return [[rear - 0.1, "rush", wind], [thrown, "bell", 784], ...run.map((hz, i) => [lines + i * each, "bell", hz] as const), [sign, "bell", 1568], [fall, "rush", 2400], [fall + 0.55, "bell", 1047], [fall + 0.75, "bell", 1319], [fall + 0.95, "bell", 1568]];
    }
  }
}
