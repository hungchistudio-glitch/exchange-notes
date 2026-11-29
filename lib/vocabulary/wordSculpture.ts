import type { LanguageCode } from "@/lib/languages";
import type { VocabularyCategory, VocabularyItem, VocabularyStatus } from "@/lib/types/app";

/* =========================================================
   Word Yumi: the library as a sculpture of Yumi (Chi, 2026-11-28: 詞語雕塑;
   chose 1A 2B 3A 4A 5C, then: 小字卡馬賽克 · 收藏夾成群沿身體排 · 篩選時其他字
   變淡留在原位)

   The reader's own saved words, each one a small card, laid over Yumi's
   three parts as a mosaic: the U of her body (the shell's C), the I of the
   rod and the O of her eye. Her proportions are her current ones, read from
   lib/yumi3d/anatomy.ts (passed in as numbers, so this file stays free of
   three.js): this is the Yumi of today, not the old mascot.

   Where a word goes is arrangement, not a lesson. Each word's part comes
   from its id (stable, about four fifths on the body, a sixth on the eye,
   a few on the rod, which always gets some once there are a dozen words),
   so the eye does not "mean" nouns or anything else.
   Along each part the words are laid in runs by their collection (its first
   one, in the order the reader made them), or by their kind when they have
   none: a collection is a band of the body, and choosing it lights that
   band.

   Stable on purpose:
   - a word keeps its place under the same filter (filtering only dims; it
     never re-lays the sculpture);
   - on the body each run takes whole columns, so saving a word fills the
     next place of its run's last column and moves nothing else; only when
     that column is full do the runs after it step along by one column, and
     only when the body's columns are used up (they grow in blocks), or
     the body gains rows (at 48 and 120 words), does the spacing change;
   - the eye and the rod are filled in the order the words were saved, so a
     new word takes the next place there and moves nothing until a block
     fills;
   - nothing here is random; the same library draws the same Yumi.

   At most MAX_TILES cards are shown (the newest), and the counts say so:
   the rest are in the list below the stage, never presented as missing.
   With few words a faint outline of her (the skeleton) keeps the shape
   readable; it is decoration, has no words and cannot be tapped.
   ========================================================= */

/** A phone's budget for cards on the stage. Not a limit on the library. */
export const MAX_TILES = 300;

export type SculpturePart = "U" | "I" | "O";

/** Her measurements, in her own units (lib/yumi3d/anatomy.ts). */
export type YumiShape = {
  shellRadius: number;
  tubeRadius: number;
  shellDepth: number;
  /** Half the opening of the C, in radians. */
  gapHalf: number;
  eyeRadius: number;
  armRadius: number;
  /** Where the rod leaves the shell, and where the eye sits. */
  armRoot: readonly [number, number, number];
  eyeCentre: readonly [number, number, number];
};

export type SculptureGroup = {
  /** "c:<collection id>" or "k:<kind>". */
  key: string;
  name: string;
  emoji?: string;
  /** Shown cards in this group. */
  shown: number;
};

export type SculptureTile = {
  id: string;
  label: string;
  /** The language the label is in (the word's own when it has no text in the learning language). */
  lang: LanguageCode;
  status: VocabularyStatus;
  group: string;
  part: SculpturePart;
  /** Centre, outward normal and the card's long axis, in her units. */
  position: [number, number, number];
  normal: [number, number, number];
  tangent: [number, number, number];
  /** Card size, in her units. */
  width: number;
  height: number;
};

export type WordSculpture = {
  tiles: SculptureTile[];
  groups: SculptureGroup[];
  /** How the body is laid: rows around the tube, columns along the C. */
  body: { rows: number; columns: number };
  /** Points of her outline: decoration only. */
  skeleton: Array<[number, number, number]>;
  /** Cards on the stage, and words the view holds in all. */
  shown: number;
  total: number;
};

export type SculptureGrouping = {
  collections: Array<{ key: string; name: string; emoji?: string; itemIds: readonly string[] }>;
  categoryNames: Record<string, string>;
};

/* Shares of the cards by part, by id. */
const SHARE_O = 0.17;
const SHARE_I = 0.04;
/* Capacity grows in blocks of this many places per part. */
const BLOCK = { U: 12, O: 8, I: 4 } as const;

/**
 * A stable number in [0, 1) for an id: FNV-1a, then a final avalanche
 * (murmur3's fmix32), so ids that differ only in their last characters
 * still land far apart.
 */
export function idUnit(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 0x100000000;
}

export function partOf(id: string): SculpturePart {
  const u = idUnit(id);
  if (u < SHARE_O) return "O";
  if (u < SHARE_O + SHARE_I) return "I";
  return "U";
}

