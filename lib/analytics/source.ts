/* =========================================================
   Where visits come from (Chi, 2026-12-29: 統計訪客從哪裡來，只記總數，
   不記是誰)

   The name of a place, out of the short list below, and nothing nearer: not
   the page a visitor was on, not what they searched for. It is worked out in
   their browser, from the address that brought them and, for an app whose
   own browser hides that, from what that browser calls itself. The server
   adds one to the name's total for the day (public.funnel_sources).

   A link may say so itself: /?from=instagram, or a utm_source.
   ========================================================= */

export const SOURCES = [
  "google", "search", "instagram", "threads", "facebook", "line", "x", "youtube", "tiktok",
  /** An assistant that was asked: ChatGPT, Perplexity and the like. */
  "ai",
  /** A hello or an invitation from someone who uses the app. */
  "friend",
  /** Any other site or app. */
  "other",
  /** The address typed, a bookmark, or nothing to tell by. */
  "direct",
] as const;

export type Source = (typeof SOURCES)[number];

/** Names that are the same in every language; the rest are in the dictionaries. */
export const SOURCE_NAMES: Partial<Record<Source, string>> = {
  google: "Google", instagram: "Instagram", threads: "Threads", facebook: "Facebook",
  line: "LINE", x: "X", youtube: "YouTube", tiktok: "TikTok",
};

export function isSource(value: unknown): value is Source {
  return typeof value === "string" && (SOURCES as readonly string[]).includes(value);
}

/* A site and everything under it, or an Android app by the name it is installed as. */
const under = (...sites: string[]) => new RegExp(`(^|\\.)(${sites.map((site) => site.replaceAll(".", "\\.")).join("|")})$`);

const BY_PLACE: [RegExp, Source][] = [
  [under("chatgpt.com", "openai.com", "perplexity.ai", "claude.ai", "gemini.google.com", "copilot.microsoft.com", "deepseek.com", "grok.com"), "ai"],
  [/^(www\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$|googlequicksearchbox$/, "google"],
  [under("bing.com", "duckduckgo.com", "search.yahoo.com", "yahoo.co.jp", "naver.com", "daum.net", "ecosia.org", "search.brave.com", "qwant.com", "startpage.com", "baidu.com", "yandex.com", "yandex.ru"), "search"],
  [under("instagram.com", "instagram.android"), "instagram"],
  [under("threads.net", "threads.com", "instagram.barcelona"), "threads"],
  [under("facebook.com", "fb.me", "fb.com", "messenger.com", "facebook.katana", "facebook.orca"), "facebook"],
  [under("line.me", "lin.ee", "line.android"), "line"],
  [under("t.co", "x.com", "twitter.com", "twitter.android"), "x"],
  [under("youtube.com", "youtu.be", "android.youtube"), "youtube"],
  [under("tiktok.com", "zhiliaoapp.musically"), "tiktok"],
];

/* An app's own browser often says nothing of where it was, but says whose it is. */
const BY_BROWSER: [RegExp, Source][] = [
  [/Barcelona/, "threads"],
  [/Instagram/, "instagram"],
  [/FBAN|FBAV|FB_IAB/, "facebook"],
  [/\bLine\//, "line"],
  [/BytedanceWebview|musical_ly|TikTok/i, "tiktok"],
  [/Twitter/, "x"],
];

const SHORT: Record<string, Source> = { ig: "instagram", fb: "facebook", twitter: "x", yt: "youtube", invite: "friend", hello: "friend" };

/** Null for a page come to from another of ours, or back from signing in with Google: that visit was counted as it began. */
export function sourceOf({ search, referrer, userAgent, ownHost }: {
  search: string;
  referrer: string;
  userAgent: string;
  ownHost: string;
}): Source | null {
  const asked = new URLSearchParams(search);
  const said = (asked.get("from") ?? asked.get("utm_source") ?? "").trim().toLowerCase();
  if (said) return SHORT[said] ?? (isSource(said) ? said : "other");

  let place = "";
  try {
    place = referrer ? new URL(referrer).hostname.toLowerCase() : "";
  } catch {
    // Not an address: nothing to tell by.
  }
  if (place === ownHost || place === "accounts.google.com") return null;
  if (place) return BY_PLACE.find(([pattern]) => pattern.test(place))?.[1] ?? "other";
  return BY_BROWSER.find(([pattern]) => pattern.test(userAgent))?.[1] ?? "direct";
}

let known: Source | null | undefined;

/** A page that knows better than the address says so: a friend's hello. */
export function cameFrom(source: Source) {
  known = source;
}

/** This visit's, worked out once: its first page's address and referrer say it, a later one's do not. */
export function visitSource(): Source | null {
  if (known !== undefined) return known;
  // On a computer the page is in the app's own frame, and the frame is what was come to.
  let first: Document = document;
  try {
    first = window.top?.document ?? document;
  } catch {
    // Framed by somebody else: only our own address is to be had.
  }
  known = sourceOf({
    search: window.location.search,
    referrer: first.referrer,
    userAgent: navigator.userAgent,
    ownHost: window.location.hostname,
  });
  return known;
}

export function forgetSourceForTests() {
  known = undefined;
}
