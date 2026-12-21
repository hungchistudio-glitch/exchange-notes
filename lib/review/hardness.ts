/* How hard one of the reader's own words has been for them. Used by Yumi's
   companions, who bring the harder ones (lib/shop/companionWords.ts), and by
   the welcome back, which starts with the easiest (lib/review/scope.ts).
   One measure, so "easy" means the same thing in both. */

export type AskedWord = {
  review_count?: number | null;
  correct_count?: number | null;
  review_lapses?: number | null;
  difficulty?: string | null;
};

/* Kanji, kana and hanzi carry about two letters' worth each; Hangul a little less. */
const WIDE = /[぀-ヿ㐀-鿿豈-﫿]/;
const HANGUL = /[가-힯]/;
const lettersIn = (text: string) => [...text.trim()].reduce((n, ch) => n + (WIDE.test(ch) ? 2 : HANGUL.test(ch) ? 1.5 : /\s/.test(ch) ? 0 : 1), 0);

/**
 * The times it was forgotten, how often it was not got right, and how long
 * it is. A word never asked counts as half got right. Higher is harder.
 */
export function hardness(item: AskedWord, text: string): number {
  const asked = item.review_count ?? 0;
  const missed = asked > 0 ? 1 - Math.min(asked, item.correct_count ?? 0) / asked : 0.5;
  const marked = item.difficulty === "hard" ? 1 : item.difficulty === "easy" ? -0.5 : 0;
  return (item.review_lapses ?? 0) * 1.2 + missed * 2 + Math.min(lettersIn(text), 18) / 6 + marked;
}
