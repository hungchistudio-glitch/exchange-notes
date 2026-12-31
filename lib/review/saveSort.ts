import { flushOutbox, hasSession } from "@/lib/offline/sync";
import { mirrorRows, queueMutation } from "@/lib/offline/vocabulary";
import { nextDay, sortedReplies } from "@/lib/review/quickSort";
import { createClient } from "@/lib/supabase/client";
import type { SortedAs } from "@/lib/types/app";

/* =========================================================
   Saving a sorted word (Chi, 2026-12-31: 快速分類)

   Nobody waits for it: the next card is under the finger already. So a sort
   is written down on the phone first and sent a moment later, with those
   made meanwhile in the same request. A graded card asks the database first,
   since the reader is told what the answer paid; a sort has nothing to be
   told. Closed in the middle, or in a tunnel, nothing is lost: it is sent
   the next time there is a signal (lib/offline/sync.ts).
   ========================================================= */

/** How long the swipes that follow are waited for, to go together. */
export const SORTS_WAIT_MS = 1_200;

let soon: ReturnType<typeof setTimeout> | null = null;

/** Sends what is waiting now: as the page is left. */
export function sendSorts() {
  if (soon) clearTimeout(soon);
  soon = null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  void flushOutbox().catch(() => undefined);
}

/** Sorts a word, or takes it back (null). False if it could be neither kept nor sent. */
export async function saveSort(itemId: string, as: SortedAs | null, now = Date.now()): Promise<boolean> {
  const at = new Date(now).toISOString();
  const tomorrow = new Date(nextDay(now)).toISOString();

  if (await queueMutation({ kind: "sort", itemId, as, tomorrow }, at)) {
    soon ??= setTimeout(sendSorts, SORTS_WAIT_MS);
    return true;
  }

  // A browser that gives the app nowhere to keep it (a private window): sent now, or not at all.
  try {
    const supabase = createClient();
    if (!(await hasSession(supabase))) return false;
    const { data, error } = await supabase.rpc("sort_words", { p_sorts: [{ id: itemId, as, at, tomorrow }] });
    if (error) return false;
    await mirrorRows(sortedReplies(data));
    return true;
  } catch {
    return false;
  }
}
