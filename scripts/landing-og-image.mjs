/*
 * The picture a chat app shows under a link to the landing (Chi, 2026-12-09:
 * 分享連結預覽圖). Until now the landing had none: pasted into LINE, Instagram
 * or Messages, its link was a line of text.
 *
 * Drawn once, here, and kept as app/(public)/opengraph-image.png, rather than
 * at build time: the build would fetch the Chinese, Japanese and Korean faces
 * from Google Fonts every time, and a fetch that failed would leave boxes in
 * place of the words until the next build. Run it again after changing the
 * words or the colours:
 *
 *   node scripts/landing-og-image.mjs
 *
 * 1200 by 630, the size every chat app asks for. Navy and ice, the landing's
 * own palette (app/(public)/page.tsx, LandingPage.module.css). A link preview
 * is read by whoever receives it, whose language this cannot know, so the
 * title is the landing's English one and the word "word" stands beside it in
 * all seven languages the app teaches, each in its own face.
 */
import { writeFileSync } from "node:fs";
import { createElement as h } from "react";
import { ImageResponse } from "next/dist/compiled/@vercel/og/index.node.js";

const OUT = new URL("../app/(public)/opengraph-image.png", import.meta.url);
const ALT = new URL("../app/(public)/opengraph-image.alt.txt", import.meta.url);

const C = {
  ground: "#e9eef4",
  paper: "#f7f9fc",
  ink: "#0d1b2e",
  soft: "rgba(13, 27, 46, 0.62)",
  cobalt: "#2a57c2",
  ice: "#a8dcf5",
  slab: "#0e1a2b",
};

const EYEBROW = "EXCHANGE NOTES · YUMI";
const TITLE = "Keep the words worth remembering";
const LINE = "Look up, practise, save and share them, with Yumi beside you.";
// [language, word, face]
const WORDS = [
  ["en", "word", "Noto Sans"],
  ["zh-TW", "單字", "Noto Sans TC"],
  ["es", "palabra", "Noto Sans"],
  ["fr", "mot", "Noto Sans"],
  ["it", "parola", "Noto Sans"],
  ["ja", "単語", "Noto Sans JP"],
  ["ko", "단어", "Noto Sans KR"],
];

async function face(family, weight, text) {
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`,
  ).then((response) => {
    if (!response.ok) throw new Error(`${family} ${weight}: ${response.status}`);
    return response.text();
  });
  const source = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
  if (!source) throw new Error(`${family} ${weight}: no font in the stylesheet`);
  const data = await fetch(source).then((response) => response.arrayBuffer());
  return { name: family, data, weight, style: "normal" };
}

const latin = `${EYEBROW}${TITLE}${LINE}${WORDS.filter(([, , f]) => f === "Noto Sans").map(([, w]) => w).join("")}·`;
const fonts = await Promise.all([
  face("Noto Sans", 500, latin),
  face("Noto Sans", 700, latin),
  face("Noto Sans TC", 700, "單字"),
  face("Noto Sans JP", 700, "単語"),
  face("Noto Sans KR", 700, "단어"),
]);

// The app's mark (app/icon.svg), in ice on the dark slab.
const mark = h(
  "svg",
  { width: 300, height: 300, viewBox: "0 0 512 512" },
  h(
    "g",
    { fill: "none", stroke: C.ice, strokeWidth: 54.55, strokeLinejoin: "round" },
    h("path", { d: "M 338.93 44.3 A 220.23 220.23 0 1 0 338.93 467.7", strokeLinecap: "round" }),
    h("path", { d: "M 58 256 H 251.45" }),
    h("circle", { cx: 361.06, cy: 256, r: 109.61, strokeWidth: 21.21 }),
    h("path", {
      d: "M 310.55 256 a 50.51 50.51 0 1 0 101.02 0 a 50.51 50.51 0 1 0 -101.02 0 Z",
      fill: C.ice,
      stroke: "none",
    }),
  ),
);

const word = ([language, text, family], index) =>
  h(
    "div",
    { key: language, style: { display: "flex", alignItems: "center" } },
    index > 0 ? h("div", { style: { display: "flex", margin: "0 14px", color: C.ice, fontFamily: "Noto Sans", fontWeight: 700 } }, "·") : null,
    h("div", { style: { display: "flex", fontFamily: family, fontWeight: 700, color: language === "en" ? C.cobalt : C.ink } }, text),
  );

const card = h(
  "div",
  {
    style: {
      width: "100%",
      height: "100%",
      display: "flex",
      background: C.ground,
      padding: 32,
      fontFamily: "Noto Sans",
    },
  },
  h(
    "div",
    {
      style: {
        flex: 1,
        display: "flex",
        alignItems: "center",
        background: C.paper,
        borderRadius: 40,
        border: `2px solid ${C.ice}`,
        padding: "40px 64px 40px 40px",
        gap: 52,
      },
    },
    h(
      "div",
      {
        style: {
          width: 420,
          height: 420,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: C.slab,
          borderRadius: 210,
          boxShadow: `0 0 0 14px ${C.ice}55`,
        },
      },
      mark,
    ),
    h(
      "div",
      { style: { flex: 1, display: "flex", flexDirection: "column", minWidth: 0 } },
      h("div", { style: { display: "flex", color: C.cobalt, fontSize: 24, fontWeight: 700, letterSpacing: 5 } }, EYEBROW),
      h("div", { style: { display: "flex", marginTop: 22, color: C.ink, fontSize: 64, fontWeight: 700, lineHeight: 1.08 } }, TITLE),
      h("div", { style: { display: "flex", marginTop: 22, color: C.soft, fontSize: 28, fontWeight: 500, lineHeight: 1.35 } }, LINE),
      // Two rows, each starting on a word: wrapped freely, a row began on a dot.
      h(
        "div",
        { style: { display: "flex", flexDirection: "column", gap: 8, marginTop: 34, fontSize: 34, paddingTop: 26, borderTop: `2px solid ${C.ice}` } },
        h("div", { style: { display: "flex" } }, ...WORDS.slice(0, 4).map(word)),
        h("div", { style: { display: "flex" } }, ...WORDS.slice(4).map(word)),
      ),
    ),
  ),
);

const image = new ImageResponse(card, { width: 1200, height: 630, fonts });
writeFileSync(OUT, Buffer.from(await image.arrayBuffer()));
writeFileSync(ALT, "Exchange Notes: keep the words worth remembering, in seven languages, with Yumi");
console.log("wrote", OUT.pathname);
