/* =========================================================
   A sign-in is an arrival (Chi, 2026-12-02: 登入後登出再返回登入後卻沒有
   開場動畫到主頁)

   The opening (SplashGate) plays when the reader has been away half an hour,
   measured by a stamp written each time a signed-in page is left. Signing
   out and straight back in left that stamp minutes old, so the opening was
   skipped — the one moment it was most expected.

   So the sign-in page, which only a signed-out reader sees, does two things:
   it clears the opening's stamp, so the next signed-in page plays it; and it
   leaves a note that a sign-in is on its way, which Home reads once, after
   the opening, to play the relay from the sign-in card (SignInRelay). The
   onboarding marks the note "first", so a new reader is welcomed rather
   than welcomed back.
   ========================================================= */

const NOTE = "exchange-notes:sign-in-arrival";
const LAUNCH_PREFIX = "exchange-notes:launch:";
/** Long enough to cover the onboarding; a stale note is not an arrival. */
const NOTE_LIFE_MS = 2 * 60 * 60 * 1000;

export type SignInArrival = "back" | "first";

export function markSignInArrival(kind: SignInArrival = "back") {
  try {
    const store = window.sessionStorage;
    for (let i = store.length - 1; i >= 0; i -= 1) {
      const key = store.key(i);
      if (key?.startsWith(LAUNCH_PREFIX)) store.removeItem(key);
    }
    store.setItem(NOTE, JSON.stringify({ kind, at: Date.now() }));
  } catch {
    /* Without storage the opening already plays every time. */
  }
}

/** The note, if a sign-in is still arriving; it is not spent by reading. */
export function readSignInArrival(): SignInArrival | null {
  try {
    const raw = window.sessionStorage.getItem(NOTE);
    if (!raw) return null;
    const note = JSON.parse(raw) as { kind?: string; at?: number };
    const age = Date.now() - Number(note.at);
    if (!(age >= 0 && age < NOTE_LIFE_MS)) {
      window.sessionStorage.removeItem(NOTE);
      return null;
    }
    return note.kind === "first" ? "first" : "back";
  } catch {
    return null;
  }
}

export function spendSignInArrival() {
  try {
    window.sessionStorage.removeItem(NOTE);
  } catch {
    /* nothing to spend */
  }
}
