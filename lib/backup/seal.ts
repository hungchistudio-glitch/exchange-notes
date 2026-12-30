import { Decrypter, Encrypter, identityToRecipient } from "age-encryption";

/* =========================================================
   Closed for one key (Chi, 2026-12-29: 自動加密)

   The app holds only the half that closes: whoever gets into the store, or
   into Vercel, holds copies they cannot read. The half that opens is made in
   the owner's own browser and kept by them alone (components/reports/
   BackupPanel.tsx); the server never sees it, so it cannot lose it either.

   The format is age (age-encryption.org), not one of our own: with the key,
   any computer opens a copy with `age -d`, this app or none.
   ========================================================= */

/** age's plain keys: 74 characters to keep, 62 to seal for. */
export const RESTORE_KEY = /AGE-SECRET-KEY-1[02-9AC-HJ-NP-Z]{58}/;
const SEALED_FOR = /^age1[02-9ac-hj-np-z]{58}$/;

export function isRecipient(value: unknown): value is string {
  return typeof value === "string" && SEALED_FOR.test(value);
}

/** The restore key in whatever was pasted or read from its file. */
export function findRestoreKey(text: string): string | null {
  return RESTORE_KEY.exec(text.toUpperCase())?.[0] ?? null;
}

export function recipientOf(restoreKey: string): Promise<string> {
  return identityToRecipient(restoreKey);
}

export async function sealFor(recipient: string, body: Uint8Array): Promise<Uint8Array> {
  const seal = new Encrypter();
  seal.addRecipient(recipient);
  return seal.encrypt(body);
}

export async function openWith(restoreKey: string, sealed: Uint8Array): Promise<Uint8Array> {
  const opener = new Decrypter();
  opener.addIdentity(restoreKey);
  return opener.decrypt(sealed);
}
