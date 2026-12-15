import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { canonicalPageUrl } from "@/lib/auth/canonicalOrigin";
import { FRAME_PATH, shouldFrame } from "@/lib/frame/phoneFrame";
import { INTERFACE_MODE_COOKIE } from "@/lib/appPreferences";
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

  /* A computer or a tablet sees every page in a phone's proportions: the
     page is answered with the frame, which loads it again as an iframe
     (lib/frame/phoneFrame.ts). The address stays the page's own. */
  if (shouldFrame({
    method: request.method,
    path: request.nextUrl.pathname,
    dest: request.headers.get("sec-fetch-dest"),
    userAgent: request.headers.get("user-agent"),
    accept: request.headers.get("accept"),
  })) {
    const frame = new URL(FRAME_PATH, request.url);
    frame.searchParams.set("src", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    if (request.cookies.get(INTERFACE_MODE_COOKIE)?.value === "yumi-cosmic") frame.searchParams.set("look", "cosmic");
    const response = NextResponse.rewrite(frame);
    /* The shell may never be framed, not even by the app (app/phone-frame).
       next.config.ts's headers, matched on the page's own path, would answer
       it with the pages' "framed by the app only"; said again here, the
       shell's own stricter rule is the one the browser gets. */
    response.headers.set("x-frame-options", "DENY");
    response.headers.set("content-security-policy", "frame-ancestors 'none'");
    return response;
  }

  return updateSession(request);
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
