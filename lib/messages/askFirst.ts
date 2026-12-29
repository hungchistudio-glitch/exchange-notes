/* =========================================================
   Said once, before the first message is read

   Asking Yumi what a friend's message means, or how to answer it, sends the
   message and the few before it to Google's Gemini: another person's words,
   to a service whose free plan may keep them. Whoever presses hears that
   first and says yes (Chi, 2026-12-29: 第一次按會說明內容送去哪). A yes is
   remembered on the device for that account; a "not now" is not, and the next
   press says it again.
   ========================================================= */

const KEY = "exchange-notes:message-ai-explained:";

/** For a browser that keeps nothing: a yes still lasts until the app is closed. */
const said = new Set<string>();

export function agreedToAsk(userId: string): boolean {
  if (said.has(userId)) return true;
  try {
    return window.localStorage.getItem(KEY + userId) !== null;
  } catch {
    return false;
  }
}

export function agreeToAsk(userId: string) {
  said.add(userId);
  try {
    window.localStorage.setItem(KEY + userId, new Date().toISOString());
  } catch {
    /* Remembered above, for as long as the app is open. */
  }
}

export function forgetAskFirstForTests() {
  said.clear();
}