/** The word as the view shows it: its text in the learning language, else its own word. */
export function tileLabel(item: VocabularyItem, learning: LanguageCode) {
  const inLearning = (item.texts as Partial<Record<LanguageCode, string>> | undefined)?.[learning]?.trim();
  if (inLearning) return { label: inLearning, lang: learning };
  return { label: (item.word ?? "").trim(), lang: (item.word_language ?? learning) as LanguageCode };
}

/** Which group a word is in: its first collection (in the order they were made), else its kind. */
export function groupOf(item: VocabularyItem, grouping: SculptureGrouping, firstCollection: Map<string, string>): string {
  const collection = firstCollection.get(item.id);
  if (collection) return `c:${collection}`;
  const kind: VocabularyCategory | "other" = item.category in grouping.categoryNames ? item.category : "other";
  return `k:${kind}`;
}

type Vec = [number, number, number];
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s];
const norm = (a: Vec): Vec => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/* Rows of cards around the tube, facing out and toward the viewer. */
/* Close enough that the cards read as one surface, a mosaic, not separate rings. */
const U_ROWS = [-0.68, -0.34, 0, 0.34, 0.68];
const ROW_SPACING = 0.34;

/** A place on the body: `u` along the C (0 to 1), `row` around the tube. */
function bodyPlace(shape: YumiShape, u: number, row: number) {
  const start = shape.gapHalf;
  const sweep = Math.PI * 2 - shape.gapHalf * 2;
  const angle = start + u * sweep;
  // Around the tube, centred on its front (+z, toward the viewer): from the
  // outer side of the C over the front to the inner side.
  const around = Math.PI / 2 + U_ROWS[row];
  const radial: Vec = [Math.cos(angle), Math.sin(angle), 0];
  const r = shape.tubeRadius * 1.04;
  const centre: Vec = scale(radial, shape.shellRadius);
  // The tube is an ellipse in section (deeper than wide): its surface, and its normal.
  const surface: Vec = add(centre, [radial[0] * Math.cos(around) * r, radial[1] * Math.cos(around) * r, Math.sin(around) * r * shape.shellDepth]);
  const out: Vec = norm([radial[0] * Math.cos(around), radial[1] * Math.cos(around), Math.sin(around) / shape.shellDepth]);
  return { position: surface, normal: out, tangent: readable([-Math.sin(angle), Math.cos(angle), 0]) };
}

/*
 * A card's long axis, turned so its word reads from the front: left to
 * right, never upside down; up the page where the body runs up and down.
 */
function readable(tangent: Vec): Vec {
  if (tangent[0] < -0.25 || (Math.abs(tangent[0]) <= 0.25 && tangent[1] < 0)) return [-tangent[0], -tangent[1], -tangent[2]];
  return tangent;
}

/** A place on the eye's front: a sunflower spiral over the cap facing the viewer. */
function eyePlace(shape: YumiShape, index: number, capacity: number) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  // The cap from the pupil out to 70° off the view axis.
  const t = (index + 0.5) / capacity;
  const polar = Math.acos(1 - t * (1 - Math.cos((70 * Math.PI) / 180)));
  const azimuth = index * golden;
  const normal: Vec = [Math.sin(polar) * Math.cos(azimuth), Math.sin(polar) * Math.sin(azimuth), Math.cos(polar)];
  const position: Vec = add([...shape.eyeCentre] as Vec, scale(normal, shape.eyeRadius * 1.03));
  // Cards on the eye lie level, as text reads.
  const tangent = norm([normal[2], 0, -normal[0]]);
  return { position, normal, tangent: tangent[0] === 0 && tangent[2] === 0 ? ([1, 0, 0] as Vec) : tangent };
}

/** A place on the rod: along it, above and below in turn. */
function rodPlace(shape: YumiShape, index: number, capacity: number) {
  const from: Vec = [...shape.armRoot] as Vec;
  const to: Vec = [shape.eyeCentre[0] - shape.eyeRadius * 0.9, shape.eyeCentre[1], shape.eyeCentre[2]];
  const columns = Math.max(1, Math.ceil(capacity / 2));
  const column = Math.floor(index / 2);
  const t = (column + 0.5) / columns;
  const side = index % 2 === 0 ? 1 : -1;
  const along: Vec = add(from, scale(add(to, scale(from, -1)), t));
  // Mostly toward the viewer (a card seen edge-on cannot be read), a little
  // above or below so the two of a column sit either side of the rod.
  const normal = norm([0, side * 0.42, 0.9]);
  const position = add(along, scale(normal, shape.armRadius * 1.25));
  return { position, normal, tangent: [1, 0, 0] as Vec };
}

