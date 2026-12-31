/* =========================================================
   Where Word Yumi's listen tour got to (Chi, 2026-12-31)

   It read the same first eighty words every time. Now it goes through all
   of them along her, and the next one starts after the last word heard to
   its end. Kept on this device, for the account it was; a place in a tour
   is not something to carry from phone to phone.
   ========================================================= */

const KEY = "exchange-notes:word-yumi-tour";

/** The last word heard to its end, or passed over. */
export function noteTourWord(owner: string | null, id: string) {
  if (!owner) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ owner, id }));
  } catch {
    // Nowhere to keep it: the next tour starts from the beginning.
  }
}

export function lastTourWord(owner: string | null): string | null {
  if (!owner) return null;
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { owner?: unknown; id?: unknown } | null;
    return kept?.owner === owner && typeof kept.id === "string" ? kept.id : null;
  } catch {
    return null;
  }
}

/**
 * Where a tour of `ids` starts: after `last`. When the filter has left that
 * word out, at the first one after it in `all`, the order they lie in along
 * her. Past the end, or with nothing heard yet, at the beginning.
 */
export function tourStart(ids: readonly string[], all: readonly string[], last: string | null): number {
  if (last === null) return 0;
  const here = ids.indexOf(last);
  if (here >= 0) return here + 1 < ids.length ? here + 1 : 0;
  const heard = all.indexOf(last);
  if (heard < 0) return 0;
  const place = new Map(all.map((id, index) => [id, index]));
  return Math.max(0, ids.findIndex((id) => (place.get(id) ?? -1) > heard));
}
