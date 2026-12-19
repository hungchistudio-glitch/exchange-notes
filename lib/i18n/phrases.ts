/**
 * Where a line of Japanese or Chinese may break, so a word is not cut in two.
 *
 * Browsers break CJK text between any two characters, which is allowed but
 * reads badly in a title: the 2026-12-17 audit found 「毎日のニュー／ス」,
 * 「從今日的重要新聞學英／文。」, 「自然地學／習語言。」 and 「…往前／走。」.
 * Safari has no `word-break: auto-phrase`, and a dictionary (BudouX, ICU's
 * segmenter) would either weigh on every page or differ between the server
 * and the browser, which breaks hydration. These rules are plain and the same
 * everywhere:
 *
 * - **Japanese**: a phrase ends where hiragana gives way to kanji or katakana,
 *   or katakana and kanji meet, and after a mark (、。！？). Kana that follow
 *   kanji (okurigana, particles) stay with it: 「毎日の｜ニュース」,
 *   「意味だけでなく、｜文ごと｜保存する。」.
 * - **Chinese**: no script tells a word from the next, so a line may break
 *   after a mark (，。、), and the last two characters stay together with the
 *   mark after them, so no line holds 「文。」 or 「走。」 alone.
 *
 * Korean keeps its words whole through `word-break: keep-all` (app/globals.css).
 */

const HAN = /\p{Script=Han}/u;
const HIRAGANA = /\p{Script=Hiragana}/u;
const KATAKANA = /[\p{Script=Katakana}ー]/u;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
/** A mark after which a line may break. */
const MARK = /[、。，．！？；：…）」』》〉】〕］｝”’]/u;
/** A mark that opens: a line may break before it, never after. */
const OPENING = /[（「『《〈【〔［｛“‘]/u;

export type CjkKind = "ja" | "zh";

export function cjkKind(text: string): CjkKind | null {
  if (KANA.test(text)) return "ja";
  if (HAN.test(text)) return "zh";
  return null;
}

type Kind = "han" | "hira" | "kata" | "mark" | "open" | "other";

function kindOf(char: string): Kind {
  if (OPENING.test(char)) return "open";
  if (MARK.test(char)) return "mark";
  if (HAN.test(char) || char === "々") return "han";
  if (KATAKANA.test(char)) return "kata";
  if (HIRAGANA.test(char)) return "hira";
  return "other";
}

/**
 * The places, as UTF-16 offsets into `text`, where a line may break: an
 * offset `i` means between `text[i - 1]` and `text[i]`. Empty for text that
 * is neither Japanese nor Chinese.
 */
export function phraseBreaks(text: string): number[] {
  const kind = cjkKind(text);
  if (!kind) return [];
  const chars = Array.from(text);
  const offsets: number[] = [];
  let at = 0;
  for (const char of chars) {
    offsets.push(at);
    at += char.length;
  }
  const kinds = chars.map(kindOf);
  const breaks = new Set<number>();

  for (let i = 1; i < chars.length; i += 1) {
    const before = kinds[i - 1];
    const after = kinds[i];
    if (after === "mark" || before === "open") continue;
    if (/\s/.test(chars[i]) || /\s/.test(chars[i - 1])) continue;
    if (before === "mark" || after === "open") {
      breaks.add(offsets[i]);
      continue;
    }
    if (kind === "ja") {
      const shift =
        (before === "hira" && (after === "han" || after === "kata")) ||
        (before === "kata" && after === "han") ||
        (before === "han" && after === "kata") ||
        (before === "other" && after !== "other") ||
        (after === "other" && before !== "other");
      if (shift) breaks.add(offsets[i]);
    }
  }

  // The last phrase is at least two characters with its marks, so no line
  // holds one character alone.
  let tail = chars.length;
  while (tail > 0 && kinds[tail - 1] === "mark") tail -= 1;
  const lastTwo = tail - 2;
  if (kind === "zh" && lastTwo > 2 && kinds[lastTwo] === "han" && kinds[lastTwo - 1] !== "open") {
    breaks.add(offsets[lastTwo]);
  }
  for (const offset of [...breaks]) {
    if (offset > offsets[lastTwo] && offset <= offsets[tail - 1]) breaks.delete(offset);
  }
  return [...breaks].sort((a, b) => a - b);
}

/**
 * For text laid out a character at a time, each in a box of its own (the
 * landing's titles, About's greeting), where the browser would break between
 * any two boxes: the offsets where a line may break. Japanese breaks between
 * its phrases, Chinese anywhere but inside its last two characters and their
 * mark (whole clauses held together would not fit a heading's line). Null
 * for text that is neither.
 */
export function characterBreaks(text: string): Set<number> | null {
  const kind = cjkKind(text);
  if (!kind) return null;
  if (kind === "ja") return new Set(phraseBreaks(text));
  const chars = Array.from(text);
  const breaks = new Set<number>();
  let at = 0;
  const offsets = chars.map((char) => {
    const here = at;
    at += char.length;
    return here;
  });
  for (let i = 1; i < chars.length; i += 1) breaks.add(offsets[i]);
  let tail = chars.length;
  while (tail > 0 && kindOf(chars[tail - 1]) === "mark") tail -= 1;
  for (let i = Math.max(1, tail - 1); i < chars.length; i += 1) breaks.delete(offsets[i]);
  return breaks;
}

/** `text` cut at its phrase breaks. One piece for text with none. */
export function phrasesOf(text: string): string[] {
  const breaks = phraseBreaks(text);
  if (!breaks.length) return [text];
  const pieces: string[] = [];
  let from = 0;
  for (const at of breaks) {
    pieces.push(text.slice(from, at));
    from = at;
  }
  pieces.push(text.slice(from));
  return pieces;
}
