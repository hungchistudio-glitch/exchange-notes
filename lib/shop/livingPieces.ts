/* =========================================================
   Living pieces: the ones that move plainly on Yumi (Chi, 2026-12-08)

   Chi asked for at least twenty-nine more pieces with life (生命感的飾品),
   chose all thirty-nine put to her, and chose to raise their price for it
   (漲價): half as much again, rounded to a multiple of three (Yumi counts on
   three fingers a hand). Whoever bought one before keeps it.

   On 2026-12-09 Chi asked for more (把商店裡更多商品改成有生命的) and
   chose every group, with four new kinds of life. Every piece now has some:
   it swings, tips or trails with her, glints, glows at night and sounds
   under a finger. Fifty-five more move plainly enough to be priced for it
   and joined this table; the rest kept their price (只漲動得明顯的).

   The catalogue reads the new prices from here (catalog.ts), the database
   charges them from `*_yumi_shop_living_pieces.sql` and
   `*_yumi_shop_living_pieces_more.sql`, and what moves is built in
   lib/yumi3d/livingPieces.ts. This file has no three.js in it, so the
   shop's pages can read it.
   ========================================================= */

/** The new price of each, in energy cookies. */
export const LIVING_PIECE_PRICES: Readonly<Record<string, number>> = {
  // In her mouth
  "bubble-tea": 69, // was 45
  "soup-dumpling": 45, // was 30
  "espresso": 36, // was 24
  "cafe-cup": 45, // was 30
  "s33v4-orbital-matcha": 45, // was 30
  "gelato": 45, // was 30
  "pasta-twirl": 54, // was 36
  "paella-pan": 60, // was 39
  "s33v3-diner-shake": 45, // was 30
  // Charms
  "sky-lantern": 60, // was 39
  "teapot-charm": 54, // was 36
  "jazz-mic": 54, // was 36
  "guitar-charm": 54, // was 36
  "perfume": 54, // was 36
  "s33v3-gondola": 60, // was 39
  "s33v4-orbital-windtower": 60, // was 39
  "s33v4-space-voyager-seed": 60, // was 39
  "s33v4-orbital-compass-case": 60, // was 39
  // Earrings
  "s33v4-space-saturn": 54, // was 36
  "s33-glass-drop": 54, // was 36
  "s33-tea-leaf-drop": 54, // was 36
  "s33v3-levitation-ear": 63, // was 42
  "s33v4-orbital-coral": 54, // was 36
  "s33v3-vinyl-disc": 54, // was 36
  "s33v3-castanet": 54, // was 36
  "solar-fan-earrings": 54, // was 36
  // On her head
  "headphones": 78, // was 51
  "s33v3-market-canopy": 69, // was 45
  "s33v4-orbital-market-awning": 69, // was 45
  "s33v4-space-neptune-sail": 69, // was 45
  "s33v4-orbital-tulip": 69, // was 45
  // Round her neck
  "s33v4-space-aurora": 54, // was 36
  "s33v4-space-comet": 54, // was 36
  // Her eye
  "spiral-pupil": 33, // was 21
  "s33v4-space-jovian-bands": 36, // was 24
  "s33v4-space-aurora-ocean": 36, // was 24
  // Pins
  "s33v4-orbital-tidepool": 36, // was 24
  "s33v3-sundial": 42, // was 27
  "s33v4-orbital-postal-globe": 36, // was 24

  /* 2026-12-09 (Chi: 把商店裡更多商品改成有生命的 · 只漲動得明顯的): the
     fifty-five whose new motion is plain to see, at half as much again.
     `*_yumi_shop_living_pieces_more.sql` charges them. */
  // In her mouth
  "s33v4-orbital-mango-lassi": 45, // was 30
  "s33v4-space-luma-nectar": 45, // was 30
  "s33v4-space-titan-cocoa": 45, // was 30
  "s33v3-snow-ice": 45, // was 30
  "flamenco-fan": 54, // was 36
  "pancakes": 54, // was 36
  // Charms
  "s33v4-orbital-teapot": 60, // was 39
  "s33v4-space-aether": 60, // was 39
  "s33-shuttle-pod": 60, // was 39
  "s33v3-probe-pod": 69, // was 45
  "skateboard": 54, // was 36
  "moka-charm": 45, // was 30
  // Earrings
  "s33v4-orbital-origami": 54, // was 36
  "s33v4-orbital-kiln": 54, // was 36
  "s33v4-orbital-marimba": 54, // was 36
  "s33v4-space-mars-dust": 54, // was 36
  "s33v4-space-uranus": 54, // was 36
  "s33v4-space-io": 54, // was 36
  "s33v4-space-luma": 54, // was 36
  "s33v3-black-tuning": 63, // was 42
  // On her head
  "steamer-hat": 69, // was 45
  "s33-flight-cap": 69, // was 45
  "s33-fan-crown": 69, // was 45
  "s33v3-folded-headset": 78, // was 51
  "s33v4-orbital-observatory": 69, // was 45
  "s33v4-space-venus": 69, // was 45
  "s33v4-space-elysian": 69, // was 45
  // Round her neck
  "s33v4-space-saturn-ribbon": 54, // was 36
  "s33v3-carbon-collar": 63, // was 42
  // Necklaces
  "s33-fan-pendant": 60, // was 39
  "s33v3-checksum": 72, // was 48
  "s33v4-orbital-astrolabe": 60, // was 39
  "s33v4-orbital-abacus": 60, // was 39
  "s33v4-orbital-desertwell": 60, // was 39
  "s33v4-space-europa": 60, // was 39
  "s33v4-space-jupiter": 60, // was 39
  "s33v4-space-nyx": 60, // was 39
  // Her eye
  "s33-compass-arrow": 33, // was 21
  "s33-six-blade": 33, // was 21
  "sparkle-pupil": 33, // was 21
  "s33v4-space-eclipse": 33, // was 21
  "s33v3-telemetry-iris": 51, // was 33
  // Eyewear
  "venetian-mask": 60, // was 39
  "s33v3-smoked-gimbal": 72, // was 48
  "s33v4-orbital-loupe": 54, // was 36
  "s33v4-space-prism-world": 54, // was 36
  // Pins and brows
  "sun-brooch": 36, // was 24
  "lavender-brooch": 36, // was 24
  "s33v3-singularity-seal": 51, // was 33
  "s33v4-orbital-tram": 36, // was 24
  "s33v4-space-enceladus": 36, // was 24
  "s33v4-space-umbra": 36, // was 24
  "s33v4-space-binary": 45, // was 30
  "s33v4-space-magnetar": 45, // was 30
  "s33v4-orbital-wavecrest": 45, // was 30
};

/** Those that move plainly enough to be priced for it, in the order Chi saw them. */
export const LIVING_PIECE_IDS: readonly string[] = Object.keys(LIVING_PIECE_PRICES);

const PLAIN = new Set(LIVING_PIECE_IDS);

/**
 * Does it move plainly on her (and wear the 活 label)? Since 2026-12-09 every
 * piece has some life: a hanging one swings, a hat tips, a scarf trails, an
 * eye piece looks at you, anything shiny glints, lights glow at night, and
 * each one sounds under a finger. Only those whose motion is plain to see
 * were raised in price (Chi: 只漲動得明顯的); the rest kept theirs.
 */
export function movesPlainly(id: string | null | undefined): boolean {
  return !!id && PLAIN.has(id);
}
