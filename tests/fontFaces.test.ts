import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { FONT_STYLESHEET_ORDER } from "@/lib/fonts/selfHostedFonts";
import { mergeWeights } from "../scripts/font-css.mjs";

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
});
