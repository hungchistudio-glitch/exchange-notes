import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/http/sendAndForget", () => ({ sendAndForget: (_: string, body: object) => sent(body) }));

import { cameFrom, forgetSourceForTests, SOURCES, SOURCE_NAMES, sourceOf } from "@/lib/analytics/source";
import { forgetCountedForTests, track } from "@/lib/analytics/track";
import { isCrawler } from "@/lib/http/crawler";
import en from "@/lib/i18n/en";

/* Where visits come from, as one of a few names (Chi, 2026-12-29: 只記總數，不記是誰). */

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const from = (over: Partial<Parameters<typeof sourceOf>[0]>) =>
  sourceOf({ search: "", referrer: "", userAgent: IPHONE, ownHost: "exchange-notes-app.vercel.app", ...over });

describe("a place's name", () => {
  it.each([
    ["https://www.google.com/", "google"],
    ["https://www.google.com.tw/", "google"],
    ["https://www.google.co.jp/", "google"],
    ["android-app://com.google.android.googlequicksearchbox/", "google"],
    ["https://gemini.google.com/app", "ai"],
    ["https://chatgpt.com/", "ai"],
    ["https://mail.google.com/", "other"],
    ["https://search.yahoo.co.jp/search?p=x", "search"],
    ["https://m.search.naver.com/", "search"],
    ["https://l.instagram.com/?u=x", "instagram"],
    ["https://l.threads.com/", "threads"],
    ["https://lm.facebook.com/", "facebook"],
    ["https://t.co/abc", "x"],
    ["https://notx.com/", "other"],
    ["https://www.youtube.com/watch?v=1", "youtube"],
    ["https://someone.blog/post", "other"],
  ])("%s is %s", (referrer, source) => {
    expect(from({ referrer })).toBe(source);
  });

  it("is read from the browser's own name where an app hides the rest", () => {
    expect(from({ userAgent: `${IPHONE} Instagram 400.0.0` })).toBe("instagram");
    expect(from({ userAgent: `${IPHONE} [FBAN/FBIOS;FBAV/500]` })).toBe("facebook");
    expect(from({ userAgent: `${IPHONE} Safari Line/15.2.0` })).toBe("line");
    expect(from({})).toBe("direct");
  });

  it("is the link's own word when it has one, and only ever one of the list", () => {
    expect(from({ search: "?from=instagram", referrer: "https://www.google.com/" })).toBe("instagram");
    expect(from({ search: "?utm_source=ig&utm_medium=social" })).toBe("instagram");
    expect(from({ search: "?from=<script>" })).toBe("other");
  });

  it("is nobody's when the page was come to from another of ours, or from signing in", () => {
    expect(from({ referrer: "https://exchange-notes-app.vercel.app/about" })).toBeNull();
    expect(from({ referrer: "https://accounts.google.com/" })).toBeNull();
  });

  it("can be said in every language", () => {
    for (const source of SOURCES) expect({ ...SOURCE_NAMES, ...en.reports.sources }[source as "ai"]).toBeTruthy();
  });
});

describe("what is sent", () => {
  beforeEach(() => {
    sent.mockClear();
    forgetCountedForTests();
    forgetSourceForTests();
    vi.stubGlobal("navigator", Object.create(navigator, { webdriver: { value: false }, userAgent: { value: `${IPHONE} Instagram 400.0.0` } }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("says the place with the first step and with signing in, and no other time", () => {
    track("landing_view");
    track("egg_opened");
    track("google_pressed");
    expect(sent.mock.calls.map(([body]) => body)).toEqual([
      { event: "landing_view", language: "en", source: "instagram", arrived: true },
      { event: "egg_opened", language: "en" },
      { event: "google_pressed", language: "en", source: "instagram", arrived: false },
    ]);
  });

  it("says a friend when a hello was the way in, whatever app it was opened in", () => {
    cameFrom("friend");
    track("login_view");
    expect(sent).toHaveBeenCalledWith(expect.objectContaining({ source: "friend", arrived: true }));
  });

  it("counts no program that reads pages", () => {
    vi.stubGlobal("navigator", Object.create(navigator, { webdriver: { value: false }, userAgent: { value: "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) Mobile Safari/537.36 (compatible; Googlebot/2.1)" } }));
    track("landing_view");
    expect(sent).not.toHaveBeenCalled();
    expect(isCrawler("Mozilla/5.0 (Linux; Android 10; CUBOT NOTE 20) AppleWebKit/537.36 Mobile Safari/537.36")).toBe(false);
    expect(isCrawler(IPHONE)).toBe(false);
  });
});
