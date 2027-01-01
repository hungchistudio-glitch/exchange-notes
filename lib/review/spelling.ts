import type { LanguageCode } from "@/lib/languages";
import { segmentWords } from "@/lib/spokenWords";

/* =========================================================
   A word taken apart into letter capsules (Chi, 2026-12-31: 用膠囊拼字)

   Each capsule is one letter, or one character in Chinese, Japanese and
   Korean; a long word goes in pieces of two or three, and a phrase word by
   word, so there are never more than a dozen places to fill. Spaces, hyphens
   and apostrophes are written in already: nobody is asked where they go.

   A few capsules do not belong. In Latin letters, the bare twin of an
   accented one first (e beside é), which is what a speller gets wrong; in the
   other three, characters out of the reader's own words, because the two
   characters of a word alone would only have to be put the right way round.

   The same word is taken apart the same way every time it is drawn, so
   nothing jumps while it is on the screen; `seed` changes that.
   ========================================================= */

/** One place in the word: to be filled, or written in already. */
export type Cell = { text: string; asked: boolean };
export type Spelling = {
  /** The word as it reads when it is right. */
  word: string;
  cells: Cell[];
  /** Every capsule, in the order they lie in. */
  tiles: string[];
  /** Pieces of more than one letter: their capsules are as wide as they are. */
  wide: boolean;
};

const MOST_LETTERS = 12;
const MOST_PIECES = 12;
const LETTER = /[\p{L}\p{M}\p{N}]/u;
const COMMON = "etaionsrlcdumpghbvfy";
/* For a library with one word in it: some to lay beside its own. */
const SPARE: Partial<Record<LanguageCode, string>> = { "zh-TW": "人天心手大日本水", ja: "人日手心水のにるしたアイスト", ko: "가나다라마바사하" };
/* Kana beside a word in kanji would be no company for it. */
const SCRIPTS = [/\p{Script=Han}/u, /\p{Script=Hiragana}/u, /\p{Script=Katakana}/u, /\p{Script=Hangul}/u];

const isEastAsian = (language: LanguageCode) => language === "zh-TW" || language === "ja" || language === "ko";

export function graphemes(text: string): string[] {
  if (typeof Intl.Segmenter !== "function") return Array.from(text);
  return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment);
}

/** Chance that comes out the same for the same words. */
export function chanceOf(seed: string): () => number {
  let state = 2_166_136_261;
  for (let i = 0; i < seed.length; i += 1) state = Math.imul(state ^ seed.charCodeAt(i), 16_777_619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function shuffled<T>(items: readonly T[], chance: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(chance() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const bare = (letter: string) => letter.normalize("NFD").replace(/\p{M}/gu, "");

/** What is asked of a saved word: without the note in brackets, and the first of two given together. */
export function askedPart(term: string): string {
  return term
    .replace(/\s*[(（[［][^)）\]］]*[)）\]］]/g, " ")
    .split(/\s*[/／;；、]\s*/)[0]
    .replace(/\s+/g, " ")
    .trim();
}

/** The word's places. Null when it would take more of them than fit under a thumb. */
function cellsOf(word: string, language: LanguageCode): { cells: Cell[]; wide: boolean } | null {
  const letters = graphemes(word);
  const count = letters.filter((letter) => LETTER.test(letter)).length;
  if (count === 0) return null;
  if (count <= MOST_LETTERS) return { cells: letters.map((text) => ({ text, asked: LETTER.test(text) })), wide: false };

  const words = segmentWords(word, language);
  const asked = words.filter((part) => part.word).length;
  if (asked >= 3) {
    if (asked > MOST_PIECES) return null;
    return { cells: words.map((part) => ({ text: part.text, asked: part.word })), wide: true };
  }

  /* One long word, or two: in even pieces, seven at most to a word. */
  const cells: Cell[] = [];
  let run: string[] = [];
  const cut = () => {
    if (run.length === 0) return;
    const pieces = Math.min(7, Math.ceil(run.length / 2));
    for (let i = 0; i < pieces; i += 1) {
      const from = Math.round((i * run.length) / pieces);
      cells.push({ text: run.slice(from, Math.round(((i + 1) * run.length) / pieces)).join(""), asked: true });
    }
    run = [];
  };
  for (const letter of letters) {
    if (LETTER.test(letter)) run.push(letter);
    else {
      cut();
      cells.push({ text: letter, asked: false });
    }
  }
  cut();
  return cells.filter((cell) => cell.asked).length > MOST_PIECES ? null : { cells, wide: true };
}

function strangers(pieces: readonly string[], wide: boolean, language: LanguageCode, others: readonly string[], chance: () => number): string[] {
  const own = new Set(pieces.map((piece) => piece.toLocaleLowerCase()));
  const fresh = (from: readonly string[], count: number) =>
    [...new Set(from)].filter((piece) => !own.has(piece.toLocaleLowerCase())).slice(0, Math.max(0, count));

  if (wide) {
    /* Pieces of a word have no strangers that would not look it; words have. */
    if (!pieces.some((piece) => graphemes(piece).length > 3)) return [];
    return fresh(shuffled(others.filter((other) => !/\s/.test(other) && graphemes(other).length <= 10), chance), 2);
  }
  if (isEastAsian(language)) {
    const wanted = Math.min(4, Math.max(2, 6 - pieces.length));
    const scripts = SCRIPTS.filter((script) => pieces.some((piece) => script.test(piece)));
    const alike = (from: readonly string[]) => from.filter((letter) => scripts.some((script) => script.test(letter)));
    return fresh([...alike(shuffled(others.flatMap(graphemes), chance)), ...alike(graphemes(SPARE[language] ?? ""))], wanted);
  }
  const wanted = pieces.length <= 4 ? 6 - pieces.length : pieces.length <= 9 ? 2 : 1;
  const twins = pieces.map((piece) => bare(piece).toLocaleLowerCase());
  return fresh([...twins, ...shuffled(graphemes(COMMON), chance)], wanted);
}

/** Null for a word that cannot be put together so: nothing to put, or far too much of it. */
export function spellingOf(word: string, language: LanguageCode, others: readonly string[], seed: string): Spelling | null {
  const whole = word.normalize("NFC").trim();
  const taken = cellsOf(whole, language);
  if (!taken) return null;
  const chance = chanceOf(`${seed}:${whole}`);
  const pieces = taken.cells.filter((cell) => cell.asked).map((cell) => cell.text);
  const capitals = !isEastAsian(language) && pieces.every((piece) => piece === piece.toLocaleUpperCase());
  const added = strangers(pieces, taken.wide, language, others, chance).map((piece) => (capitals ? piece.toLocaleUpperCase() : piece));
  /* One place and nothing else to choose from is not a question. */
  if (pieces.length + added.length < 3) return null;
  let tiles = shuffled([...pieces, ...added], chance);
  /* Never lying in the very order they go in. */
  if (pieces.length > 1 && tiles.slice(0, pieces.length).join("") === pieces.join("")) tiles = [...tiles.slice(1), tiles[0]];
  return { word: whole, cells: taken.cells, tiles, wide: taken.wide };
}
