import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  FONT_CACHE,
  FONT_STYLESHEET_ORDER,
  FONT_STYLESHEETS,
  FONT_VERSION,
  fontFilesIn,
  stylesheetsToWarm,
  warmFonts,
} from "@/lib/fonts/selfHostedFonts";

/*
 * The app's own type (Chi, 2026-12-04: 字型改由 App 自己提供). The page
 * names the version, the files sit in a folder of that name, and the
 * service worker keeps them in a cache of that name: if the three drift, a
 * new version is answered from the old cache, or pages ask for files that
 * are not there and every word falls back to the phone's own type.
 */

const root = process.cwd();
const worker = readFileSync(join(root, "public/sw.js"), "utf8");
const css = (href: string) => readFileSync(join(root, "public", href), "utf8");

describe("the app's own fonts", () => {
  it("are kept by the service worker under this version's cache", () => {
    expect(worker).toContain(`const FONT_CACHE = "${FONT_CACHE}";`);
    expect(worker).toContain(`const FONT_PREFIX = "/fonts/${FONT_VERSION}/";`);
  });

  it("name only files that are in the version's folder", () => {
    for (const href of FONT_STYLESHEET_ORDER) {
      const files = fontFilesIn(css(href));
      expect(files.length, href).toBeGreaterThan(0);
      for (const file of files) {
        expect(file.startsWith(`/fonts/${FONT_VERSION}/`), file).toBe(true);
        expect(existsSync(join(root, "public", file)), file).toBe(true);
      }
    }
  });

  it("never send the browser to Google for them", () => {
    for (const href of FONT_STYLESHEET_ORDER) expect(css(href)).not.toMatch(/gstatic|googleapis/);
    expect(readFileSync(join(root, "app/layout.tsx"), "utf8")).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });

  it("keep the Zhuyin subset to its own characters, so it never shadows the full face", () => {
    // A face with no unicode-range would win at its weights for every
    // character, and those outside the subset would fall through to the next
    // family (the "I’ m" of 2026-12-01).
    const faces = css(FONT_STYLESHEETS.zhuyin).match(/@font-face\s*{[^}]*}/g) ?? [];
    expect(faces.length).toBeGreaterThan(0);
    for (const face of faces) expect(face).toMatch(/unicode-range:/);
  });
});

describe("which fonts are fetched ahead", () => {
  it("are the Latin family and each CJK language's own", () => {
    expect(stylesheetsToWarm(["en", "es", "fr"])).toEqual([FONT_STYLESHEETS.latin]);
    expect(stylesheetsToWarm(["zh-TW", "en"])).toEqual([
      FONT_STYLESHEETS.latin,
      FONT_STYLESHEETS.zhuyin,
      FONT_STYLESHEETS.zh,
    ]);
    expect(stylesheetsToWarm(["ja", "ko", "en"])).toEqual([
      FONT_STYLESHEETS.latin,
      FONT_STYLESHEETS.ja,
      FONT_STYLESHEETS.ko,
    ]);
  });
});

describe("warmFonts", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubs(kept: string[]) {
    const stored = new Set(kept);
    const fetched: string[] = [];
    vi.stubGlobal("caches", {
      open: async () => ({
        match: async (url: string) => (stored.has(url) ? new Response("") : undefined),
        put: async (url: string) => {
          stored.add(url);
        },
      }),
    });
    vi.stubGlobal("fetch", async (url: string) => {
      fetched.push(url);
      if (url.endsWith(".css")) {
        return new Response(
          "@font-face{src:url(/fonts/v1/a/0.woff2) format('woff2')}@font-face{src:url(/fonts/v1/a/1.woff2) format('woff2')}" +
            "@font-face{src:url(/fonts/v1/a/0.woff2) format('woff2')}",
        );
      }
      return new Response("wOF2", { status: 200 });
    });
    return { stored, fetched };
  }

  it("fetches only the files the phone does not have, each once", async () => {
    const { stored, fetched } = stubs(["/fonts/v1/a/0.woff2"]);
    await expect(warmFonts(["/fonts/v1/a.css"], () => true)).resolves.toBe(1);
    expect(fetched).toEqual(["/fonts/v1/a.css", "/fonts/v1/a/1.woff2"]);
    expect(stored.has("/fonts/v1/a/1.woff2")).toBe(true);
  });

  it("stops when told to, to finish on a later visit", async () => {
    const { fetched } = stubs([]);
    await expect(warmFonts(["/fonts/v1/a.css"], () => false)).resolves.toBe(0);
    expect(fetched).toEqual(["/fonts/v1/a.css"]);
  });
});
