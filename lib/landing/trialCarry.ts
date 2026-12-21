import type { LanguageCode } from "@/lib/languages";
import { TRIAL_WORD } from "@/lib/landing/trialPhrases";

/* =========================================================
   The word kept before signing in, waiting for its account
   (Chi, 2026-12-21: 試用的字帶進帳號)

   A visitor who kept the landing page's word and then signed in found an
   empty library: the page's notebook lived in memory and went with the page.

   What is remembered is only *that* the word was kept, and when. The trial
   promises that nothing typed there leaves the page, and that stays true:
   the two lines a visitor can write beside the word are not stored. It also
   means there is nothing here to show the next person on a shared computer
   but a dolphin.

   Every card the trial can keep is the same word in one language or another,
   and the library shows a word in its reader's own two languages. So it is
   one entry, in the pair the reader has just told the onboarding about, not
   whichever language the page happened to show it in.
   ========================================================= */

const KEY = "exchange-notes:landing:kept-word";
/** Long enough to try it, leave, and come back in the week. */
const LIFE_MS = 7 * 24 * 60 * 60 * 1000;

export function rememberTrialWord(kept: boolean) {
  try {
    if (kept) window.localStorage.setItem(KEY, String(Date.now()));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* Storage refused: the trial still works, the word just stays behind. */
  }
}

export function trialWordWaiting(now = Date.now()): boolean {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === null) return false;
    const age = now - Number(raw);
    if (age >= 0 && age < LIFE_MS) return true;
    window.localStorage.removeItem(KEY);
  } catch {
    /* As if none was kept. */
  }
  return false;
}

export function trialWordIn(learning: LanguageCode, support: LanguageCode) {
  return { term: TRIAL_WORD[learning].text, translation: TRIAL_WORD[support].text };
}
