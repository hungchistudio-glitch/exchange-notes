/* Where a piece's shipped picture is, with no three.js behind it: the homes
   show a few of them (components/family/), and must not load her builders
   for that. lib/yumi3d/thumbnails.ts draws the ones that are missing. */

/** Bump when any piece's builder or the thumbnail pose changes. */
export const THUMBNAIL_VERSION = 10;

/** The shipped picture of a piece. */
export function shippedThumbnail(id: string): string {
  return `/shop-thumbs/${id}.webp?v=${THUMBNAIL_VERSION}`;
}
