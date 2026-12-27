import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GUARDIAN_FEEDS, NEWS_SLOTS, RSS_SOURCES, type NewsArticle } from "@/lib/news/sources";

const mocks = vi.hoisted(() => ({ rss: vi.fn() }));
vi.mock("@/lib/news/rss", async (original) => ({
  ...(await original<typeof import("@/lib/news/rss")>()),
  fetchRssArticles: mocks.rss,
}));
import { selectTodaysArticles } from "@/lib/dailyNews";
import { checkGuardianKey } from "@/lib/news/guardianKey";
import { parseRssArticles } from "@/lib/news/rss";

/* =========================================================
   When the Guardian will not take the key (Chi, 2026-11-15)

   The Guardian deleted the app's API key at ninety days. Seven of the
   twelve slots read its API, and World, Science, Environment and Taiwan read
   nothing else, so every one would have come back empty. Chi chose: keep a
   free key for the longer excerpts, read the Guardian's public feeds
   whenever the API refuses it, and tell the owner in Settings.
   ========================================================= */

const story = (url: string, title = "A story", category = "World"): NewsArticle => ({
  category, sourceName: "The Guardian", title, url,
  publishedAt: "2026-11-14T10:00:00Z", excerpt: "x".repeat(300), imageUrl: null,
});

beforeEach(() => {
  mocks.rss.mockReset();
  mocks.rss.mockImplementation(async (source: { url: string }, category: string) => [
    story(`${source.url}#feed`, "Taiwan holds a drill", category),
  ]);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const guardianSlots = NEWS_SLOTS.filter((slot) => !slot.rss);

describe("a refused key", () => {
  it("leaves no Guardian slot empty: each reads its own public feed", async () => {
    vi.stubEnv("GUARDIAN_API_KEY", "deleted-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"message":"Unauthorized"}', { status: 401 })));

    const chosen = await selectTodaysArticles(() => false);
    const fromFeeds = chosen.filter((article) => article.url.includes("theguardian.com"));

    expect(guardianSlots).toHaveLength(7);
    expect(guardianSlots.every((slot) => slot.rssFallback)).toBe(true);
    expect(fromFeeds.map((article) => article.category).sort()).toEqual(
      ["Art", "Environment", "Fashion", "Science", "Taiwan", "Technology", "World"],
    );
  });

  it("reads the feeds with no key at all", async () => {
    vi.stubEnv("GUARDIAN_API_KEY", "");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const chosen = await selectTodaysArticles(() => false);
    expect(fetch).not.toHaveBeenCalled();
    expect(chosen.some((article) => article.category === "World")).toBe(true);
  });

  it("keeps the Taiwan rule on the feed: a headline that does not name it is left out", async () => {
    vi.stubEnv("GUARDIAN_API_KEY", "");
    mocks.rss.mockImplementation(async (source: { url: string }) =>
      source.url === GUARDIAN_FEEDS.taiwan.url ? [story(`${source.url}#a`, "Markets fall in Asia")] : [],
    );
    const chosen = await selectTodaysArticles(() => false);
    expect(chosen.some((article) => article.category === "Taiwan")).toBe(false);
  });
});

describe("Taiwan, every day (2026-11-16)", () => {
  /* The Guardian covers Taiwan about once a week or two, and the slot had
     never filled; Focus Taiwan stands behind it. */
  const taiwanSlot = NEWS_SLOTS.find((slot) => slot.category === "Taiwan")!;

  it("is read after the Guardian", () => {
    expect(taiwanSlot.thenRss).toBe(RSS_SOURCES.focusTaiwan);
  });

  it("takes Focus Taiwan's story when the Guardian has nothing new", async () => {
    vi.stubEnv("GUARDIAN_API_KEY", "");
    const used = `${GUARDIAN_FEEDS.taiwan.url}#used`;
    mocks.rss.mockImplementation(async (source: { url: string }, category: string) =>
      source.url === GUARDIAN_FEEDS.taiwan.url ? [story(used, "Taiwan holds a drill", category)]
        : source.url === RSS_SOURCES.focusTaiwan.url ? [story("https://focustaiwan.tw/society/1", "Cold front reaches Taipei", category)]
          : [],
    );
    const chosen = await selectTodaysArticles((url) => url === used);
    expect(chosen.filter((article) => article.category === "Taiwan").map((article) => article.url)).toEqual(["https://focustaiwan.tw/society/1"]);
  });

  it("still takes the Guardian's first when it has a new one", async () => {
    vi.stubEnv("GUARDIAN_API_KEY", "");
    mocks.rss.mockImplementation(async (source: { url: string }, category: string) =>
      source.url === GUARDIAN_FEEDS.taiwan.url ? [story(`${source.url}#new`, "Taiwan holds a drill", category)]
        : source.url === RSS_SOURCES.focusTaiwan.url ? [story("https://focustaiwan.tw/society/1", "Cold front reaches Taipei", category)]
          : [],
    );
    const chosen = await selectTodaysArticles(() => false);
    expect(chosen.find((article) => article.category === "Taiwan")?.url).toBe(`${GUARDIAN_FEEDS.taiwan.url}#new`);
  });

  it("keeps Focus Taiwan when the Guardian's feed fails", async () => {
    vi.stubEnv("GUARDIAN_API_KEY", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.rss.mockImplementation(async (source: { url: string }, category: string) => {
      if (source.url === GUARDIAN_FEEDS.taiwan.url) throw new Error("timeout");
      return source.url === RSS_SOURCES.focusTaiwan.url ? [story("https://focustaiwan.tw/politics/2", "Taiwan's cabinet meets", category)] : [];
    });
    const chosen = await selectTodaysArticles(() => false);
    expect(chosen.find((article) => article.category === "Taiwan")?.url).toBe("https://focustaiwan.tw/politics/2");
  });
});

describe("a key the Guardian takes", () => {
  it("still reads the API first, for its longer excerpts, and no feed", async () => {
    vi.stubEnv("GUARDIAN_API_KEY", "good-key");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      response: {
        results: [{
          type: "article",
          webTitle: "Taiwan votes",
          webUrl: "https://www.theguardian.com/world/2026/nov/14/api",
          webPublicationDate: new Date(Date.now() - 3_600_000).toISOString(),
          fields: { trailText: "Trail", bodyText: "Body ".repeat(120) },
        }],
      },
    })));
    mocks.rss.mockResolvedValue([]);

    const chosen = await selectTodaysArticles(() => false);
    expect(chosen.map((article) => article.title)).toContain("Taiwan votes");
    const feedsRead = mocks.rss.mock.calls.map(([source]) => (source as { url: string }).url);
    expect(feedsRead.some((url) => url.includes("theguardian.com"))).toBe(false);
  });

  /* A quiet section's newest was taken whatever its age: Art and Fashion
     stories of 5 and 9 days came out as the day's (2026-12-27). */
  it("takes nothing older than three days from the API either, nor an undated story", async () => {
    vi.stubEnv("GUARDIAN_API_KEY", "good-key");
    const day = 86_400_000;
    const result = (name: string, webPublicationDate: string) => ({
      type: "article", webTitle: `Taiwan ${name}`, webUrl: `https://www.theguardian.com/${name}`, webPublicationDate,
      fields: { trailText: "Trail", bodyText: "Body ".repeat(120) },
    });
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ response: { results: [
      result("undated", ""), result("nine-days", new Date(Date.now() - 9 * day).toISOString()), result("two-days", new Date(Date.now() - 2 * day).toISOString()),
    ] } })));
    mocks.rss.mockResolvedValue([]);
    expect((await selectTodaysArticles(() => false, 12)).map((article) => article.title)).toEqual(["Taiwan two-days"]);
  });
});

