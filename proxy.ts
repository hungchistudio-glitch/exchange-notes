import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { canonicalPageUrl } from "@/lib/auth/canonicalOrigin";
import { FRAME_ASKED_HEADER, FRAME_PATH, shouldFrame } from "@/lib/frame/phoneFrame";
import {
  INTERFACE_LANGUAGE_COOKIE,
  INTERFACE_MODE_COOKIE,
  PREFERENCE_COOKIE_MAX_AGE,
  isInterfaceLanguage,
} from "@/lib/appPreferences";
import { GUESSED_LANGUAGE_COOKIE, answerFirstVisit, tidyAddress } from "@/lib/i18n/firstVisit";
import { updateSession } from "@/lib/supabase/proxy";

/*
 * Next 16 renamed the middleware convention to proxy; the file has to sit at
 * the project root beside app/ to be picked up.
 *
 * Known legacy page URLs first converge on the public app origin. Otherwise
 * rotate the Supabase session cookies so a server-rendered
 * navigation does not read an expired token. Authorization stays where it
 * already lives, in app/(protected)/layout.tsx.
 */
export async function proxy(request: NextRequest) {
  const canonical = canonicalPageUrl(request.nextUrl, request.method);
  if (canonical) return NextResponse.redirect(canonical, 307);

  const tidy = tidyAddress(request.nextUrl.pathname);
  if (tidy) {
    const address = request.nextUrl.clone();
    address.pathname = tidy;
    return NextResponse.redirect(address, 308);
  }

  /* A computer or a tablet sees every page in a phone's proportions: the
     page is answered with the frame, which loads it again as an iframe
     (lib/frame/phoneFrame.ts). The address stays the page's own. A page the
     service worker asks for is "empty" to the browser, and the worker says
     what it is for (askForPage in public/sw.js). */
  const dest = request.headers.get("sec-fetch-dest");
  if (shouldFrame({
    method: request.method,
    path: request.nextUrl.pathname,
    dest: dest === "empty" ? request.headers.get("x-exchange-notes-for") : dest,
    userAgent: request.headers.get("user-agent"),
    accept: request.headers.get("accept"),
  })) {
    const frame = new URL(FRAME_PATH, request.url);
    frame.searchParams.set("src", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    if (request.cookies.get(INTERFACE_MODE_COOKIE)?.value === "yumi-cosmic") frame.searchParams.set("look", "cosmic");
    const headers = new Headers(request.headers);
    headers.set(FRAME_ASKED_HEADER, frame.search);
    const response = NextResponse.rewrite(frame, { request: { headers } });
    /* The shell may never be framed, not even by the app (app/phone-frame).
       next.config.ts's headers, matched on the page's own path, would answer
       it with the pages' "framed by the app only"; said again here, the
       shell's own stricter rule is the one the browser gets. */
    response.headers.set("x-frame-options", "DENY");
    response.headers.set("content-security-policy", "frame-ancestors 'none'");
    return response;
  }

  /* Someone who has not chosen a language yet is met in their own
     (lib/i18n/firstVisit.ts). On the request, so this same render is in it;
     on the answer, so the browser hydrates with what the server drew. */
  const stored = request.cookies.get(INTERFACE_LANGUAGE_COOKIE)?.value;
  const answer = answerFirstVisit({
    path: request.nextUrl.pathname,
    stored: isInterfaceLanguage(stored) ? stored : null,
    guessed: request.cookies.has(GUESSED_LANGUAGE_COOKIE),
    acceptLanguage: request.headers.get("accept-language"),
  });

  if (answer.kind === "own-home") {
    const home = request.nextUrl.clone();
    home.pathname = "/";
    return NextResponse.redirect(home, 307);
  }

  if (answer.kind === "keep") return updateSession(request);

  request.cookies.set(INTERFACE_LANGUAGE_COOKIE, answer.language);
  request.cookies.set(GUESSED_LANGUAGE_COOKIE, "1");
  const response = await updateSession(request);
  const lasting = { path: "/", maxAge: PREFERENCE_COOKIE_MAX_AGE, sameSite: "lax" } as const;
  response.cookies.set(INTERFACE_LANGUAGE_COOKIE, answer.language, lasting);
  response.cookies.set(GUESSED_LANGUAGE_COOKIE, "1", lasting);
  return response;
}

export const config = {
  /*
   * Without a matcher this runs on every request, static assets included, so
   * the pattern is a negative one. Excluded:
   *
   * - api      Route Handlers can write cookies themselves, and the Scriptable
   *            endpoints authenticate with a bearer token rather than a
   *            session, so there is nothing here for them to refresh.
   * - auth     /auth/callback exchanges the OAuth code and writes the session
   *            cookies itself. A refresh pass wrapped around that is at best
   *            redundant and at worst racing it.
   * - _next    build output and the image optimiser.
   * - sw.js and the file extensions: public/ assets, which never carry a
   *            session and are requested constantly.
   * - mediapipe the camera's on-device runtime (public/mediapipe, copied at
   *            build): an 11MB .wasm and its loader, which a session refresh
   *            in front of would only slow down.
   * - fonts, skins  files named for their version or their contents (the app's
   *            own type, Yumi's little ones' skins), dozens of them on a first
   *            opening: each had a session refresh in front of it until
   *            2026-12-15.
   */
  matcher: [
    "/((?!api|auth|mediapipe|fonts/|skins/|_next/static|_next/image|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp3|wav)$).*)",
  ],
};
