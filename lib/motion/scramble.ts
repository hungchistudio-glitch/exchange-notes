/* =========================================================
   Text decoding out of noise: what is not yet revealed is shown as noise of
   its own script (kana for kana, Hangul for Hangul, hanzi for hanzi).
   Shared by the landing's sections and the onboarding's greeting, and kept
   apart from both so neither pulls the other in.
   ========================================================= */

const SCRIPTS: Array<[RegExp, string]> = [
  [/[぀-ヿ]/, "あいうえおかきくけこさしすせそたちつてとなにぬねのアイウエオカキクケコ"],
  [/[가-힯]/, "가나다라마바사아자차카타파하거너더러머버서어저처"],
  [/[一-鿿]/, "的一是不了人我在有他這中大來上國個到說們為子和你地出道也時年"],
];
const LATIN = "abcdefghijklmnopqrstuvwxyzéèàñçò";

function noiseFor(char: string) {
  for (const [test, pool] of SCRIPTS) if (test.test(char)) return pool;
  return LATIN;
}

/** The text with what is not yet revealed (past `p` of it) as noise of its own script. */
export function scramble(text: string, p: number): string {
  if (p >= 1) return text;
  const chars = Array.from(text);
  const shown = Math.floor(chars.length * Math.max(0, p));
  return chars
    .map((char, i) => {
      if (i < shown || /[\s\p{P}\d$]/u.test(char)) return char;
      const pool = noiseFor(char);
      return pool[Math.floor(Math.random() * pool.length)];
    })
    .join("");
}


/** How often (ms) each character of running noise turns to another, each at its own moment. */
export const NOISE_STEP_MS = 60;

/** A number in [0, 1) from two integers, the same every time. */
function hashed(a: number, b: number) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * As `scramble`, with noise that runs (Chi, 2026-12-13: 文字應該要不斷跑亂碼，
 * 不應該停在看不懂的亂碼字): what is not yet revealed is a function of the
 * time `now` (ms), each character turning to another of its script about
 * every NOISE_STEP_MS, each at its own moment, never the same one twice in a
 * row. The same `now` gives the same text, so the server and the first
 * paint agree, and the noise runs at the same pace at any frame rate.
 */
export function scrambleAt(text: string, p: number, now: number): string {
  if (p >= 1) return text;
  const chars = Array.from(text);
  const shown = Math.floor(chars.length * Math.max(0, p));
  return chars
    .map((char, i) => {
      if (i < shown || /[\s\p{P}\d$]/u.test(char)) return char;
      const pool = noiseFor(char);
      const step = Math.floor(now / NOISE_STEP_MS + hashed(i, 7));
      const pick = (at: number) => Math.floor(hashed(at, i + 1) * pool.length);
      let index = pick(step);
      if (index === pick(step - 1)) index = (index + 1) % pool.length;
      return pool[index];
    })
    .join("");
}