describe("Settings' line for the owner", () => {
  it("tells a refused key from a missing one and from a working one", async () => {
    vi.stubEnv("GUARDIAN_API_KEY", "");
    expect(await checkGuardianKey()).toBe("missing");

    vi.stubEnv("GUARDIAN_API_KEY", "key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 401 })));
    expect(await checkGuardianKey()).toBe("refused");

    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ response: { results: [] } })));
    expect(await checkGuardianKey()).toBe("ok");
  });
});

describe("a Guardian feed item", () => {
  it("is drawn from its widest image, without the feed's own 'Continue reading' link", () => {
    const xml = `<?xml version="1.0"?><rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item>
      <title>Rain returns to the valley</title>
      <link>https://www.theguardian.com/world/2026/nov/14/rain</link>
      <pubDate>Sat, 14 Nov 2026 10:00:00 GMT</pubDate>
      <description>&lt;p&gt;${"Farmers are glad. ".repeat(20)}&lt;/p&gt; &lt;a href="https://www.theguardian.com/world/2026/nov/14/rain"&gt;Continue reading...&lt;/a&gt;</description>
      <media:content width="140" url="https://i.guim.co.uk/img/small.jpg"/>
      <media:content width="460" url="https://i.guim.co.uk/img/large.jpg"/>
    </item></channel></rss>`;
    const [item] = parseRssArticles(xml, GUARDIAN_FEEDS.world, "World", Date.parse("2026-11-15T00:00:00Z"));
    expect(item.imageUrl).toBe("https://i.guim.co.uk/img/large.jpg");
    expect(item.excerpt.endsWith("Farmers are glad.")).toBe(true);
    expect(item.sourceName).toBe("The Guardian");
  });

  it("leaves out the Guardian's shopping roundups", () => {
    const xml = `<?xml version="1.0"?><rss><channel><item>
      <title>The 14 best men's boots for winter</title>
      <link>https://www.theguardian.com/thefilter/2026/nov/15/best-mens-boots-winter-uk</link>
      <pubDate>Sat, 14 Nov 2026 10:00:00 GMT</pubDate>
      <description>${"Boots. ".repeat(60)}</description>
    </item></channel></rss>`;
    expect(parseRssArticles(xml, GUARDIAN_FEEDS.fashion, "Fashion", Date.parse("2026-11-15T00:00:00Z"))).toEqual([]);
  });
});

describe("the owner's line in Settings", () => {
  it("answers anyone but the owner with nothing about the key, and fails closed with no owner set", async () => {
    const getUser = vi.fn();
    vi.doMock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
    const { GET } = await import("@/app/api/news/source-health/route");

    getUser.mockResolvedValue({ data: { user: { id: "someone" } } });
    vi.stubEnv("NEWS_OWNER_USER_ID", "");
    expect(await (await GET()).json()).toEqual({ owner: false });

    vi.stubEnv("NEWS_OWNER_USER_ID", "owner");
    expect(await (await GET()).json()).toEqual({ owner: false });

    getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
    vi.stubEnv("GUARDIAN_API_KEY", "key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 401 })));
    expect(await (await GET()).json()).toEqual({ owner: true, guardian: "refused" });

    getUser.mockResolvedValue({ data: { user: null } });
    expect((await GET()).status).toBe(401);
    vi.doUnmock("@/lib/supabase/server");
  });
});
