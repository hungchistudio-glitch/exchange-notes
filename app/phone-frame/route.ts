import { FRAME_ASKED_HEADER, FRAME_MESSAGE, frameSource } from "@/lib/frame/phoneFrame";

/*
 * The shell a computer or a tablet is given for every page (lib/frame/phoneFrame.ts):
 * the page itself, a phone's width down the middle of the screen, the whole
 * height of it, and the page's own ground carried out to both sides — no
 * device drawn round it (Chi chose 置中整高直欄 over a phone frame). Plain
 * HTML, so a desktop visit costs one small document more and never loads the
 * app twice. The address bar and the tab's title follow the page inside.
 */

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function GET(request: Request) {
  const address = new URL(request.url).searchParams;
  const asked = address.has("src") ? address : new URLSearchParams(request.headers.get(FRAME_ASKED_HEADER) ?? "");
  const src = frameSource(asked.get("src"));
  const look = asked.get("look") === "cosmic" ? "cosmic" : "standard";
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Exchange Notes</title>
<link rel="icon" href="/favicon.ico">
<style>
  html, body { margin: 0; height: 100%; }
  /* The page's own ground, carried out to both sides: the page says what it
     is as it changes (FrameBridge), so the column never reads as a box. */
  body {
    display: flex;
    justify-content: center;
    overflow: hidden;
    background: #ecf2f9;
    transition: background-color 400ms ease;
  }
  body[data-look="cosmic"] { background: #08090b; }
  /* A phone's width, the whole height of the screen. */
  iframe {
    display: block;
    width: min(430px, 100vw);
    height: 100dvh;
    border: 0;
    background: transparent;
  }
</style>
</head>
<body data-look="${look}">
<iframe
    id="page"
    src="${escapeHtml(src)}"
    title="Exchange Notes"
    allow="camera; microphone; clipboard-read; clipboard-write; identity-credentials-get; fullscreen; autoplay; web-share; geolocation; accelerometer; gyroscope; screen-wake-lock"
  ></iframe>
<script>
  (function () {
    var page = document.getElementById("page");
    window.addEventListener("message", function (event) {
      if (event.origin !== location.origin || event.source !== page.contentWindow) return;
      var data = event.data || {};
      if (data.type !== ${JSON.stringify(FRAME_MESSAGE)}) return;
      try {
        var next = new URL(data.href, location.origin);
        if (next.origin === location.origin && next.href !== location.href) {
          history.replaceState(null, "", next.pathname + next.search + next.hash);
        }
      } catch (error) {}
      if (typeof data.title === "string" && data.title) document.title = data.title;
      document.body.dataset.look = data.look === "cosmic" ? "cosmic" : "standard";
      if (typeof data.background === "string" && /^(rgb|#)/.test(data.background)) document.body.style.backgroundColor = data.background;
    });
    page.addEventListener("load", function () { try { page.focus(); } catch (error) {} });
  })();
</script>
</body>
</html>`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      // The service worker never keeps this as the page it stands in for (public/sw.js, keepable).
      "x-exchange-notes-frame": "1",
      // The shell may only be itself, never framed by anyone.
      "x-frame-options": "DENY",
      "content-security-policy": "frame-ancestors 'none'",
    },
  });
}
