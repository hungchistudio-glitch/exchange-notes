import { isCompanion } from "./companionCollection";

/* =========================================================
   Pieces with a soul (Chi, 2026-12-10)

   Chi asked for more of the still pieces to be given a soul
   (將更多不會動沒有生命的飾品改成有靈魂有生命的飾品) and chose all eight
   groups put to her, every depth of it: 有自己的作息 (each wakes, naps and
   has its moments), 彼此認識 (worn together, they notice one another),
   跟著真實世界 (the hour, the moon, the weather outside) and 跟著你學習 (the
   words kept today give them more life; an ordinary day is never a sad one).

   They are raised as the living pieces were (livingPieces.ts): half as much
   again, rounded to a multiple of three. The database charges them from
   `*_yumi_shop_souls.sql`, applied after the deploy that shows the new
   prices. What each does is built in lib/yumi3d/souls/, whose registry lists
   the same ids. This file has no three.js in it, so the shop can read it.
   ========================================================= */

/** The new price of each, in energy cookies. */
export const SOUL_PIECE_PRICES: Readonly<Record<string, number>> = {
  // 點心睡醒了: in her mouth, and they know it
  "pineapple-cake": 36, // was 24
  "s33-haw-skewer": 45, // was 30
  "bagel": 36, // was 24
  "pretzel": 36, // was 24
  "croissant": 45, // was 30
  "baguette": 45, // was 30
  "macarons": 54, // was 36
  "s33-cannoli": 45, // was 30
  "churros": 45, // was 30
  "olive-tapas": 36, // was 24
  "s33-turron": 45, // was 30
  "s33v3-madeleine": 45, // was 30
  "s33v3-panettone": 45, // was 30
  "s33v3-pintxo": 45, // was 30
  "s33v4-orbital-pretzel": 45, // was 30
  "s33v4-space-mars-ration": 45, // was 30
  "s33-crescent-pastry": 54, // was 36
  "tea-pearl-earrings": 45, // was 30
  "bagel-orbit-earrings": 45, // was 30
  "macaron-drop-earrings": 45, // was 30
  "gelato-drop-earrings": 45, // was 30
  "churro-loop-earrings": 45, // was 30
  "s33v3-canele-bell": 54, // was 36
  // 花草小生物現身: what lives in her flowers
  "s33v3-farfalle": 54, // was 36
  "orchid-clip": 36, // was 24
  "lemon-brooch": 36, // was 24
  "s33v3-orange-blossom": 63, // was 42
  "plum-orbit-necklace": 60, // was 39
  "s33v4-orbital-cacao": 60, // was 39
  "s33v4-orbital-baobab": 54, // was 36
  "s33v4-orbital-ammonite": 54, // was 36
  "s33v4-orbital-papercut": 54, // was 36
  "s33v4-orbital-seedbank": 36, // was 24
  "s33-rice-chain": 60, // was 39
  "s33v3-rice-parcel": 63, // was 42
  // 眉環上的小世界: a little world on each brow cuff
  "s33-jade-hinge": 45, // was 30
  "s33-machined-lock": 45, // was 30
  "s33-pearl-arch": 45, // was 30
  "tw-signal-brow": 36, // was 24
  "us-signal-brow": 36, // was 24
  "fr-signal-brow": 36, // was 24
  "it-signal-brow": 36, // was 24
  "es-signal-brow": 36, // was 24
  "s33v3-metro-arch": 45, // was 30
  "s33v3-loggia-cuff": 45, // was 30
  "s33v3-memory-cuff": 54, // was 36
  "s33v3-phase-bridge": 54, // was 36
  "s33v4-orbital-bridge": 45, // was 30
  "s33v4-orbital-bamboo": 45, // was 30
  "s33v4-orbital-aqueduct": 45, // was 30
  "s33v4-orbital-letterpress": 45, // was 30
  "s33v4-orbital-weft": 45, // was 30
  "s33v4-space-mars-bridge": 45, // was 30
  "s33v4-space-europa-seam": 45, // was 30
  "s33v4-space-aurelia": 45, // was 30
  // 帽子裡的小住客: who lives in her hats
  "s33-tea-cone": 69, // was 45
  "baseball-cap": 60, // was 39
  "beret": 60, // was 39
  "hair-comb": 54, // was 36
  "tea-bucket-hat": 60, // was 39
  "orbital-beanie": 60, // was 39
  "riviera-boater": 60, // was 39
  "espresso-fedora": 60, // was 39
  "cordoba-flat-hat": 60, // was 39
  "s33v3-quilt-hood": 69, // was 45
  "s33v3-tailored-cap": 69, // was 45
  "s33v4-orbital-woven-canopy": 69, // was 45
  "s33v4-orbital-felt-ridge": 69, // was 45
  "s33v4-space-ceres": 69, // was 45
  // 有情緒的眼睛: eyes and eyewear with moods
  "moon-pupil": 24, // was 15
  "cat-pupil": 33, // was 21
  "diamond-pupil": 36, // was 24
  "clover-pupil": 24, // was 15
  "plum-pupil": 24, // was 15
  "star-pupil": 24, // was 15
  "heart-pupil": 24, // was 15
  "s33-eight-petal": 33, // was 21
  "s33v3-eclipse-cut": 42, // was 27
  "s33v4-orbital-quill": 33, // was 21
  "lake-iris": 33, // was 21
  "amber-iris": 33, // was 21
  "violet-iris": 33, // was 21
  "jade-iris": 36, // was 24
  "s33-tea-radial": 36, // was 24
  "s33-champagne-sunray": 36, // was 24
  "murano-iris": 36, // was 24
  "s33-lagoon-rings": 36, // was 24
  "s33v4-orbital-tree-rings": 36, // was 24
  "s33v4-orbital-mineral-cut": 36, // was 24
  "round-glasses": 45, // was 30
  "pirate-patch": 36, // was 24
  "long-lashes": 36, // was 24
  "aviator-shades": 54, // was 36
  "s33-titanium-visor": 54, // was 36
  "monocle": 45, // was 30
  "cat-eye-glasses": 54, // was 36
  "s33-deco-lens": 54, // was 36
  "s33-racing-lens": 54, // was 36
  "heart-shades": 45, // was 30
  "s33v4-orbital-stainedglass": 54, // was 36
  "s33v4-orbital-snowgoggle": 54, // was 36
  "s33v4-space-mercury-shield": 54, // was 36
  "s33v4-space-neptune-depth": 54, // was 36
  // 會撒嬌的圍巾: scarves that cuddle
  "silk-scarf": 54, // was 36
  "s33-pleated-ribbon": 54, // was 36
  "leather-strap": 45, // was 30
  "silk-knot": 45, // was 30
  "s33-ribbed-loop": 54, // was 36
  "s33-fringed-band": 54, // was 36
  "market-weave-scarf": 54, // was 36
  "launch-stripe-scarf": 54, // was 36
  "atelier-ribbon-scarf": 54, // was 36
  "riviera-knit-scarf": 54, // was 36
  "fiesta-woven-scarf": 54, // was 36
  "s33v3-atelier-collar": 54, // was 36
  "s33v3-woven-cape": 54, // was 36
  "s33v4-orbital-shibori": 54, // was 36
  "s33v4-orbital-andes": 54, // was 36
  "s33v4-orbital-linen": 54, // was 36
  "s33v4-orbital-pleated-paper": 54, // was 36
  // 郵票和吊飾活起來: stamps, pins and charms with a scene inside
  "s33-mountain-stamp": 36, // was 24
  "s33-boarding-tag": 36, // was 24
  "s33-rosette-stamp": 36, // was 24
  "tw-orbit-stamp": 36, // was 24
  "us-orbit-stamp": 36, // was 24
  "fr-orbit-stamp": 36, // was 24
  "it-orbit-stamp": 36, // was 24
  "es-orbit-stamp": 36, // was 24
  "s33v3-rail-ticket": 42, // was 27
  "s33v3-canyon-post": 42, // was 27
  "s33v4-space-pluto": 36, // was 24
  "s33v4-space-kepler-window": 36, // was 24
  "market-bag": 54, // was 36
  "road-sign": 36, // was 24
  "art-book": 45, // was 30
  "s33-scooter-token": 60, // was 39
  "espadrille": 36, // was 24
  "s33-amphora": 60, // was 39
  "tw-signal-module": 69, // was 45
  "us-signal-module": 69, // was 45
  "fr-signal-module": 69, // was 45
  "it-signal-module": 69, // was 45
  "es-signal-module": 69, // was 45
  "s33v3-bookstall": 60, // was 39
  "s33v4-space-phobos": 60, // was 39
  "s33v4-space-triton": 60, // was 39
  // 自己運行的珠寶: jewels that keep a planet's hours
  "s33-mosaic-medal": 60, // was 39
  "lunar-dogtag-necklace": 60, // was 39
  "pearl-satellite-necklace": 60, // was 39
  "sun-medallion-necklace": 60, // was 39
  "mosaic-pendant-necklace": 60, // was 39
  "s33v3-skyline-pendant": 63, // was 42
  "s33v4-orbital-atlas": 60, // was 39
  "s33v4-orbital-terrace": 60, // was 39
  "s33v4-space-lunar": 60, // was 39
  "s33v4-space-titan": 60, // was 39
  "s33v4-space-confluence": 60, // was 39
  "jade-disc-earrings": 54, // was 36
  "silver-star-earrings": 54, // was 36
  "pearl-orbit-earrings": 54, // was 36
  "millefiori-earrings": 54, // was 36
  "s33v3-window-lattice": 54, // was 36
  "s33v4-orbital-zellige": 54, // was 36
  "s33v4-orbital-calligraphy": 54, // was 36
  "s33v4-space-mercury": 54, // was 36
  "s33v4-space-vesper": 54, // was 36
  "s33v4-space-thalassa": 54, // was 36
};

const SOULED = new Set(Object.keys(SOUL_PIECE_PRICES));

/** Has it a character of its own (and the 靈 label)? The companions and hatchlings do too. */
export function hasSoul(id: string | null | undefined): boolean {
  return !!id && (SOULED.has(id) || isCompanion(id));
}
