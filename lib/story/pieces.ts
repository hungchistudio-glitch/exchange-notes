import type { LanguageCode } from "@/lib/languages";
import { segmentWords } from "@/lib/spokenWords";

/** What stands between two sentences: nothing where nothing stands between two words. */
export const betweenSentences = (language: LanguageCode) => (language === "zh-TW" || language === "ja" ? "" : " ");

/** A run of a sentence drawn alike: one of the day's words (`mark`, its number in `marks`), a word, or what stands between words. */
export type Piece = { start: number; end: number; text: string; word: boolean; lit: boolean };
export type Run = { mark: number | null; start: number; pieces: Piece[] };
type Range = { start: number; end: number };

/** The sentence cut at its words, at the day's words and at what is being said, in order, nothing left out. */
export function sentenceRuns(text: string, speechTag: string, marks: readonly Range[], lit: Range | null): Run[] {
  const words = segmentWords(text, speechTag);
  const cuts = new Set([0, text.length]);
  for (const { start, end } of [...words, ...marks, ...(lit ? [lit] : [])]) {
    cuts.add(Math.min(start, text.length));
    cuts.add(Math.min(end, text.length));
  }
  const at = [...cuts].sort((a, b) => a - b);
  const runs: Run[] = [];
  for (let i = 0; i + 1 < at.length; i += 1) {
    const [start, end] = [at[i], at[i + 1]];
    const inside = (range: Range) => range.start <= start && end <= range.end;
    const mark = marks.findIndex(inside);
    const piece: Piece = { start, end, text: text.slice(start, end), word: words.some((word) => word.word && inside(word)), lit: Boolean(lit && inside(lit)) };
    const last = runs.at(-1);
    if (last && last.mark === (mark < 0 ? null : mark)) last.pieces.push(piece);
    else runs.push({ mark: mark < 0 ? null : mark, start, pieces: [piece] });
  }
  return runs;
}
