/* =========================================================
   專屬友誼 · sixty-three pairs who know each other

   Chi (2026-12-10, after the souls): 專屬友誼 60 組 · 一起戴才會發生，等你
   發現 (and three more with the parrot, 2026-12-11). Two pieces worn together that have something to do with one another
   do it: the beret's mouse goes out for a bite of the croissant, the fox and
   the red panda doze off against each other, the bat circles the moon.

   This file is only who and what, and is small: it loads with her. What each
   thing looks like is together.ts, fetched the first time a pair is worn.

   `a` goes to `b`. The two must be worn in different places, or they could
   never meet (tests/yumiFriends.test.ts). Ids are what a reader's list of
   found pairs is kept by (lib/shop/family.ts): never change one.
   ========================================================= */

/** Who may go from one piece to the other. */
export type Traveller =
  | "mouse" | "bee" | "butterfly" | "hummingbird" | "gull" | "pigeon" | "bat" | "crab" | "paw"
  | "dumpling" | "tram" | "train" | "boat" | "rocket" | "probe" | "rover" | "scooter" | "board"
  | "plane" | "crane" | "lantern" | "comet" | "moonlet" | "bagel";

/** What may be thrown, poured or sent. */
export type Token =
  | "heart" | "star" | "note" | "spark" | "drop" | "leaf" | "petal" | "bubble" | "bean" | "letter"
  | "ball" | "pearl" | "tile" | "clover" | "ember" | "sugar" | "bamboo";

export type Doing =
  /** Someone goes over, is a while with the other, and comes home. `crumbs`: it takes a bite. `itself`: it is the piece's own animal that goes, so it is not at home meanwhile. */
  | { does: "visit"; who: Traveller; crumbs?: number; itself?: true }
  /** Thrown across, one by one, and one sent back. */
  | { does: "gifts"; what: Token; colour: number }
  /** Poured or scattered from one onto the other, which steams, glows or opens. */
  | { does: "pour"; what: Token; colour: number; after?: "steam" | "glow" }
  /** They fall asleep at the same moment, and breathe together. */
  | { does: "nap" }
  /** One plays, the other answers, in time. */
  | { does: "duet"; colour: number }
  /** Someone goes twice round the other. */
  | { does: "orbit"; who: Traveller; itself?: true }
  /** Two streams wind round each other between them. */
  | { does: "chase"; what: Token; colour: number }
  /** A thread of small lights is strung from one to the other. `who` runs along it. */
  | { does: "thread"; colour: number; who?: Traveller }
  /** A signal, and its answer. */
  | { does: "relay"; colour: number }
  /** The moon goes in front of the sun. */
  | { does: "eclipse" };

export type Friendship = { id: string; a: string; b: string } & Doing;

const pair = (a: string, b: string, doing: Doing): Friendship => ({ id: `${a}+${b}`, a, b, ...doing });

