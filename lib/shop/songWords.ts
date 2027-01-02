import type { LanguageCode } from "@/lib/languages";
import type { VocabularyItem } from "@/lib/types/app";
import { getVocabularyCardSides } from "@/lib/vocabulary/cardSides";
import { starterWords } from "@/lib/vocabulary/starterWords";

/** From so many of those kept last, whatever language each is in. */
const AMONG = 60;
/** As wide as this many letters at most, or two notes lie on each other (a Chinese, Japanese or Korean character is two). */
const WIDEST = 13;
const width = (text: string) => [...text].reduce((sum, one) => sum + (/[\u1100-\u11ff\u2e80-\ud7ff\uf900-\ufaff\uff00-\uff60]/.test(one) ? 2 : 1), 0);

/**
 * The words one of Yumi's little ones sings (Chi, 2027-01-01: 音符變成你的字):
 * the reader's own, a different handful each time, each once; a few to begin
 * with where there are not enough yet.
 */
export function songWords(items: readonly VocabularyItem[], learning: LanguageCode, support: LanguageCode | undefined, count: number, random = Math.random): Array<{ text: string; lang: LanguageCode }> {
  const sung: Array<{ text: string; lang: LanguageCode }> = [], had = new Set<string>();
  const add = (text: string, lang: LanguageCode) => {
    const key = text.toLocaleLowerCase();
    if (!text || had.has(key) || width(text) > WIDEST || sung.length >= count) return;
    had.add(key);
    sung.push({ text, lang });
  };
  const own = [...items].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "")).slice(0, AMONG);
  for (let i = own.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [own[i], own[j]] = [own[j], own[i]]; }
  for (const item of own) { const { primary } = getVocabularyCardSides(item, learning, support); add(primary.text.trim(), primary.language); }
  for (const text of starterWords(learning)) add(text, learning);
  // A short song is sung again from the top rather than in silence.
  for (let i = 0; sung.length && sung.length < count; i += 1) sung.push(sung[i]);
  return sung;
}
