import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/client";

/* =========================================================
   Whose copy this device holds, without asking the network

   `getSession()` refreshes an expired access token before it answers, and
   with no signal that refresh fails and the session reads as null (an
   `AuthRetryableFetchError`; the session is still in storage). An access
   token lasts an hour, so a reader who opened the app in the morning and
   again on an evening train was told their library was empty, their review
   had no words and their saves needed a sign-in (the 2026-12-17 audit, words
   #1). On a weak signal the same call waited on the refresh before the
   device's own copy could be drawn.

   So the account this device last knew is written down whenever a session
   is read, and cleared on sign-out (lib/offline/forgetDevice.ts). It is for
   local work only: reading the device's mirror and queueing a save in the
   outbox. Every read and write that reaches the database is still checked
   there, by Row Level Security, with a real token.
   ========================================================= */

export const DEVICE_USER_KEY = "exchange-notes:device-user";

/** How long the session may take before the device's account is used. */
export const LOCAL_SESSION_WAIT_MS = 5000;

export function rememberDeviceUser(userId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) window.localStorage.setItem(DEVICE_USER_KEY, userId);
    else window.localStorage.removeItem(DEVICE_USER_KEY);
  } catch {
    // Private browsing: nothing to remember, and nothing breaks.
  }
}

export function lastDeviceUser(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(DEVICE_USER_KEY);
  } catch {
    return null;
  }
}

/**
 * The account for local work: the session's, when it can be read within
 * `LOCAL_SESSION_WAIT_MS`, or else the one this device last knew.
 */
export async function getDeviceUserId(supabase: SupabaseClient = createClient()): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), LOCAL_SESSION_WAIT_MS);
  });
  const read = supabase.auth
    .getSession()
    .then(({ data }) => data.session?.user?.id ?? null)
    .catch(() => null);
  const fromSession = await Promise.race([read, late]);
  if (timer) clearTimeout(timer);
  if (fromSession) {
    rememberDeviceUser(fromSession);
    return fromSession;
  }
  return lastDeviceUser();
}

/**
 * Thrown where a read found no session but this device has an account: the
 * token could not be refreshed, which with a remembered account means no
 * network, not no reader. A TypeError, as a failed fetch is, so the screens
 * that fall back to the device's copy on a network failure do so here too.
 */
export function noSessionOffline(): TypeError {
  return new TypeError("No session could be read; the device is probably offline.");
}
