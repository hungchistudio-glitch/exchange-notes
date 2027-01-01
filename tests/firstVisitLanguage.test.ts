import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  INTERFACE_LANGUAGE_COOKIE,
  getInterfaceLanguage,
  setInterfaceLanguage,
} from "@/lib/appPreferences";
import {
  GUESSED_LANGUAGE_COOKIE,
  HOME_ADDRESSES,
  answerFirstVisit,
  languageFromHeader,
} from "@/lib/i18n/firstVisit";
import { homeAlternates } from "@/lib/landing/homeMetadata";
import sitemap from "@/app/sitemap";
import { proxy } from "@/proxy";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims: async () => ({}) } }),
}));

const SITE = "https://exchange-notes-app.vercel.app";

function visit(path: string, { accept, cookie }: { accept?: string; cookie?: string } = {}) {
  const headers = new Headers({
    "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148",
  });
  if (accept) headers.set("accept-language", accept);
  if (cookie) headers.set("cookie", cookie);
  return new NextRequest(`${SITE}${path}`, { headers });
}

function clearCookies() {
  for (const name of [INTERFACE_LANGUAGE_COOKIE, GUESSED_LANGUAGE_COOKIE]) {
    document.cookie = `${name}=; path=/; max-age=0`;
  }
}

beforeEach(() => {
  window.localStorage.clear();
  clearCookies();
});

describe("an address typed in capitals", () => {
  it("is led to the one that is written small, with what was asked along", async () => {
    const answer = await proxy(visit("/zh-TW?from=instagram"));
    expect(answer.status).toBe(308);
    expect(answer.headers.get("location")).toBe(`${SITE}/zh-tw?from=instagram`);
    expect((await proxy(visit("/EN"))).headers.get("location")).toBe(`${SITE}/en`);
  });

  it("is left alone where it is no landing page's", async () => {
    expect((await proxy(visit("/Home"))).headers.get("location")).toBeNull();
    expect((await proxy(visit("/zh-tw", { accept: "zh-TW" }))).headers.get("location")).toBeNull();
  });
});

describe("the language a browser asks for", () => {
  it.each([
    ["ja,en-US;q=0.9", "japanese"],
    ["ko-KR", "korean"],
    ["zh-TW,zh;q=0.9,en;q=0.8", "traditional-chinese"],
    ["zh-CN", "traditional-chinese"],
    ["es-MX,es;q=0.9", "spanish"],
    ["de-DE,fr;q=0.7,en;q=0.5", "french"],
    ["en;q=0.4,it;q=0.8", "italian"],
    ["fr;q=0,en", "english"],
  ])("%s → %s", (header, language) => {
    expect(languageFromHeader(header)).toBe(language);
  });

  it("has no answer for a language the app does not speak, or for a crawler", () => {
    expect(languageFromHeader("de-DE,nl;q=0.5")).toBeNull();
    expect(languageFromHeader(null)).toBeNull();
    expect(languageFromHeader("constructor,;;q=x")).toBeNull();
  });
});

describe("a choice always wins", () => {
  it("over the browser", () => {
    expect(answerFirstVisit({ path: "/", stored: "french", guessed: false, acceptLanguage: "ja" })).toEqual({ kind: "keep" });
  });
  it("over an address, which opens their own landing page instead", () => {
    expect(answerFirstVisit({ path: "/ja", stored: "french", guessed: false, acceptLanguage: null })).toEqual({ kind: "own-home" });
  });
  it("while a guess gives way to the address", () => {
    expect(answerFirstVisit({ path: "/ja", stored: "french", guessed: true, acceptLanguage: "fr" })).toEqual({ kind: "guess", language: "japanese" });
  });
});

describe("the proxy", () => {
  it("draws a first visit in the browser's language and says so to the browser", async () => {
    const request = visit("/", { accept: "ja" });
    const response = await proxy(request);
    expect(request.cookies.get(INTERFACE_LANGUAGE_COOKIE)?.value).toBe("japanese");
    expect(response.cookies.get(INTERFACE_LANGUAGE_COOKIE)?.value).toBe("japanese");
    expect(response.cookies.get(GUESSED_LANGUAGE_COOKIE)?.value).toBe("1");
  });

  it("leaves a crawler in English and sets it nothing", async () => {
    const response = await proxy(visit("/"));
    expect(response.cookies.getAll()).toEqual([]);
  });

  it("sends a reader who picked another language from /ja to their own page, query and all", async () => {
    const response = await proxy(visit("/ja?from=ig", { cookie: `${INTERFACE_LANGUAGE_COOKIE}=korean` }));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`${SITE}/?from=ig`);
  });
});

describe("on the device", () => {
  it("reads the guess, and picking a language ends it", () => {
    document.cookie = `${INTERFACE_LANGUAGE_COOKIE}=japanese; path=/`;
    document.cookie = `${GUESSED_LANGUAGE_COOKIE}=1; path=/`;
    expect(getInterfaceLanguage()).toBe("japanese");

    setInterfaceLanguage("spanish");
    expect(getInterfaceLanguage()).toBe("spanish");
    expect(document.cookie).not.toContain(GUESSED_LANGUAGE_COOKIE);
  });

  it("prefers a language it remembers being picked to a new guess", () => {
    window.localStorage.setItem("exchange-notes-interface-language", "italian");
    document.cookie = `${INTERFACE_LANGUAGE_COOKIE}=japanese; path=/`;
    document.cookie = `${GUESSED_LANGUAGE_COOKIE}=1; path=/`;
    expect(getInterfaceLanguage()).toBe("italian");
    expect(document.cookie).toContain(`${INTERFACE_LANGUAGE_COOKIE}=italian`);
    expect(document.cookie).not.toContain(GUESSED_LANGUAGE_COOKIE);
  });
});

describe("what search engines are told", () => {
  it("names every language's address, and English only once", () => {
    const alternates = homeAlternates();
    expect(alternates["x-default"]).toBe("/");
    expect(alternates.en).toBe("/");
    expect(alternates.ja).toBe("/ja");
    expect(Object.keys(alternates)).toHaveLength(Object.keys(HOME_ADDRESSES).length + 1);

    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain(`${SITE}/ko`);
    expect(urls).not.toContain(`${SITE}/en`);
    expect(new Set(urls).size).toBe(urls.length);
  });
});