export const FRIENDSHIPS: readonly Friendship[] = [
  // 夥伴和孵出來的小傢伙
  pair("beret", "croissant", { does: "visit", who: "mouse", crumbs: 0xd9a35a, itself: true }),
  pair("pal-fox", "pal-red-panda", { does: "nap" }),
  pair("pal-bat", "lunar-dogtag-necklace", { does: "orbit", who: "bat", itself: true }),
  pair("pal-hummingbird", "s33v4-orbital-tulip", { does: "visit", who: "hummingbird", itself: true }),
  pair("pal-octopus", "s33v4-orbital-coral", { does: "gifts", what: "bubble", colour: 0xc9efff }),
  pair("pal-octopus", "s33-pearl-arch", { does: "gifts", what: "pearl", colour: 0xfdf3e6 }),
  pair("pal-jellyfish", "s33v4-space-europa", { does: "thread", colour: 0xa8dcf5 }),
  pair("cat-pupil", "pal-goldfish", { does: "visit", who: "paw" }),
  pair("s33v3-rail-ticket", "pal-snail", { does: "visit", who: "train" }),
  pair("s33v4-orbital-stainedglass", "pal-chameleon", { does: "pour", what: "spark", colour: 0xffffff, after: "glow" }),
  pair("pal-hermit-crab", "s33v4-orbital-ammonite", { does: "visit", who: "crab", itself: true }),
  pair("s33v3-farfalle", "pal-caterpillar", { does: "visit", who: "butterfly", itself: true }),
  pair("pal-firefly-jar", "lavender-brooch", { does: "chase", what: "ember", colour: 0xd9f27a }),
  pair("s33v4-orbital-bamboo", "pal-red-panda", { does: "gifts", what: "bamboo", colour: 0x8fbf4a }),
  pair("hatch-dragon", "hatch-phoenix", { does: "gifts", what: "ember", colour: 0xff9a3d }),
  pair("star-pupil", "hatch-star-whale", { does: "pour", what: "star", colour: 0xffe9a3, after: "glow" }),
  pair("hatch-cloud-lamb", "riviera-knit-scarf", { does: "thread", colour: 0xf7f3ea }),
  pair("clover-pupil", "hatch-forest-fawn", { does: "gifts", what: "clover", colour: 0x6fc46a }),
  pair("bubble-tea", "hatch-axolotl", { does: "gifts", what: "bubble", colour: 0xf3d3b4 }),
  pair("jazz-mic", "hatch-parrot", { does: "duet", colour: 0xb7a4ff }),
  pair("hatch-parrot", "word-locket", { does: "gifts", what: "tile", colour: 0xf3ead6 }),
  pair("s33v4-orbital-postal-globe", "hatch-parrot", { does: "gifts", what: "letter", colour: 0xfbf6ea }),
  pair("headphones", "egg-yumi", { does: "duet", colour: 0xffc37d }),
  // 早餐、午茶、夜市
  pair("moka-charm", "espresso", { does: "pour", what: "bean", colour: 0x5a2f1a, after: "steam" }),
  pair("teapot-charm", "pineapple-cake", { does: "pour", what: "drop", colour: 0xd98a3a, after: "steam" }),
  pair("s33v4-orbital-teapot", "s33v4-orbital-matcha", { does: "pour", what: "drop", colour: 0x9cc65a, after: "steam" }),
  pair("bagel", "bagel-orbit-earrings", { does: "orbit", who: "bagel" }),
  pair("churro-loop-earrings", "s33v4-space-titan-cocoa", { does: "pour", what: "sugar", colour: 0xd9a45c, after: "steam" }),
  pair("gelato-drop-earrings", "s33v3-snow-ice", { does: "pour", what: "sugar", colour: 0xffffff }),
  pair("s33v3-bookstall", "baguette", { does: "visit", who: "pigeon", crumbs: 0xe2b469 }),
  pair("baseball-cap", "pretzel", { does: "gifts", what: "ball", colour: 0xfaf6ee }),
  pair("s33v3-orange-blossom", "pancakes", { does: "visit", who: "bee" }),
  pair("steamer-hat", "soup-dumpling", { does: "visit", who: "dumpling" }),
  pair("s33v3-market-canopy", "s33-haw-skewer", { does: "thread", colour: 0xff8a4c }),
  pair("lemon-brooch", "paella-pan", { does: "pour", what: "drop", colour: 0xffe14d, after: "steam" }),
  pair("s33-amphora", "olive-tapas", { does: "pour", what: "drop", colour: 0xd7c23a, after: "glow" }),
  pair("s33v3-gondola", "pasta-twirl", { does: "visit", who: "boat" }),
  pair("heart-shades", "macarons", { does: "gifts", what: "heart", colour: 0xff7a9c }),
  // 音樂
  pair("jazz-mic", "s33v3-vinyl-disc", { does: "duet", colour: 0xf0c552 }),
  pair("guitar-charm", "flamenco-fan", { does: "duet", colour: 0xe2493a }),
  pair("cordoba-flat-hat", "s33v3-castanet", { does: "duet", colour: 0xb8643a }),
  pair("s33v4-orbital-abacus", "s33v4-orbital-marimba", { does: "duet", colour: 0x6fb7d9 }),
  // 路上
  pair("s33-scooter-token", "tw-signal-brow", { does: "visit", who: "scooter" }),
  pair("s33v4-orbital-tram", "s33v4-orbital-bridge", { does: "thread", colour: 0xffe2a8, who: "tram" }),
  pair("skateboard", "orbital-beanie", { does: "visit", who: "board" }),
  pair("s33-boarding-tag", "s33-flight-cap", { does: "visit", who: "plane" }),
  pair("s33v4-orbital-postal-globe", "s33v3-skyline-pendant", { does: "gifts", what: "letter", colour: 0xfbf6ea }),
  pair("art-book", "s33v4-orbital-letterpress", { does: "gifts", what: "tile", colour: 0xc9a36b }),
  pair("s33v4-orbital-compass-case", "s33v4-orbital-astrolabe", { does: "thread", colour: 0xe9c77a }),
  // 天空
  pair("moon-pupil", "sun-brooch", { does: "eclipse" }),
  pair("sun-medallion-necklace", "s33v3-sundial", { does: "relay", colour: 0xffcf5c }),
  pair("s33v4-space-comet", "silver-star-earrings", { does: "orbit", who: "comet" }),
  pair("s33v4-space-aurora", "s33v4-space-aurora-ocean", { does: "chase", what: "spark", colour: 0x7fe3c6 }),
  pair("s33v4-space-io", "s33v4-space-jupiter", { does: "orbit", who: "moonlet" }),
  pair("s33v4-space-mars-bridge", "s33v4-space-mars-dust", { does: "visit", who: "rover" }),
  pair("s33-shuttle-pod", "s33v4-space-saturn", { does: "orbit", who: "rocket" }),
  pair("s33v3-probe-pod", "s33v4-space-pluto", { does: "orbit", who: "probe" }),
  pair("s33v4-space-voyager-seed", "s33v4-space-elysian", { does: "pour", what: "leaf", colour: 0x9fe08a, after: "glow" }),
  pair("sky-lantern", "s33v4-orbital-calligraphy", { does: "visit", who: "lantern" }),
  // 風、海、花
  pair("s33v4-space-aether", "s33v4-orbital-origami", { does: "visit", who: "crane" }),
  pair("s33v4-orbital-wavecrest", "s33v4-orbital-linen", { does: "visit", who: "gull" }),
  pair("plum-pupil", "plum-orbit-necklace", { does: "chase", what: "petal", colour: 0xf38fb0 }),
  pair("s33-jade-hinge", "jade-disc-earrings", { does: "relay", colour: 0x6cc9a0 }),
];

const BY_PIECE = new Map<string, Friendship[]>();
for (const friendship of FRIENDSHIPS) for (const id of [friendship.a, friendship.b]) BY_PIECE.set(id, [...(BY_PIECE.get(id) ?? []), friendship]);

export const hasFriend = (id: string) => BY_PIECE.has(id);

/** The pairs among what she has on. */
export function friendsAmong(worn: Iterable<string>): Friendship[] {
  const on = new Set(worn);
  const found = new Set<Friendship>();
  for (const id of on) for (const friendship of BY_PIECE.get(id) ?? []) if (on.has(friendship.a) && on.has(friendship.b)) found.add(friendship);
  return [...found];
}
