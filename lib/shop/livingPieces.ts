/* =========================================================
   Living pieces: the thirty-nine that move on Yumi (Chi, 2026-12-08)

   Chi asked for at least twenty-nine more pieces with life (生命感的飾品),
   chose all thirty-nine put to her, and chose to raise their price for it
   (漲價): half as much again, rounded to a multiple of three (Yumi counts on
   three fingers a hand). Whoever bought one before keeps it.

   The catalogue reads the new prices from here (catalog.ts), the database
   charges them from `*_yumi_shop_living_pieces.sql`, and what moves is
   built in lib/yumi3d/livingPieces.ts. This file has no three.js in it, so
   the shop's pages can read it.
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
};

/** The thirty-nine, in the order Chi saw them. */
export const LIVING_PIECE_IDS: readonly string[] = Object.keys(LIVING_PIECE_PRICES);

const LIVING = new Set(LIVING_PIECE_IDS);

/** Does it move on her? */
export function isLivingPiece(id: string | null | undefined): boolean {
  return !!id && LIVING.has(id);
}
