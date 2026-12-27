import type { DailyNewsCard } from "@/lib/types/dailyNews";

export const DISCOVER_BATCH_SIZE = 8;
/** Enough recent candidates to balance topics without reading the whole pool. */
export const DISCOVER_CANDIDATE_LIMIT = 64;
/** Another publisher's story may be this much older than the newest, no more. */
const PUBLISHER_CHANGE_MS = 24 * 60 * 60 * 1000;
const FOCUS_CATEGORIES = ["art", "technology", "fashion"];

/** Input is newest first and already filtered for this reader's language/history. */
export function selectDiscoverBatch(cards: DailyNewsCard[]): DailyNewsCard[] {
  const selected: DailyNewsCard[] = [];
  const used = new Set<string>();
  const key = (card: DailyNewsCard) => card.sourceUrl || card.id || card.itemId || "";
  const add = (card: DailyNewsCard | undefined) => {
    if (!card || !key(card) || used.has(key(card))) return;
    selected.push(card);
    used.add(key(card));
  };

  // Two rounds give all three interests a place near the top. Prefer another
  // publisher in round two, then fall back to the freshest available story:
  // also when the other publisher's is over a day older, which used to bring
  // up Technology stories of four and five days (2026-12-27).
  for (let round = 0; round < 2; round++) {
    for (const category of FOCUS_CATEGORIES) {
      const matches = cards.filter(card => card.category.trim().toLowerCase() === category && !used.has(key(card)));
      const publishers = new Set(selected.filter(card => card.category.trim().toLowerCase() === category).map(card => card.sourceName));
      const newest = Date.parse(matches[0]?.publishedAt ?? "");
      const tooOld = (card: DailyNewsCard) => newest - Date.parse(card.publishedAt) > PUBLISHER_CHANGE_MS;
      add(matches.find(card => !publishers.has(card.sourceName) && !tooOld(card)) ?? matches[0]);
    }
  }

  // Missing topics never leave holes; retain the newest general coverage too.
  for (const card of cards) {
    if (selected.length >= DISCOVER_BATCH_SIZE) break;
    add(card);
  }
  return selected;
}
