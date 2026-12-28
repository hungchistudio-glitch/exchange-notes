import { paintAhead, type PictureKind } from "./elsewhere";

/* =========================================================
   Which pictures a piece is covered with (tuftPictures.ts, yarnPictures.ts),
   the coats of the small animals it brings among them, in the order its
   making comes to them.

   They are painted off the page (elsewhere.ts), the first time each is asked
   for. Known by a piece's name alone they can be asked for before her scene's
   own code has come: a home does (`sendAheadFor`, prepareWhenIdle.ts), and
   whoever is about to show a piece. Then it is there when it would have been
   (2026-12-28: a beret came a second later than it had).

   A new piece of wool, felt or feathers goes in here;
   tests/woollens.test.ts holds this to what is really on her. One that is
   missing is painted when its making comes to it.

   No three.js in here.
   ========================================================= */

const COVERS: Readonly<Record<string, readonly PictureKind[]>> = {
  "beret": ["felt", "stray", "fur"],
  "espresso-fedora": ["felt", "stray", "fur"],
  "s33v4-orbital-felt-ridge": ["felt", "stray", "fur"],
  "cordoba-flat-hat": ["felt", "stray", "feather"],
  "orbital-beanie": ["knit", "stray", "rib", "felt", "fur"],
  "s33-ribbed-loop": ["rib", "stray"],
  "ns-coiled-scale-scarf": ["knit", "stray"],
  "riviera-knit-scarf": ["knit", "stray", "feather"],
  "market-weave-scarf": ["weave", "stray", "feather"],
  "s33v4-orbital-andes": ["weave", "stray", "fur"],
  "s33-fringed-band": ["weave", "stray"],
  "launch-stripe-scarf": ["weave", "stray"],
  "fiesta-woven-scarf": ["weave", "stray"],
  "s33v3-woven-cape": ["weave", "stray"],
  "myth-golden-fleece": ["felt", "wool"],
  "hatch-cloud-lamb": ["wool"],
  "hatch-parrot": ["feather"],
  "hatch-phoenix": ["feather"],
  "pal-hummingbird": ["feather"],
  "s33-tea-cone": ["feather"],
  "it-orbit-stamp": ["feather"],
  "s33v4-orbital-terrace": ["feather"],
  "market-bag": ["fur"],
  "baseball-cap": ["fur"],
  "espadrille": ["fur"],
  "s33v3-quilt-hood": ["fur"],
  "s33v3-bookstall": ["fur"],
  "s33v3-loggia-cuff": ["fur"],
  "s33v4-orbital-bamboo": ["fur"],
  "s33v4-orbital-woven-canopy": ["fur"],
  "s33v4-orbital-snowgoggle": ["fur"],
  "s33v4-space-lunar": ["fur"],
};

/** What these are covered with, each once. */
export const coversOf = (ids: Iterable<string | null | undefined>): PictureKind[] => [...new Set(Array.from(ids, id => (id && COVERS[id]) || []).flat())];

/** Has the pictures for these painted, those that are not yet: what to wait for, or null where there is nothing to wait for. It settles whether they came or not. */
export function picturesFor(ids: Iterable<string | null | undefined>): Promise<void> | null {
  const coming = coversOf(ids).map(kind => paintAhead(kind, false)).filter(going => going !== null);
  return coming.length ? Promise.all(coming).then(() => {}) : null;
}
