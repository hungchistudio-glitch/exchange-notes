import { createHash } from "node:crypto";

import type { BackupStore } from "@/lib/backup/store";

/* =========================================================
   Who deleted their account since a copy was made

   A copy holds them until it is let go, two weeks at the most, and a restore
   from it would bring them back. So a deletion leaves a note beside the
   copies, and a restore deletes them again before anything is opened
   (scripts/restore-backup.mjs). The note is a digest of the account's id:
   it says nothing to anyone without the copy it is about.
   ========================================================= */

const noteOf = (accountId: string) => `forgotten/${createHash("sha256").update(`forgotten\n${accountId}`).digest("hex")}`;

export function noteForgotten(store: BackupStore, accountId: string): Promise<void> {
  return store.put(noteOf(accountId), new Date().toISOString());
}

/** Says of an account in a copy whether it has been deleted since. */
export async function forgottenIn(store: BackupStore): Promise<(accountId: string) => boolean> {
  const notes = new Set((await store.list("forgotten/")).map((thing) => thing.path));
  return (accountId) => notes.has(noteOf(accountId));
}
