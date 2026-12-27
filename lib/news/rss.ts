import { XMLParser } from "fast-xml-parser";
import type { NewsArticle, RssSource } from "./sources";

const MAX_FEED_BYTES = 2_000_000;
/*
 * No story older than this enters the pool, from any source (lib/dailyNews.ts
 * holds the Guardian's API to it too).
 *
 * It was fourteen days for a feed and no limit at all for the API, so a
 * section that had nothing new gave its newest unused story whatever its
 * age: the Guardian's Art and Fashion put stories of 5 and 9 days on the
 * front of the page (2026-12-27). Three days still reaches from a Monday
 * night to the Friday before, when the art papers rest.
 */
export const MAX_STORY_AGE_MS = 3 * 86_400_000;
const parser = new XMLParser({
  ignoreAttributes: false, parseTagValue: false, trimValues: true,
  processEntities: true, htmlEntities: true,
});

type Node = Record<string, unknown>;
const object = (value: unknown): Node => value && typeof value === "object" ? value as Node : {};
const list = (value: unknown): unknown[] => value == null ? [] : Array.isArray(value) ? value : [value];
const text = (value: unknown): string => typeof value === "string" ? value : typeof object(value)["#text"] === "string" ? object(value)["#text"] as string : "";

function plain(value: unknown): string {
  return text(value).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ").replace(/&(?:nbsp|amp|lt|gt|quot|apos|#39);/gi, entity => ({
      "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&#39;": "'",
    })[entity.toLowerCase()] ?? " ")
    .replace(/&#(x[\da-f]+|\d+);/gi, (_, digits: string) => {
      const code = digits[0].toLowerCase() === "x" ? Number.parseInt(digits.slice(1), 16) : Number(digits);
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : " ";
    }).replace(/\s+/g, " ").trim();
}

function trustedUrl(value: unknown, hosts: readonly string[]): string | null {
  try {
    const url = new URL(text(value));
    if (url.protocol !== "https:" || url.username || url.password || url.port || !hosts.includes(url.hostname)) return null;
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    return url.href;
  } catch { return null; }
}

/** Read only publisher-supplied RSS text; never fetch an article/paywall. */
export function parseRssArticles(xml: string, source: RssSource, category: string, now = Date.now()): NewsArticle[] {
  // No DTD/custom entity expansion from a network document.
  if (Buffer.byteLength(xml) > MAX_FEED_BYTES || /<!DOCTYPE|<!ENTITY/i.test(xml)) return [];
  let parsed: Node;
  try { parsed = object(parser.parse(xml)); } catch { return []; }
  const items = list(object(object(parsed.rss).channel).item);
  const used = new Set<string>();
  return items.flatMap(raw => {
    const item = object(raw);
    const url = trustedUrl(item.link, source.articleHosts);
    const title = plain(item.title).slice(0, 200);
    const published = Date.parse(text(item.pubDate));
    const categories = list(item.category).flatMap(value => plain(value).toLowerCase().split(/\s*\/\s*/));
    if (source.excludeCategories?.some(label => categories.includes(label.toLowerCase()))) return [];
    if (source.includeCategories && !source.includeCategories.some(label => categories.includes(label.toLowerCase()))) return [];
    if (url && source.excludePaths?.some(path => new URL(url).pathname.startsWith(path))) return [];
    if (!url || used.has(url) || !title || !Number.isFinite(published) || published > now + 3_600_000 || published < now - MAX_STORY_AGE_MS) return [];
    // Ignore recruiting, shopping roundups and paid placements in mixed feeds.
    if (/\b(sponsored|is hiring|job listings?|shop (?:now|the)|best .{0,35} to buy)\b/i.test(title)) return [];
    const content = plain(item["content:encoded"]);
    const description = plain(item.description);
    const excerpt = (content.length > description.length ? content : description)
      // The feed's own "Continue reading..." link is not part of the story.
      .replace(/\s*Continue reading(?:\.\.\.|…)\s*$/i, "")
      .slice(0, 1600);
    if (excerpt.length < (source.minimumExcerptLength ?? 100)) return [];
    /* The widest of the sizes a feed offers (the Guardian lists a 140px one
       first), so a card is not drawn from a thumbnail. Unsized ones keep
       their order. */
    const width = (node: unknown) => Number(object(node)["@_width"]) || 0;
    const media = [...list(item["media:content"]), ...list(item["media:thumbnail"]), ...list(item.enclosure)]
      .map((node, index) => ({ node, index }))
      .sort((a, b) => width(b.node) - width(a.node) || a.index - b.index)
      .map(({ node }) => node);
    const inlineImage = text(item["content:encoded"]).match(/<img\b[^>]*\bsrc=["']([^"']+)/i)?.[1];
    const imageUrl = [...media.map(node => object(node)["@_url"]), inlineImage]
      .map(value => trustedUrl(value, source.imageHosts)).find(Boolean) ?? null;
    used.add(url);
    return [{ category, sourceName: source.name, title, url, publishedAt: new Date(published).toISOString(), excerpt, imageUrl }];
  }).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Where a feed says it has moved to, if that is still the same https host. */
function movedTo(response: Response, from: string): string | null {
  const location = response.headers.get("location");
  if (response.status < 300 || response.status >= 400 || !location) return null;
  try {
    const next = new URL(location, from);
    return next.origin === new URL(from).origin && next.href !== from ? next.href : null;
  } catch { return null; }
}

/*
 * One redirect is followed, and only within the feed's own host. All of them
 * were refused until 2026-12-27, and when Hyperallergic moved its feed from
 * /rss/ to /latest/rss/ the first Art slot went quiet for weeks with nothing
 * but a warning a night in the log.
 */
export async function fetchRssArticles(source: RssSource, category: string): Promise<NewsArticle[]> {
  const signal = AbortSignal.timeout(6_000);
  const ask = (url: string) => fetch(url, {
    cache: "no-store", signal,
    headers: { Accept: "application/rss+xml, application/xml, text/xml", "User-Agent": "ExchangeNotes/1.0 (RSS reader)" },
    redirect: "manual",
  });
  let response = await ask(source.url);
  const moved = movedTo(response, source.url);
  if (moved) {
    console.warn(`${source.name} feed has moved to ${moved}; update lib/news/sources.ts`);
    response = await ask(moved);
  }
  if (!response.ok) throw new Error(`${source.name} feed returned ${response.status}`);
  if (!response.body || Number(response.headers.get("content-length")) > MAX_FEED_BYTES) return [];
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_FEED_BYTES) { await reader.cancel(); return []; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return parseRssArticles(Buffer.concat(chunks).toString("utf8"), source, category);
}
