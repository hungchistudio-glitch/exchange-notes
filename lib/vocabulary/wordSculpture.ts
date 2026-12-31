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

   Where a word goes is arrangement, not a lesson, and she is whole from the
   first word on (Chi, 2026-12-31: 第一個字就有完整的 Yumi). Her skin is a
   mosaic of places, and those no word has yet are drawn as faint blanks.

   Under BANDS_FROM words the skin is always the same hundred places, and a
   word's place is its id's, anywhere on her: her few words stand all over
   her, and every word kept lights one more place. The first word ever kept
   is her pupil.

   From BANDS_FROM on (Chi, 2026-11-28: 收藏夾成群沿身體排) each word's part
   comes from its id (about four fifths on the body, a sixth on the eye, a
   few on the rod), so the eye does not "mean" nouns or anything else, and
   along the body the words lie in runs by their collection (its first one,
   in the order the reader made them), or by their kind when they have none:
   a collection is a band of the body, and choosing it lights that band. The
   more words, the finer the mosaic: rows are added round the body as it
   fills, so the cards keep their shape and the skin stays closed with fifty
   words and with a thousand.

   Every word is on her (Chi, 2026-12-31: 所有的字都在她身上). Only the
   newest 300 were until then, so in a library of a thousand not one word
   being learnt, or due again, was to be seen. MAX_TILES is a limit no
   reader has met; past it the words ever reviewed go first, then the newest.

   Stable on purpose:
   - a word keeps its place under the same filter (filtering only dims; it
     never re-lays the sculpture);
   - under BANDS_FROM a new word moves nothing: words take their places in
     the order they were kept, so a later one can never push an earlier one;
   - in bands each run takes whole columns, so saving a word fills the next
     place of its run's last column and moves nothing else; only when that
     column is full do the runs after it step along by one column, and only
     when the body's columns are used up does the spacing change (with very
     many small groups the runs share columns, and those after it step on by
     one place);
   - the eye and the rod are filled in the order the words were saved, so a
     new word takes the next place there and moves nothing until a block
     fills;
   - nothing here is random; the same library draws the same Yumi.
   ========================================================= */

/** The most cards on the stage. Not a limit on the library. */
export const MAX_TILES = 2000;
/** From this many words on, they lie in bands by collection and kind. */
export const BANDS_FROM = 48;
/** Her skin while the words are few: the places of her body, her eye and her rod. */
const FIRST_SKIN = { rows: 3, columns: 22, O: 30, I: 4 } as const;
const FIRST_BODY = FIRST_SKIN.rows * FIRST_SKIN.columns;
/** How many places she has while the words are few. */
export const FIRST_PLACES = FIRST_BODY + FIRST_SKIN.O + FIRST_SKIN.I;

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

/** One place of the mosaic: a card stands here, or could. */
export type SculpturePlace = {
  part: SculpturePart;
  /** Centre, outward normal and the card's long axis, in her units. */
  position: [number, number, number];
  normal: [number, number, number];
  tangent: [number, number, number];
  /** Card size, in her units. */
  width: number;
  height: number;
};

export type SculptureTile = SculpturePlace & {
  id: string;
  label: string;
  /** The language the label is in (the word's own when it has no text in the learning language). */
  lang: LanguageCode;
  status: VocabularyStatus;
  group: string;
};

export type WordSculpture = {
  tiles: SculptureTile[];
  /** Places no word has yet: she is whole without them being words. */
  blanks: SculpturePlace[];
  groups: SculptureGroup[];
  /** Whether each group lies together along the body (from BANDS_FROM words). */
  banded: boolean;
  /** How the body is laid: rows around the tube, columns along the C. */
  body: { rows: number; columns: number };
  /** Cards on the stage, and words the view holds in all. */
  shown: number;
  total: number;
};

export type SculptureGrouping = {
  collections: Array<{ key: string; name: string; emoji?: string; itemIds: readonly string[] }>;
  categoryNames: Record<string, string>;
};

/* Shares of the cards by part, by id. */
const SHARE_O = 0.18;
const SHARE_I = 0.04;
/* The eye's and the rod's places grow in blocks of this many. */
const BLOCK = { O: 8, I: 4 } as const;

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

