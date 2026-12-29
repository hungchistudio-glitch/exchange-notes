/* =========================================================
   Every page in a phone's proportions (Chi, 2026-12-03: 把網站的所有頁面
   都鎖定為手機比例介面)

   The app is made for a phone, and much of it measures the window it is
   in — the capsules' physics, the openings' choreography, the 3D stands,
   some forty files read innerWidth — while some eighty things are fixed to
   it and twenty-odd overlays are portalled to the body. Narrowing the page
   with CSS would leave all of those believing the window is a desktop's.

   So on a computer or a tablet the page is not narrowed: it is framed. The
   request for a page is answered with a light shell (app/phone-frame): a
   column a phone wide down the middle of the screen, full height, with the
   page's own ground carried out to both sides and no device drawn round it.
   In that column the real page loads as a phone would show it, because to
   it the window *is* a phone's. A phone is
   never framed. The frame's own request comes back as an iframe's
   (Sec-Fetch-Dest), so it is served as usual and never framed twice.

   Not framed: anything that is not a top-level page load, the app's own
   frame route, the review screens (development tools), a phone, and a search
   engine, which the shell tells not to index what it finds.
   ========================================================= */

import { isCrawler } from "@/lib/http/crawler";

export const FRAME_PATH = "/phone-frame";

/*
 * A phone: shown as it is, never framed. A tablet is framed like a
 * computer, however it names itself: an iPad says "Mobile" in some browsers
 * (Chrome on iPad), and an Android tablet says Android without "Mobile" —
 * both were taken for phones at first and shown full width.
 */
const TABLET = /iPad|Tablet|PlayBook|Silk|Kindle/i;
const PHONE = /iPhone|iPod|Windows Phone|webOS|BlackBerry|Mobi/i;

function isPhone(userAgent: string) {
  if (TABLET.test(userAgent)) return false;
  if (/Android/i.test(userAgent)) return /Mobile/i.test(userAgent);
  return PHONE.test(userAgent);
}

export function shouldFrame({ method, path, dest, userAgent, accept }: {
  method: string;
  path: string;
  dest: string | null;
  userAgent: string | null;
  accept: string | null;
}): boolean {
  if (method !== "GET") return false;
  // Only a top-level navigation to a page; an iframe, a fetch, a prefetch,
  // a script or an image is served as it is.
  if (dest !== "document") return false;
  if (accept && !accept.includes("text/html")) return false;
  if (!userAgent || isPhone(userAgent) || isCrawler(userAgent)) return false;
  if (path === FRAME_PATH || path.startsWith(`${FRAME_PATH}/`)) return false;
  // Development's review screens (they 404 in production anyway).
  if (/-review(?:\/|$)/.test(path)) return false;
  return true;
}

/**
 * What the proxy asks of the frame ("?src=…&look=…"), said in a header too.
 * A route is told of a rewritten address on Vercel; `next start` gives it the
 * one first asked for, and every page in the column was Home (2026-12-29).
 */
export const FRAME_ASKED_HEADER = "x-exchange-notes-frame-asked";

/** Where the frame may point: a page of this site, nothing else. */
export function frameSource(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  if (raw === FRAME_PATH || raw.startsWith(`${FRAME_PATH}?`) || raw.startsWith(`${FRAME_PATH}/`)) return "/";
  return raw;
}

/** The message the page in the frame sends its shell. */
export const FRAME_MESSAGE = "exchange-notes:frame";

export type FrameMessage = {
  type: typeof FRAME_MESSAGE;
  href: string;
  title: string;
  look: "standard" | "cosmic";
  /** The page's ground, for the sides of the screen. */
  background: string;
};
