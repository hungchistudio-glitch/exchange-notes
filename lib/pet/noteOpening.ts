import { noteLastOpened } from "@/lib/review/away";
import { createClient } from "@/lib/supabase/client";
import { getSessionUser } from "@/lib/supabase/sessionUser";

import { getOrCreatePetState, shouldTouchOpened, touchOpened, TOUCH_OPENED_EVERY_MS } from "./repository";

/* =========================================================
   "Last opened", for the pages that do not read her row themselves

   Only the Standard home and the library stamped it. A reader of Yumi
   Cosmic, or one who came by a reminder's own link (/review), was never seen
   to be here: on 2026-12-28 one of them had kept playing for a month after
   "last opened". The reminders that stop for whoever stays away
   (lib/push/reminderRhythm.ts) and the welcome back both read it.

   Asked for by components/stay/StayMount.tsx a little after the app opens or
   is looked at again. The row's last value goes to the welcome back first,
   as Home hands it over.
   ========================================================= */

let notedAt = 0;

export async function noteOpening(now = Date.now()): Promise<void> {
  if (now - notedAt < TOUCH_OPENED_EVERY_MS) return;
  notedAt = now;
  try {
    const supabase = createClient();
    const user = await getSessionUser(supabase);
    if (!user) return;
    const row = await getOrCreatePetState(supabase, user.id);
    noteLastOpened(row.last_opened_at);
    if (shouldTouchOpened(row, now)) await touchOpened(supabase, row);
  } catch {
    /* No signal: said again the next time the app is looked at. */
    notedAt = 0;
  }
}
