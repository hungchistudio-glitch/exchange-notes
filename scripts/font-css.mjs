/* =========================================================
   One @font-face per font file (Chi, 2026-12-09: 首頁載入減重)

   Google's stylesheet for Noto Sans TC names each of its 108 files four
   times, once for each weight asked for (300, 400, 500 and 700), though
   every time it is the same variable file; JP and KR name theirs three
   times. 1,176 rules and over a megabyte of CSS for three families, and a
   page with text in two weights could ask for the same file twice.

   mergeWeights keeps one rule per file, its weights joined into a range
   ("300 700"), which is what a variable file is: the browser sets the
   weight axis to the weight asked for. In the order the files first
   appear, so where two files' ranges share a character the later still
   wins. One difference shows: weight 600 (font-semibold) used to take the
   nearest face, 700, and is now drawn at 600, as Noto Sans's Latin already
   was.

   scripts/self-host-fonts.mjs writes each sheet through it as
   <name>.faces.css. For the folder already published (v1), whose
   <name>.css a year's immutable cache holds as it is:

     node scripts/font-css.mjs v1
   ========================================================= */

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FACE = /(\/\*[^*]*\*\/\s*)?@font-face\s*\{([^}]*)\}/g;

const descriptor = (body, name) => body.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();

/** The stylesheet with one @font-face per file and style, weights merged. */
export function mergeWeights(css) {
  const header = css.match(/^\/\*[^*]*\*\/\n/)?.[0] ?? "";
  const faces = new Map();
  for (const [, comment = "", body] of css.slice(header.length).matchAll(FACE)) {
    const weight = descriptor(body, "font-weight");
    const key = ["font-family", "font-style", "font-stretch", "src", "unicode-range"].map((name) => descriptor(body, name) ?? "").join("|");
    const bounds = (weight ?? "400").split(/\s+/).map(Number);
    const face = faces.get(key);
    if (face) {
      face.min = Math.min(face.min, ...bounds);
      face.max = Math.max(face.max, ...bounds);
    } else {
      faces.set(key, { comment, body, min: Math.min(...bounds), max: Math.max(...bounds) });
    }
  }
  const out = [...faces.values()].map(({ comment, body, min, max }) => {
    const weight = min === max ? `${min}` : `${min} ${max}`;
    return `${comment}@font-face {${body.replace(/font-weight:\s*[^;]+;/, `font-weight: ${weight};`)}}`;
  });
  return `${header}${out.join("\n")}\n`;
}

/*
 * One weight range for a family, in every sheet (2026-12-20).
 *
 * Chrome sorts a family's @font-face rules into groups by their
 * descriptors, and draws a weight from one group only. After the merge
 * above, the Zhuyin subset said "400 700" and the whole of Noto Sans TC said
 * "300 700": two groups, both taking 400 and 500. Chrome took the subset's,
 * which holds nothing but Zhuyin, so every other Traditional Chinese
 * character fell through to the phone's own face (PingFang on a Mac). The
 * full face was never even fetched, and the landing's card word, which
 * waits for it before it is cut, was never cut. WebKit draws from every
 * group, so an iPhone never showed any of this.
 *
 * So each face of a family, in whichever sheet, carries the whole range
 * that family's faces of that style cover between them. The subset's file
 * holds 400 and 700, and is drawn at 400 where 300 is asked for, as before.
 */
export function sameFamilyWeights(sheets) {
  const key = (body) => `${descriptor(body, "font-family")}|${descriptor(body, "font-style") ?? "normal"}`;
  const ranges = new Map();
  for (const css of sheets.values()) {
    for (const [, , body] of css.matchAll(FACE)) {
      const bounds = (descriptor(body, "font-weight") ?? "400").split(/\s+/).map(Number);
      const range = ranges.get(key(body));
      ranges.set(key(body), range
        ? { min: Math.min(range.min, ...bounds), max: Math.max(range.max, ...bounds) }
        : { min: Math.min(...bounds), max: Math.max(...bounds) });
    }
  }
  return new Map([...sheets].map(([name, css]) => [name, css.replace(FACE, (rule, comment = "", body) => {
    const { min, max } = ranges.get(key(body));
    const weight = min === max ? `${min}` : `${min} ${max}`;
    return `${comment}@font-face {${body.replace(/font-weight:\s*[^;]+;/, `font-weight: ${weight};`)}}`;
  })]));
}

export const SHEET_NAMES = ["noto-sans", "noto-sans-tc", "noto-sans-jp", "noto-sans-kr", "noto-sans-tc-zhuyin"];

/*
 * The file each sheet is written to. A file in a version's folder is cached
 * for a year as it is (next.config.ts), so a sheet whose rules change takes
 * a new name: the Zhuyin subset's, when it took Noto Sans TC's weights
 * (2026-12-20). lib/fonts/selfHostedFonts.ts names the same files
 * (tests/fontFaces.test.ts). The old one stays beside it, for pages the
 * service worker kept before the change.
 */
export const FACES_FILE = {
  "noto-sans": "noto-sans.faces.css",
  "noto-sans-tc": "noto-sans-tc.faces.css",
  "noto-sans-jp": "noto-sans-jp.faces.css",
  "noto-sans-kr": "noto-sans-kr.faces.css",
  "noto-sans-tc-zhuyin": "noto-sans-tc-zhuyin.r2.faces.css",
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const version = process.argv[2];
  if (!/^v\d+$/.test(version ?? "")) {
    console.error("usage: node scripts/font-css.mjs <version, e.g. v1>");
    process.exit(1);
  }
  const root = path.join(process.cwd(), "public", "fonts", version);
  const sources = new Map();
  const merged = new Map();
  for (const name of SHEET_NAMES) {
    const css = await readFile(path.join(root, `${name}.css`), "utf8");
    sources.set(name, css);
    merged.set(name, mergeWeights(css).replace(
      /^(\/\* Generated by scripts\/self-host-fonts\.mjs)/,
      "$1 and scripts/font-css.mjs (one rule per file)",
    ));
  }
  for (const [name, out] of sameFamilyWeights(merged)) {
    const css = sources.get(name);
    await writeFile(path.join(root, FACES_FILE[name]), out);
    const before = (css.match(/@font-face/g) ?? []).length;
    const after = (out.match(/@font-face/g) ?? []).length;
    console.log(`${FACES_FILE[name]}: ${before} → ${after} rules, ${Math.round(css.length / 1024)} → ${Math.round(out.length / 1024)} KB`);
  }
}
