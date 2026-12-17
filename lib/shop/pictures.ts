/* Where a piece's shipped picture is, with no three.js behind it: the homes
   show a few of them (components/family/), and must not load her builders
   for that. lib/yumi3d/thumbnails.ts draws the ones that are missing. */

/** Bump when any piece's builder or the thumbnail pose changes. */
export const THUMBNAIL_VERSION = 19;

/** The shipped picture of a piece. */
export function shippedThumbnail(id: string): string {
  return `/shop-thumbs/${id}.webp?v=${THUMBNAIL_VERSION}`;
}

/** The outline of a piece not won yet, and nothing else of it (tests/shopSealedPictures.test.ts draws them). `night`: a hatchling's in Yumi Cosmic. */
export function sealedPicture(id: string, night = false): string {
  return `/shop-thumbs/sealed/${id}${night ? "-night" : ""}.webp?v=${THUMBNAIL_VERSION}`;
}
