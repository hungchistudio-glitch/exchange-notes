import { tellSouls } from "@/lib/yumi3d/souls/world";

import type { Scene, ShopWeather } from "./atmosphere";
import type { EggState } from "./wallet";

/* =========================================================
   Telling Yumi's pieces what the app knows

   Chi (2026-12-10) chose that the living pieces follow the real weather and
   the reader's own learning. lib/yumi3d/souls/world.ts is what they read;
   this is the app's side of it, with no three.js in it: the weather outside
   (components/shop/SoulWorldSync.tsx), the sky chosen in the shop, the words
   kept today and how far an egg has come.
   ========================================================= */

const RAIN: Partial<Record<ShopWeather["condition"], number>> = { drizzle: 0.4, rain: 0.8, storm: 1 };

type Sky = { rain: number; snow: number };

let outside: Sky = { rain: 0, snow: 0 };
/** The sky she stands under in the shop, while the reader is there: it hides the real one. */
let indoors: Sky | null = null;

/** The weather where the reader is; null leaves what was last known. */
export function tellWeather(weather: ShopWeather | null) {
  if (weather) outside = { rain: RAIN[weather.condition] ?? 0, snow: weather.condition === "snow" ? 1 : 0 };
  tellSouls(indoors ?? outside);
}

/** The shop's sky, which the reader may have chosen; null on leaving, back to the real one. */
export function tellSky(scene: Scene | null) {
  const falling = scene?.precipitation;
  indoors = scene && { rain: falling === "rain" ? 0.8 : falling === "drizzle" ? 0.4 : 0, snow: falling === "snow" ? 1 : 0 };
  tellSouls(indoors ?? outside);
}

let waiting = false;

/** How far the reader's egg has come; null without one. */
export function tellEgg(egg: EggState | null) {
  waiting = !!egg && egg.words < egg.needed;
  tellSouls({ egg: egg ? egg.words / egg.needed : 0, eggTone: egg?.tone ?? null, eggVoice: egg?.voice ?? null });
}

/** Whether another word kept would bring an egg on. */
export const eggIsWaiting = () => waiting;
