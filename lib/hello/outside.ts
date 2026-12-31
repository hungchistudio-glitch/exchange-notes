/* =========================================================
   Out of another app's own browser

   A link opened from Instagram or LINE stays in a browser that belongs to
   that app. Google says it refuses to sign anyone in from a page embedded in
   an app, so whoever wants to keep the word is better off in the phone's own
   browser, and the page says so before they try (Chi, 2026-12-31: 提醒從 IG
   打開的人換到 Safari).

   Three ways out, by where the visitor is:
     LINE      has its own: the same address with openExternalBrowser=1
     iPhone    x-safari-https:, which Apple does not document and which some
               versions ignore
     Android   an intent for the address, which goes to the default browser
   None of them reports back. So a page still on screen a moment later says
   how to do it by hand, and offers the link to copy (HelloOutside.tsx).
   ========================================================= */

export type OutsideWay = "line" | "ios" | "android";

/* What each app's own browser calls itself. A plain Safari or Chrome never says any of these. */
const APPS = /Instagram|Barcelona|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|Twitter|Snapchat|Pinterest|LinkedInApp|KAKAOTALK|NAVER\(inapp|MicroMessenger/i;
const LINE = /\bLine\//;
/* Android marks any embedded page, whoever's it is. */
const EMBEDDED = /; wv\)/;

/** Which way out this browser has, or null for one that is nobody's: read from the request, so the page arrives with it. */
export function outsideWay(userAgent: string | null | undefined): OutsideWay | null {
  const agent = userAgent ?? "";
  const android = /Android/i.test(agent);
  /* An iPad in an app may call itself a Mac; a computer is in none of these. */
  if (!android && !/iPhone|iPad|iPod|Macintosh/.test(agent)) return null;
  if (LINE.test(agent)) return "line";
  if (!APPS.test(agent) && !(android && EMBEDDED.test(agent))) return null;
  return android ? "android" : "ios";
}

/** The same page, addressed to the phone's own browser. */
export function outsideHref(way: OutsideWay, address: string): string {
  const url = new URL(address);
  if (way === "line") {
    url.searchParams.set("openExternalBrowser", "1");
    return url.toString();
  }
  const rest = `${url.host}${url.pathname}${url.search}`;
  return way === "ios"
    ? `x-safari-${url.protocol}//${rest}`
    : `intent://${rest}#Intent;scheme=${url.protocol.slice(0, -1)};end`;
}
