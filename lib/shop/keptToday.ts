import type { LanguageCode } from "@/lib/languages";

type Kept = {
  created_at?: string | null;
  word: string;
  word_language?: string | null;
  texts?: unknown;
};

/**
 * Today's words, by the reader's own clock: how many were kept, and the last
 * one in the language being learned. With none today the last kept before it
 * stays, so the word locket is never blank for long.
 */
export function keptToday(items: readonly Kept[], learning: LanguageCode, now = new Date()): { count: number; word: string | null } {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let count = 0;
  let word: string | null = null;
  let latest = -Infinity;
  for (const item of items) {
    const at = Date.parse(item.created_at ?? "");
    if (!Number.isFinite(at)) continue;
    if (at >= midnight) count += 1;
    if (at <= latest) continue;
    const text = ((item.texts as Partial<Record<LanguageCode, string>> | null | undefined)?.[learning]
      ?? (item.word_language === learning ? item.word : "")).trim();
    if (text) { latest = at; word = text; }
  }
  return { count, word };
}