/**
 * Whether these words lie on her as those do: the same ones, spelt the same
 * and of the same kind. An answer changes a word's row, not its place, and
 * laying a thousand cards out again took as long as a frame or two.
 */
export function layAlike(a: readonly VocabularyItem[], b: readonly VocabularyItem[], learning: LanguageCode): boolean {
  return a.length === b.length && a.every((item, index) => {
    const other = b[index];
    if (item === other) return true;
    if (item.id !== other.id || item.category !== other.category || item.created_at !== other.created_at) return false;
    const [mine, its] = [tileLabel(item, learning), tileLabel(other, learning)];
    return mine.label === its.label && mine.lang === its.lang;
  });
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

/* ---- the body: rows of cards round the tube, columns along the C ---- */

/** The tube's surface, where the cards lie. */
const surfaceOf = (shape: YumiShape) => shape.tubeRadius * 1.04;
/** A card's height for its width: every card on her has about this shape, and so has a word's picture (lib/yumi3d/wordAtlas.ts). */
const CARD_RATIO = 0.42;
/** How far round the tube the rows reach, in radians, and the most between two of them. */
const BAND = 1.9;
const ROW_STEP = 0.34;
/** The body never has fewer columns: the skin is closed, however few the words. */
const MIN_COLUMNS = FIRST_SKIN.columns;
const COLUMN_FILL = 0.9;

const rowStep = (rows: number) => Math.min(ROW_STEP, BAND / rows);
/** Its angle round the tube from the front: below nought on the outer side of the C. */
const rowAngle = (rows: number, row: number) => (row - (rows - 1) / 2) * rowStep(rows);
/** The rows as they are filled: the front one first, then those either side of it. */
export function rowOrder(rows: number): number[] {
  const middle = (rows - 1) / 2;
  return Array.from({ length: rows }, (_, row) => row).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle) || a - b);
}
const sweepOf = (shape: YumiShape) => Math.PI * 2 - shape.gapHalf * 2;
const cardHeight = (shape: YumiShape, rows: number) => rowStep(rows) * surfaceOf(shape) * 0.92;
/** The most columns this many rows may have: a card narrower than this would not hold its word. */
const mostColumns = (shape: YumiShape, rows: number) =>
  Math.max(MIN_COLUMNS, Math.floor((sweepOf(shape) * shape.shellRadius * COLUMN_FILL * CARD_RATIO) / (cardHeight(shape, rows) * 1.08)));

/** A place on the body, `u` along the C (0 to 1), in one of its `rows`; `columns` says how wide its card is. */
function bodyPlace(shape: YumiShape, u: number, rows: number, row: number, columns: number): SculpturePlace {
  const angle = shape.gapHalf + u * sweepOf(shape);
  // Around the tube, centred on its front (+z, toward the viewer): from the
  // outer side of the C over the front to the inner side.
  const around = Math.PI / 2 + rowAngle(rows, row);
  const radial: Vec = [Math.cos(angle), Math.sin(angle), 0];
  const r = surfaceOf(shape);
  const centre: Vec = scale(radial, shape.shellRadius);
  // The tube is an ellipse in section (deeper than wide): its surface, and its normal.
  const position: Vec = add(centre, [radial[0] * Math.cos(around) * r, radial[1] * Math.cos(around) * r, Math.sin(around) * r * shape.shellDepth]);
  const normal: Vec = norm([radial[0] * Math.cos(around), radial[1] * Math.cos(around), Math.sin(around) / shape.shellDepth]);
  // The way round is longer on the outer side of the C than on the inner: so are the cards.
  const width = (COLUMN_FILL * sweepOf(shape) * (shape.shellRadius + Math.cos(around) * r)) / columns;
  return { part: "U", position, normal, tangent: readable([-Math.sin(angle), Math.cos(angle), 0]), width, height: cardHeight(shape, rows) };
}

/*
 * A card's long axis, turned so its word reads from the front: left to
 * right, never upside down; up the page where the body runs up and down.
 */
function readable(tangent: Vec): Vec {
  if (tangent[0] < -0.25 || (Math.abs(tangent[0]) <= 0.25 && tangent[1] < 0)) return [-tangent[0], -tangent[1], -tangent[2]];
  return tangent;
}

