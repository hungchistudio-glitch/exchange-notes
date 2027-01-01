import type { LanguageCode } from "@/lib/languages";

import { cardArrived, carePreview, getCare, today, type KeptCard } from "./petCare";
import { nextCard, whoWent } from "./postcards";

/* The post (Chi, 2026-12-31: 出門帶明信片): on the first home visit of a day,
   whoever went out yesterday is back with a card (postcards.ts). The account
   keeps the cards and lets in one a day (`receive_yumi_postcard`), so a
   second device the same day finds the same one. Asked once a day from here;
   without a signal, again at the next visit. */

export type Household = {
  beside: readonly string[];
  resting: readonly string[];
  /** When each came to the reader, in ms. */
  since: (id: string) => number | undefined;
  learning: LanguageCode;
};

const startOf = (day: string) => new Date(`${day}T00:00:00`).getTime();
const dayAfter = (now: number) => { const d = new Date(now); d.setDate(d.getDate() + 1); return d.getTime(); };
const hereBefore = (since: Household["since"], day: string) => (id: string) => { const at = since(id); return at !== undefined && at < startOf(day); };

let askedOn = "";

export async function collectPost({ beside, resting, since, learning }: Household, now = Date.now()): Promise<void> {
  const care = getCare(), day = today(now);
  if (!care.known || carePreview() || askedOn === day || care.cards.some(one => one.on === day) || !navigator.onLine) return;
  const who = whoWent(resting, beside, hereBefore(since, day), day);
  const card = nextCard(care.cards.map(one => one.card), learning, day);
  if (!who || !card) return;
  askedOn = day;
  try {
    const [{ createSupabaseWallet }, { createClient }] = await Promise.all([import("./wallet"), import("@/lib/supabase/client")]);
    cardArrived((await createSupabaseWallet(createClient()).postcard(who, card, day)).care);
  } catch {
    // No signal, or a database that does not know of postcards yet: at the next visit.
    askedOn = "";
  }
}

/** Who is out today and back with a card tomorrow, of those resting at home; null when the book is full or nobody rests. */
export function outToday({ resting, since, learning }: Omit<Household, "beside">, now = Date.now()): string | null {
  const care = getCare(), tomorrow = today(dayAfter(now));
  if (!care.known || !nextCard(care.cards.map(one => one.card), learning, tomorrow)) return null;
  return whoWent(resting, [], hereBefore(since, tomorrow), tomorrow);
}

/** The newest card not read yet: what a home has to tell. */
export const unreadCard = (cards: readonly KeptCard[]): KeptCard | null =>
  cards.filter(one => !one.read).reduce<KeptCard | null>((newest, one) => (!newest || one.on > newest.on ? one : newest), null);
