import { isUnsorted, putAside, sortedAs, toSort, type Sorts } from "@/lib/review/quickSort";
import type { SortedAs, VocabularyItem } from "@/lib/types/app";

/* =========================================================
   One sitting of quick sort (Chi, 2026-12-31: 快速分類)

   The cards are dealt once and keep their order. The library is read again
   while the reader sorts, and a word saved elsewhere must not come in on top
   of the card in their hand: it joins at the end. A sorted card is out of
   this pass whatever the library says of it, so none comes twice.

   Two passes. "fresh" is every word never asked and never sorted; "aside",
   once more through those put aside for later.
   ========================================================= */

/** One card sorted, and what had been said of it before. */
export type Sorted = { id: string; as: SortedAs; was: SortedAs | null };

export type SortSession = {
  pass: "fresh" | "aside";
  order: readonly string[];
  done: readonly Sorted[];
  /** Everything said in this sitting, both passes, laid over the library until it knows. */
  sorts: Sorts;
  /** The card just taken back, and where it had gone. */
  back: { id: string; as: SortedAs } | null;
  /** When the last thing was said; the next is always later. */
  at: number;
};

export const openSession = (): SortSession => ({ pass: "fresh", order: [], done: [], sorts: new Map(), back: null, at: 0 });

const belongs = ({ pass }: SortSession, row: VocabularyItem) => (pass === "fresh" ? isUnsorted(row) : sortedAs(row) === "later");

/** With the words that are to be sorted and not dealt yet put at the end; the same sitting when there are none. */
export function deal(session: SortSession, rows: readonly VocabularyItem[]): SortSession {
  const dealt = new Set(session.order);
  const more = rows.filter((row) => !dealt.has(row.id) && belongs(session, row));
  if (more.length === 0) return session;
  // Put aside in this very pass is not to be looked at again in it.
  const next = session.pass === "fresh" ? toSort(more) : session.order.length === 0 ? putAside(more) : [];
  return next.length === 0 ? session : { ...session, order: [...session.order, ...next.map(({ id }) => id)] };
}

/** What is left of this pass, the next card first. */
export function cardsLeft(session: SortSession, rows: readonly VocabularyItem[]): VocabularyItem[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const done = new Set(session.done.map(({ id }) => id));
  return session.order.flatMap((id) => {
    const row = done.has(id) ? undefined : byId.get(id);
    return row && belongs(session, row) ? [row] : [];
  });
}

const said = (session: SortSession, id: string, as: SortedAs | null, now: number) => {
  const at = Math.max(now, session.at + 1);
  return { at, sorts: new Map(session.sorts).set(id, { as, at }) };
};

/** The card sorted; the same sitting if it has been already. */
export function sortCard(session: SortSession, card: VocabularyItem, as: SortedAs, now: number): SortSession {
  if (session.done.some(({ id }) => id === card.id)) return session;
  return { ...session, ...said(session, card.id, as, now), done: [...session.done, { id: card.id, as, was: sortedAs(card) }], back: null };
}

/** One taken back: the last, or the one that could not be saved. It is on top again. */
export function takeBack(session: SortSession, now: number, id = session.done.at(-1)?.id): SortSession {
  const last = session.done.find((each) => each.id === id);
  if (!last) return session;
  return { ...session, ...said(session, last.id, last.was, now), done: session.done.filter((each) => each !== last), back: { id: last.id, as: last.as } };
}

/** Once more through what was put aside. */
export const lookAgain = (session: SortSession): SortSession => ({ ...session, pass: "aside", order: [], done: [], back: null });

/** How many of each were said in this sitting, as they stand now. */
export function tally(session: SortSession): Record<SortedAs, number> {
  const count = { known: 0, learn: 0, later: 0 };
  for (const { as } of session.sorts.values()) if (as) count[as] += 1;
  return count;
}