/** How far off the view axis the eye's cards reach. */
const EYE_REACH = (66 * Math.PI) / 180;

/**
 * The eye's front, laid in level rows like bricks, so it is as closed as the
 * body: `capacity` places, the pupil in the middle first and outward from it.
 */
function eyePlaces(shape: YumiShape, capacity: number): SculpturePlace[] {
  const r = shape.eyeRadius * 1.03;
  const lay = (rows: number, width: number, height: number) => {
    const places: SculpturePlace[] = [];
    const step = (2 * EYE_REACH) / rows;
    const pitch = width / 0.92;
    for (let row = 0; row < rows; row += 1) {
      const fromMiddle = (rows - 1) / 2 - row;
      const up = fromMiddle * step;
      const half = Math.acos(Math.min(1, Math.cos(EYE_REACH) / Math.cos(up)));
      const round = r * Math.cos(up);
      // An odd number in the middle row, and odd and even by turns from there: bricks, one of them the pupil.
      const room = Math.floor((2 * half * round) / pitch + 0.6);
      const even = Math.abs(fromMiddle) % 2;
      const count = Math.max(even ? 2 : 1, room % 2 === even ? room - 1 : room);
      for (let i = 0; i < count; i += 1) {
        const across = ((i - (count - 1) / 2) * pitch) / round;
        const normal: Vec = [Math.sin(across) * Math.cos(up), Math.sin(up), Math.cos(across) * Math.cos(up)];
        places.push({
          part: "O",
          position: add([...shape.eyeCentre] as Vec, scale(normal, r)),
          normal,
          // Level, as text reads.
          tangent: [Math.cos(across), 0, -Math.sin(across)],
          width,
          height,
        });
      }
    }
    return places;
  };
  // The fewest rows, and in them the widest cards, that make places enough.
  for (let rows = 5; ; rows += 2) {
    const height = ((2 * EYE_REACH) / rows) * r * 0.92;
    for (let ratio = 0.34; ratio < CARD_RATIO + 0.005; ratio += 0.01) {
      const places = lay(rows, height / ratio, height);
      if (places.length < capacity) continue;
      // Those that face the reader most are nearest its middle.
      return places
        .sort((a, b) => b.normal[2] - a.normal[2] || b.position[1] - a.position[1] || a.position[0] - b.position[0])
        .slice(0, capacity);
    }
  }
}

/** What is seen of the rod, from the body to the eye: `capacity` places in columns, in rows round its front. */
function rodPlaces(shape: YumiShape, capacity: number): SculpturePlace[] {
  // Between the body and the eye: a card inside either of them could be neither read nor tapped.
  const from: Vec = [shape.armRoot[0] + shape.tubeRadius * 0.85, shape.armRoot[1], shape.armRoot[2]];
  const to: Vec = [shape.eyeCentre[0] - shape.eyeRadius * 0.9, shape.eyeCentre[1], shape.eyeCentre[2]];
  const rows = Math.max(2, Math.round(Math.sqrt(capacity * 0.84)));
  const columns = Math.max(1, Math.ceil(capacity / rows));
  const order = rowOrder(rows);
  const reach = shape.armRadius * 1.25;
  // Facing the viewer, more than round it: a card seen edge-on cannot be read.
  const step = Math.min(0.8, 1.7 / rows);
  const width = Math.min(0.3, (Math.abs(to[0] - from[0]) / columns) * COLUMN_FILL);
  return Array.from({ length: capacity }, (_, index) => {
    const along: Vec = add(from, scale(add(to, scale(from, -1)), (Math.floor(index / rows) + 0.5) / columns));
    const angle = ((rows - 1) / 2 - order[index % rows]) * step;
    const normal: Vec = [0, Math.sin(angle), Math.cos(angle)];
    return { part: "I", position: add(along, scale(normal, reach)), normal, tangent: [1, 0, 0], width, height: Math.min(width * CARD_RATIO, step * reach * 0.92) };
  });
}

/** Her whole skin while the words are few: the body's places along the C, then the eye's, then the rod's. */
function firstSkin(shape: YumiShape): SculpturePlace[] {
  const { rows, columns, O, I } = FIRST_SKIN;
  const order = rowOrder(rows);
  return [
    ...Array.from({ length: rows * columns }, (_, i) => bodyPlace(shape, (Math.floor(i / rows) + 0.5) / columns, rows, order[i % rows], columns)),
    ...eyePlaces(shape, O),
    ...rodPlaces(shape, I),
  ];
}

