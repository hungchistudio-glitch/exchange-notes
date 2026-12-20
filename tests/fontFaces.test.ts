import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { FONT_STYLESHEET_ORDER, FONT_STYLESHEETS, FONT_VERSION } from "@/lib/fonts/selfHostedFonts";
import { FACES_FILE, mergeWeights, sameFamilyWeights } from "../scripts/font-css.mjs";

/*
 * One @font-face per font file (2026-12-09: 首頁載入減重). Google's sheets
 * named each Chinese, Japanese and Korean file three or four times, once per
 * weight, over a megabyte of rules between them.
 */
const css = (href: string) => readFileSync(join(process.cwd(), "public", href), "utf8");
const faces = (sheet: string) => sheet.match(/@font-face\s*{[^}]*}/g) ?? [];
const src = (face: string) => face.match(/src:\s*([^;]+);/)?.[1];
const style = (face: string) => face.match(/font-style:\s*([^;]+);/)?.[1];

describe("the app's font stylesheets", () => {
  it("name each file once per style", () => {
    for (const href of FONT_STYLESHEET_ORDER) {
      const keys = faces(css(href)).map((face) => `${style(face)} ${src(face)}`);
      expect(keys.length, href).toBeGreaterThan(0);
      expect(new Set(keys).size, href).toBe(keys.length);
    }
  });

  it("keep every weight the page asks for, as a range on the one variable file", () => {
    const tc = faces(css("/fonts/v1/noto-sans-tc.faces.css"));
    expect(tc).toHaveLength(108);
    for (const face of tc) expect(face).toMatch(/font-weight: 300 700;/);
    for (const face of faces(css("/fonts/v1/noto-sans-jp.faces.css"))) expect(face).toMatch(/font-weight: 400 700;/);
  });

  it("merge only rules for the same file, in the order they first appear", () => {
    const sheet = `/* header */
/* a */
@font-face { font-family: 'X'; font-style: normal; font-weight: 400; src: url(/a.woff2); unicode-range: U+1; }
@font-face { font-family: 'X'; font-style: normal; font-weight: 400; src: url(/b.woff2); unicode-range: U+2; }
@font-face { font-family: 'X'; font-style: normal; font-weight: 700; src: url(/a.woff2); unicode-range: U+1; }
@font-face { font-family: 'X'; font-style: italic; font-weight: 400; src: url(/a.woff2); unicode-range: U+1; }
`;
    const merged: string = mergeWeights(sheet);
    const out = faces(merged);
    expect(out).toHaveLength(3);
    expect(out[0]).toMatch(/src: url\(\/a\.woff2\)/);
    expect(out[0]).toMatch(/font-weight: 400 700;/);
    expect(out[1]).toMatch(/src: url\(\/b\.woff2\)/);
    expect(out[1]).toMatch(/font-weight: 400;/);
    expect(out[2]).toMatch(/font-style: italic/);
    expect(merged.startsWith("/* header */\n")).toBe(true);
  });

  /*
   * 2026-12-20: the Zhuyin subset said "400 700" and Noto Sans TC "300 700".
   * Chrome draws a weight from one group of a family's faces, took the
   * subset's, and drew every other Traditional Chinese character in the
   * phone's own type; Noto Sans TC was never fetched, and the landing's card
   * word (海豚) was never cut.
   */
  it("give a family one weight range per style, in every sheet", () => {
    const ranges = new Map<string, Set<string>>();
    for (const href of FONT_STYLESHEET_ORDER) {
      for (const face of faces(css(href))) {
        const family = face.match(/font-family:\s*([^;]+);/)?.[1];
        const key = `${family} ${style(face)}`;
        const weight = face.match(/font-weight:\s*([^;]+);/)?.[1] ?? "";
        ranges.set(key, (ranges.get(key) ?? new Set()).add(weight));
      }
    }
    for (const [key, weights] of ranges) expect([...weights], key).toHaveLength(1);
    expect([...ranges.get("'Noto Sans TC' normal")!]).toEqual(["300 700"]);
  });

  it("widen each face to its family's range, style by style, across sheets", () => {
    const a = `@font-face { font-family: 'X'; font-style: normal; font-weight: 300 700; src: url(/a.woff2); unicode-range: U+1; }
@font-face { font-family: 'X'; font-style: italic; font-weight: 400; src: url(/i.woff2); unicode-range: U+1; }
`;
    const b = `/* subset */
@font-face { font-family: 'X'; font-style: normal; font-weight: 400 700; src: url(/b.woff2); unicode-range: U+2; }
@font-face { font-family: 'Y'; font-style: normal; font-weight: 400 700; src: url(/y.woff2); unicode-range: U+2; }
`;
    const out = sameFamilyWeights(new Map([["a", a], ["b", b]]));
    expect(out.get("a")).toBe(a);
    const subset = faces(out.get("b")!);
    expect(subset[0]).toMatch(/font-weight: 300 700;/);
    expect(subset[1]).toMatch(/font-family: 'Y'; font-style: normal; font-weight: 400 700;/);
    expect(out.get("b")!.startsWith("/* subset */\n")).toBe(true);
  });

  it("are the files the generator writes", () => {
    const named = Object.values(FONT_STYLESHEETS).map((href) => href.replace(`/fonts/${FONT_VERSION}/`, "")).sort();
    expect(named).toEqual(Object.values(FACES_FILE).sort());
  });
});