/** Her outline, as points: two rails along the body, the rod, the eye's ring. */
export function skeletonOf(shape: YumiShape): Array<[number, number, number]> {
  const points: Array<[number, number, number]> = [];
  const sweep = Math.PI * 2 - shape.gapHalf * 2;
  for (let i = 0; i <= 64; i += 1) {
    const angle = shape.gapHalf + (i / 64) * sweep;
    const radial: Vec = [Math.cos(angle), Math.sin(angle), 0];
    for (const r of [shape.shellRadius + shape.tubeRadius, shape.shellRadius - shape.tubeRadius]) {
      points.push([radial[0] * r, radial[1] * r, 0]);
    }
  }
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10;
    points.push([
      shape.armRoot[0] + (shape.eyeCentre[0] - shape.eyeRadius - shape.armRoot[0]) * t,
      shape.armRoot[1],
      shape.armRoot[2],
    ]);
  }
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2;
    points.push([shape.eyeCentre[0] + Math.cos(a) * shape.eyeRadius, shape.eyeCentre[1] + Math.sin(a) * shape.eyeRadius, shape.eyeCentre[2]]);
  }
  return points;
}

/** Capacity in whole blocks, never less than one block. */
export const capacityFor = (count: number, block: number) => Math.max(block, Math.ceil(count / block) * block);

/**
 * The sculpture of `items` (already the words of the view's language).
 * `newestFirst` decides which MAX_TILES are shown; places are then given
 * by part, group and age, oldest first within a group, so a new word
 * takes the next place of its run.
 */
