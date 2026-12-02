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

