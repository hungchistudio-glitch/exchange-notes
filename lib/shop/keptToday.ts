import { isLanguageCode, type LanguageCode } from "@/lib/languages";

type Kept = {
  created_at?: string | null;
  word: string;
  word_language?: string | null;
  texts?: unknown;
};

/**
 * Today's words, by the reader's own clock: how many were kept, how many in
 * each language (the parrot's tail, lib/yumi3d/parrot.ts), and the last one
 * in the language being learned. With none today the last kept before it
 * stays, so the word locket is never blank for long.
 */
export function keptToday(items: readonly Kept[], learning: LanguageCode, now = new Date()): { count: number; word: string | null; tongues: Partial<Record<LanguageCode, number>> } {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let count = 0;
  const tongues: Partial<Record<LanguageCode, number>> = {};
  let word: string | null = null;
  let latest = -Infinity;
  for (const item of items) {
    const at = Date.parse(item.created_at ?? "");
    if (!Number.isFinite(at)) continue;
    if (at >= midnight) {
      count += 1;
      const tongue = item.word_language;
      if (isLanguageCode(tongue)) tongues[tongue] = (tongues[tongue] ?? 0) + 1;
    }
    if (at <= latest) continue;
    const text = ((item.texts as Partial<Record<LanguageCode, string>> | null | undefined)?.[learning]
      ?? (item.word_language === learning ? item.word : "")).trim();
    if (text) { latest = at; word = text; }
  }
  return { count, word, tongues };
}