export function buildWordSculpture(
  items: readonly VocabularyItem[],
  learning: LanguageCode,
  grouping: SculptureGrouping,
  shape: YumiShape,
  /** A word found in the list but past the budget: brought onto the stage in place of the oldest. */
  include?: string | null,
): WordSculpture {
  // Each date read once: this runs again on every tap (the chosen word is an input).
  const savedAt = new Map(items.map((item) => [item.id, Date.parse(item.created_at) || 0]));
  const time = (item: VocabularyItem) => savedAt.get(item.id) ?? 0;
  const newest = [...items].sort((a, b) => time(b) - time(a) || (a.id < b.id ? -1 : 1));
  const shownItems = newest.slice(0, MAX_TILES);
  if (include && shownItems.length === MAX_TILES && !shownItems.some((item) => item.id === include)) {
    const guest = newest.find((item) => item.id === include);
    if (guest) shownItems[MAX_TILES - 1] = guest;
  }

  /* Each word's first collection, in the order the collections were made. */
  const firstCollection = new Map<string, string>();
  for (const collection of grouping.collections) {
    for (const id of collection.itemIds) if (!firstCollection.has(id)) firstCollection.set(id, collection.key);
  }
  const groupOrder = [
    ...grouping.collections.map((collection) => `c:${collection.key}`),
    ...["people", "objects", "actions", "other"].map((kind) => `k:${kind}`),
  ];
  const rank = new Map(groupOrder.map((key, index) => [key, index]));

  const byPart: Record<SculpturePart, Array<{ item: VocabularyItem; group: string }>> = { U: [], I: [], O: [] };
  for (const item of shownItems) byPart[partOf(item.id)].push({ item, group: groupOf(item, grouping, firstCollection) });
  const byAge = (a: { item: VocabularyItem }, b: { item: VocabularyItem }) =>
    time(a.item) - time(b.item) || (a.item.id < b.item.id ? -1 : 1);
  /*
   * The rod is a small share, so a small library can leave it bare. Lend
   * it the oldest body words until it has its minimum: the oldest, so a
   * newly saved word never changes which ones are lent. A word that truly
   * belongs on the rod sends the youngest lent one back to the body.
   */
  const rodMinimum = Math.min(4, Math.floor(shownItems.length / 12));
  if (byPart.I.length < rodMinimum) {
    const moving = new Set([...byPart.U].sort(byAge).slice(0, rodMinimum - byPart.I.length));
    byPart.I.push(...moving);
    byPart.U = byPart.U.filter((entry) => !moving.has(entry));
  }
  // The body in runs by group, oldest first within each; the eye and the rod by age.
  byPart.U.sort((a, b) => (rank.get(a.group) ?? 99) - (rank.get(b.group) ?? 99) || byAge(a, b));
  byPart.O.sort(byAge);
  byPart.I.sort(byAge);

  const tiles: SculptureTile[] = [];
  const counts = new Map<string, number>();
  const push = (entry: { item: VocabularyItem; group: string }, part: SculpturePart, place: { position: Vec; normal: Vec; tangent: Vec }, width: number, height: number) => {
    const { label, lang } = tileLabel(entry.item, learning);
    tiles.push({ id: entry.item.id, label, lang, status: entry.item.status, group: entry.group, part, ...place, width, height });
    counts.set(entry.group, (counts.get(entry.group) ?? 0) + 1);
  };

  // The body: columns along the C, rows around the tube (the middle row first).
  const bodyCapacity = capacityFor(byPart.U.length, BLOCK.U);
  const rows = bodyCapacity >= 120 ? 5 : bodyCapacity >= 48 ? 3 : 1;
  const rowOrder = rows === 5 ? [2, 1, 3, 0, 4] : rows === 3 ? [2, 1, 3] : [2];
  // Each run starts a new column; a run's last column may be part full.
  const bodyPlaces: Array<{ column: number; row: number }> = [];
  let column = 0;
  let slot = 0;
  let run: string | null = null;
  for (const entry of byPart.U) {
    if (entry.group !== run) {
      if (slot > 0) column += 1;
      slot = 0;
      run = entry.group;
    }
    bodyPlaces.push({ column, row: rowOrder[slot] });
    slot += 1;
    if (slot === rows) {
      column += 1;
      slot = 0;
    }
  }
  const neededColumns = column + (slot > 0 ? 1 : 0);
  // Spare columns wait at the C's lower end: two at most once she has rows,
  // so that end never looks cut short (one row is a sparse strip anyway).
  const columnBlock = rows === 1 ? BLOCK.U : 2;
  const columns = Math.max(columnBlock, Math.ceil(neededColumns / columnBlock) * columnBlock);
  const arc = shape.shellRadius * (Math.PI * 2 - shape.gapHalf * 2);
  const cardWidth = Math.min(0.34, (arc / columns) * 0.9);
  // As tall as the rows allow, so the body is covered; one row may be a strip.
  const rowGap = ROW_SPACING * shape.tubeRadius * shape.shellDepth;
  const cardHeight = rows === 1 ? cardWidth * 0.45 : Math.min(cardWidth * 0.62, rowGap * 0.86);
  byPart.U.forEach((entry, index) => {
    const { column: at, row } = bodyPlaces[index];
    push(entry, "U", bodyPlace(shape, (at + 0.5) / columns, row), cardWidth, cardHeight);
  });

  // The eye.
  const eyeCapacity = capacityFor(byPart.O.length, BLOCK.O);
  const eyeCard = Math.min(0.26, Math.sqrt((Math.PI * shape.eyeRadius * shape.eyeRadius * 1.3) / eyeCapacity) * 0.9);
  byPart.O.forEach((entry, index) => {
    push(entry, "O", eyePlace(shape, index, eyeCapacity), eyeCard, eyeCard * 0.46);
  });

  // The rod.
  const rodCapacity = capacityFor(byPart.I.length, BLOCK.I);
  const rodLength = Math.abs(shape.eyeCentre[0] - shape.eyeRadius * 0.9 - shape.armRoot[0]);
  const rodCard = Math.min(0.22, (rodLength / Math.ceil(rodCapacity / 2)) * 0.9);
  byPart.I.forEach((entry, index) => {
    push(entry, "I", rodPlace(shape, index, rodCapacity), rodCard, rodCard * 0.41);
  });

  const names = new Map<string, { name: string; emoji?: string }>();
  for (const collection of grouping.collections) names.set(`c:${collection.key}`, { name: collection.name, emoji: collection.emoji });
  for (const [kind, name] of Object.entries(grouping.categoryNames)) names.set(`k:${kind}`, { name });
  const groups: SculptureGroup[] = groupOrder
    .filter((key) => counts.has(key))
    .map((key) => ({ key, name: names.get(key)?.name ?? key.slice(2), emoji: names.get(key)?.emoji, shown: counts.get(key) ?? 0 }));

  return { tiles, groups, body: { rows, columns }, skeleton: skeletonOf(shape), shown: tiles.length, total: items.length };
}

/**
 * Which words a filter keeps: every one; a collection's members; or every
 * word of a kind (in a collection or not, as a review of that kind takes
 * them, lib/review/scope.ts). Shown or not.
 */
export function matchesGroup(item: VocabularyItem, group: string | null, grouping: SculptureGrouping) {
  if (!group) return true;
  if (group.startsWith("c:")) {
    const collection = grouping.collections.find((entry) => `c:${entry.key}` === group);
    return Boolean(collection?.itemIds.includes(item.id));
  }
  const kind = item.category in grouping.categoryNames ? item.category : "other";
  return `k:${kind}` === group;
}
