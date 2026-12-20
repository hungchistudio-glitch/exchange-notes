/* =========================================================
   The app's own type, served from this site (Chi, 2026-12-04:
   字型改由 App 自己提供，一次到齊)

   Until now every visit asked Google for five stylesheets and then for the
   slices of Noto Sans and Noto Sans TC / JP / KR the page's text needed,
   one by one as each character first appeared. A slice is a few dozen KB
   from a third-party host, and each that came in laid every line of text
   out again, so a page change that brought new words (the library, a
   story) went on relaying itself while its arrival played (sixteen slices
   and four bursts of relayout in the library's opening on a 4x-slowed
   phone), and with no signal the app's type fell back to the phone's.

   Now the same files, byte for byte, are this site's
   (scripts/self-host-fonts.mjs writes public/fonts/<version>/), so they come
   over the connection the page already has; the service worker keeps them
   (public/sw.js, FONT_CACHE); and on a good signal the slices of the
   reader's own languages are fetched ahead, once (FontWarmup), so a page's
   words find every face on the phone and the slices they need come in
   together, in the same moment, before the page's arrival starts.

   tests/selfHostedFonts.test.ts holds the version here, the folder on disk
   and the service worker's cache name in step.
   ========================================================= */

/** Bumped (and the script run again) to take Google's newer files. */
export const FONT_VERSION = "v1";

/** The service worker's cache for them; public/sw.js names the same. */
export const FONT_CACHE = `exchange-notes-fonts-${FONT_VERSION}`;

const ROOT = `/fonts/${FONT_VERSION}`;

/**
 * The stylesheets, in the order app/layout.tsx applies them: later
 * @font-face rules win for the characters they share, so the Zhuyin subset
 * goes last, as it always did.
 *
 * The .faces.css copies name each file once, its weights merged into a
 * range (scripts/font-css.mjs; 2026-12-09): Google's own named each
 * Chinese, Japanese and Korean file three or four times, over a megabyte of
 * rules between them. Google's are kept beside them for pages the service
 * worker kept before the change.
 *
 * The Zhuyin subset's is its second (r2, 2026-12-20): it takes Noto Sans
 * TC's weights, or Chrome draws Traditional Chinese from the subset's
 * group of faces alone and every character falls through to the phone's
 * own type (scripts/font-css.mjs, `sameFamilyWeights`).
 */
export const FONT_STYLESHEETS = {
  latin: `${ROOT}/noto-sans.faces.css`,
  zh: `${ROOT}/noto-sans-tc.faces.css`,
  ja: `${ROOT}/noto-sans-jp.faces.css`,
  ko: `${ROOT}/noto-sans-kr.faces.css`,
  zhuyin: `${ROOT}/noto-sans-tc-zhuyin.r2.faces.css`,
} as const;

/** Every stylesheet, in order. */
export const FONT_STYLESHEET_ORDER = [
  FONT_STYLESHEETS.latin,
  FONT_STYLESHEETS.zh,
  FONT_STYLESHEETS.ja,
  FONT_STYLESHEETS.ko,
  FONT_STYLESHEETS.zhuyin,
] as const;

/**
 * Which stylesheets' files a reader of these languages will see: the Latin
 * family always, and a CJK family for each CJK language among them (the
 * interface's, the one being learned, the one it is glossed in). Other
 * families still load when a page needs them, as before; they are only not
 * fetched ahead.
 */
export function stylesheetsToWarm(languages: readonly string[]): string[] {
  const wanted: string[] = [FONT_STYLESHEETS.latin];
  const has = (prefix: string) => languages.some((language) => language === prefix || language.startsWith(`${prefix}-`));
  if (has("zh")) wanted.push(FONT_STYLESHEETS.zhuyin, FONT_STYLESHEETS.zh);
  if (has("ja")) wanted.push(FONT_STYLESHEETS.ja);
  if (has("ko")) wanted.push(FONT_STYLESHEETS.ko);
  return wanted;
}

/** The font files a stylesheet names, in its order. */
export function fontFilesIn(css: string): string[] {
  return [...new Set([...css.matchAll(/url\(\s*['"]?([^'")\s]+\.woff2)['"]?\s*\)/g)].map((match) => match[1]))];
}

/**
 * Fetches into the font cache every file of these stylesheets the phone
 * does not have yet, a few at a time. Stops, to try again on a later visit,
 * as soon as `keepGoing` says no (the signal weakened, the app went to the
 * background). Resolves to the number of files fetched.
 */
export async function warmFonts(stylesheets: readonly string[], keepGoing: () => boolean): Promise<number> {
  if (typeof caches === "undefined") return 0;
  const cache = await caches.open(FONT_CACHE);
  const files: string[] = [];
  for (const href of stylesheets) {
    const response = await fetch(href);
    if (!response.ok) return 0;
    files.push(...fontFilesIn(await response.text()));
  }

  const missing: string[] = [];
  for (const file of new Set(files)) {
    if (!(await cache.match(file))) missing.push(file);
  }

  /* A page the worker controls has its fetch kept by the worker (it puts
     every font file it answers from the network into the same cache), so
     only a page without one puts the file in itself. */
  const kept = typeof navigator !== "undefined" && Boolean(navigator.serviceWorker?.controller);
  let fetched = 0;
  const AT_ONCE = 3;
  for (let i = 0; i < missing.length; i += AT_ONCE) {
    if (!keepGoing()) break;
    await Promise.all(
      missing.slice(i, i + AT_ONCE).map(async (file) => {
        // Low priority: whatever the reader is doing goes first.
        const response = await fetch(file, { priority: "low" } as RequestInit).catch(() => null);
        if (response?.status !== 200) return;
        const stored = kept ? response.arrayBuffer() : cache.put(file, response);
        await stored.then(() => { fetched += 1; }, () => {});
      }),
    );
  }
  return fetched;
}