/*
 * Which place each of a few words has: its id says where it would stand,
 * and where that is taken, a fixed stride finds the next free one. Given in
 * the order the words were kept, so a new one never moves the others.
 */
function firstPlaces(ids: readonly string[]): number[] {
  const taken = new Set<number>();
  return ids.map((id, index) => {
    // The first word ever kept is her pupil.
    let at = index === 0 ? FIRST_BODY : (FIRST_BODY + Math.floor(idUnit(id) * FIRST_PLACES)) % FIRST_PLACES;
    while (taken.has(at)) at = (at + STRIDE) % FIRST_PLACES;
    taken.add(at);
    return at;
  });
}
/** Shares no factor with FIRST_PLACES, so it comes to every place before it comes to one twice. */
const STRIDE = 37;

/** Capacity in whole blocks, never less than one block. */
export const capacityFor = (count: number, block: number) => Math.max(block, Math.ceil(count / block) * block);

/**
 * The sculpture of `items` (already the words of the view's language).
 * Places are given by part, group and age, oldest first within a group, so
 * a new word takes the next place of its run.
 */
export function buildWordSculpture(
  items: readonly VocabularyItem[],
  learning: LanguageCode,
  grouping: SculptureGrouping,
  shape: YumiShape,
  /** A word found in the list but past MAX_TILES: brought onto the stage in place of the last. */
  include?: string | null,
): WordSculpture {
  // Each date read once.
  const savedAt = new Map(items.map((item) => [item.id, Date.parse(item.created_at) || 0]));
  const time = (item: VocabularyItem) => savedAt.get(item.id) ?? 0;
  let shownItems = [...items];
  if (items.length > MAX_TILES) {
    const met = (item: VocabularyItem) => (item.last_reviewed_at ? 1 : 0);
    shownItems.sort((a, b) => met(b) - met(a) || time(b) - time(a) || (a.id < b.id ? -1 : 1));
    const guest = include ? shownItems.slice(MAX_TILES).find((item) => item.id === include) : undefined;
    shownItems = shownItems.slice(0, MAX_TILES);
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

  type Entry = { item: VocabularyItem; group: string };
  const byAge = (a: Entry, b: Entry) => time(a.item) - time(b.item) || (a.item.id < b.item.id ? -1 : 1);
  const entries: Entry[] = shownItems.map((item) => ({ item, group: groupOf(item, grouping, firstCollection) })).sort(byAge);

  const tiles: SculptureTile[] = [];
  const blanks: SculpturePlace[] = [];
  const counts = new Map<string, number>();
  const push = (entry: Entry, place: SculpturePlace) => {
    const { label, lang } = tileLabel(entry.item, learning);
    tiles.push({ id: entry.item.id, label, lang, status: entry.item.status, group: entry.group, ...place });
    counts.set(entry.group, (counts.get(entry.group) ?? 0) + 1);
  };
  const banded = entries.length >= BANDS_FROM;
  let body: WordSculpture["body"] = { rows: FIRST_SKIN.rows, columns: FIRST_SKIN.columns };

  if (!banded) {
    const at = firstPlaces(entries.map((entry) => entry.item.id));
    const entryAt = new Map(at.map((place, index) => [place, entries[index]]));
    firstSkin(shape).forEach((place, index) => {
      const entry = entryAt.get(index);
      if (entry) push(entry, place);
      else blanks.push(place);
    });
  } else {
    const byPart: Record<SculpturePart, Entry[]> = { U: [], I: [], O: [] };
    for (const entry of entries) byPart[partOf(entry.item.id)].push(entry);
    /*
     * The rod is a small share, so chance can leave it bare. Lend it the
     * oldest body words until it has its minimum: the oldest, so a newly
     * saved word never changes which ones are lent. A word that truly
     * belongs on the rod sends the youngest lent one back to the body.
     */
    if (byPart.I.length < BLOCK.I) {
      const moving = new Set(byPart.U.slice(0, BLOCK.I - byPart.I.length));
      byPart.I = [...byPart.I, ...moving].sort(byAge);
      byPart.U = byPart.U.filter((entry) => !moving.has(entry));
    }
    // The body in runs by group, oldest first within each.
    byPart.U.sort((a, b) => (rank.get(a.group) ?? 99) - (rank.get(b.group) ?? 99) || byAge(a, b));

    // Each run starts a new column; a run's last column may be part full.
    const laid = (rows: number, whole: boolean) => {
      const places: Array<{ column: number; slot: number }> = [];
      let column = 0;
      let slot = 0;
      let run: string | null = null;
      for (const entry of byPart.U) {
        if (whole && entry.group !== run && slot > 0) {
          column += 1;
          slot = 0;
        }
        run = entry.group;
        places.push({ column, slot });
        slot += 1;
        if (slot === rows) {
          column += 1;
          slot = 0;
        }
      }
      return { places, needed: column + (slot > 0 ? 1 : 0) };
    };
    // As few rows as hold them all with cards wide enough for a word.
    const fit = (whole: boolean) => {
      for (let rows: number = FIRST_SKIN.rows; ; rows += 1) {
        const lay = laid(rows, whole);
        if (lay.needed <= mostColumns(shape, rows)) return { rows, ...lay };
      }
    };
    // Very many small groups would leave her mostly blank: then they share columns, one after another.
    const shared = fit(false);
    const own = fit(true);
    const lay = own.rows > shared.rows + 2 ? shared : own;
    const rows = lay.rows;
    // Columns are added two at a time, so that a new word seldom moves the rest.
    const columns = Math.max(MIN_COLUMNS, Math.ceil(lay.needed / 2) * 2);
    body = { rows, columns };
    const order = rowOrder(rows);
    const taken = new Set<number>();
    byPart.U.forEach((entry, index) => {
      const { column, slot } = lay.places[index];
      taken.add(column * rows + slot);
      push(entry, bodyPlace(shape, (column + 0.5) / columns, rows, order[slot], columns));
    });
    for (let column = 0; column < columns; column += 1) {
      for (let slot = 0; slot < rows; slot += 1) {
        if (!taken.has(column * rows + slot)) blanks.push(bodyPlace(shape, (column + 0.5) / columns, rows, order[slot], columns));
      }
    }

    // The eye and the rod, by age; what is left of their blocks is blank.
    const eye = eyePlaces(shape, Math.max(FIRST_SKIN.O, capacityFor(byPart.O.length, BLOCK.O)));
    const rod = rodPlaces(shape, capacityFor(byPart.I.length, BLOCK.I));
    for (const [words, places] of [[byPart.O, eye], [byPart.I, rod]] as const) {
      places.forEach((place, i) => {
        if (i < words.length) push(words[i], place);
        else blanks.push(place);
      });
    }
  }

  const names = new Map<string, { name: string; emoji?: string }>();
  for (const collection of grouping.collections) names.set(`c:${collection.key}`, { name: collection.name, emoji: collection.emoji });
  for (const [kind, name] of Object.entries(grouping.categoryNames)) names.set(`k:${kind}`, { name });
  const groups: SculptureGroup[] = groupOrder
    .filter((key) => counts.has(key))
    .map((key) => ({ key, name: names.get(key)?.name ?? key.slice(2), emoji: names.get(key)?.emoji, shown: counts.get(key) ?? 0 }));

  return { tiles, blanks, groups, banded, body, shown: tiles.length, total: items.length };
}

/**
 * Which words a filter keeps: every one; those that have come so far
 * ("s:learning", a colour of hers); a collection's members; or every word of
 * a kind (in a collection or not, as a review of that kind takes them,
 * lib/review/scope.ts). Shown or not.
 */
export function matchesGroup(item: VocabularyItem, group: string | null, grouping: SculptureGrouping) {
  if (!group) return true;
  if (group.startsWith("s:")) return `s:${item.status}` === group;
  if (group.startsWith("c:")) {
    const collection = grouping.collections.find((entry) => `c:${entry.key}` === group);
    return Boolean(collection?.itemIds.includes(item.id));
  }
  const kind = item.category in grouping.categoryNames ? item.category : "other";
  return `k:${kind}` === group;
}
