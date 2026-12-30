import { toTraditional } from "@/lib/chinese/toTraditional";
import { hasJapaneseOnlyKanji, isSharedWithTheMainland } from "@/lib/japanese/traditional";
import { isLanguageCode, type LanguageCode } from "@/lib/languages";

/* =========================================================
   Chinese as this app writes it: Traditional characters, no spaces between
   them, and Chinese punctuation after Chinese.

   Every Chinese character it shows is Traditional (Chi, 2026-10-11: "只能有
   繁體中文"). Prompts ask for that, and a prompt is a request: a spoken
   question came back from the transcriber as 跳 字 停 的 时 候 应 该 怎 么 办 ?,
   Simplified, one character at a time, with an ASCII question mark.

   Japanese is not Chinese. 学校, 会社 and 猫 are written there exactly as the
   mainland writes them, and until 2026-12-30 a learner of Japanese was shown
   學校, 會社 and 貓. So text says which language it is in wherever that is
   known, and Japanese keeps its own characters. Where nobody knows, kana or a
   character that only Japan writes (駅) says it.

   The punctuation step also undoes normalizeQuery's own NFKC, which folds
   ，？！ into ,?! — right for a full-width Latin letter typed by accident,
   wrong for the comma in a Chinese sentence.

   Text with no Han characters and no kana is returned untouched.
   ========================================================= */

const HAN = /\p{Script=Han}/u;
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;

const FULL_WIDTH: Record<string, string> = {
  ",": "，",
  ".": "。",
  "!": "！",
  "?": "？",
  ";": "；",
  ":": "：",
  "...": "……",
};

/** The marks after a character become full-width, and take no space after them. */
const fullWidthMarks = (text: string) =>
  text
    .replace(
      /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々])\s*(\.{3}|[,.!?;:])[ \t]*/gu,
      (_, character: string, mark: string) => `${character}${FULL_WIDTH[mark]}`,
    )
    .replace(/([，。！？；：、…])\s+(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu, "$1");

/**
 * Whether Japan writes every one of these characters so: nothing in them is a
 * form that only the mainland has (说, 经, 们).
 */
export function couldBeJapanese(text: string): boolean {
  return [...text].every(
    (character) =>
      !HAN.test(character) || isSharedWithTheMainland(character) || toTraditional(character) === character,
  );
}

const saysItIsJapanese = (text: string) =>
  (KANA.test(text) || hasJapaneseOnlyKanji(text)) && couldBeJapanese(text);

/*
 * Japanese inside a Chinese sentence: a run with kana in it, or characters
 * between quotation marks, which are Japanese when the card they explain has
 * them on its Japanese side (「会社」是公司的意思).
 */
const JAPANESE_INSIDE =
  /([「『“"‘'（(])([\p{Script=Han}々]+)(?=[」』”"’'）)])|[\p{Script=Han}々]*[\p{Script=Hiragana}\p{Script=Katakana}][\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]*/gu;

/** The text in Traditional characters, all but the Japanese it quotes. */
function traditionalAround(text: string, japanese: string): string {
  if (!japanese && !KANA.test(text)) return toTraditional(text);

  let written = "";
  let from = 0;

  for (const match of text.matchAll(JAPANESE_INSIDE)) {
    const [whole, , quoted] = match;
    // Not Japanese after all: it stays part of the text around it.
    if (!(quoted ? japanese.includes(quoted) : couldBeJapanese(whole))) continue;

    written += toTraditional(text.slice(from, match.index)) + whole;
    from = match.index + whole.length;
  }

  return written + toTraditional(text.slice(from));
}

function tidy(text: string, language: LanguageCode | null | undefined, japanese: string): string {
  if (language === "ja" || (!language && (japanese.includes(text) || saysItIsJapanese(text)))) {
    return fullWidthMarks(text);
  }
  if (!HAN.test(text)) return text;

  return fullWidthMarks(
    traditionalAround(text, japanese).replace(/(\p{Script=Han})\s+(?=\p{Script=Han})/gu, "$1"),
  );
}

/** A text as this app writes it; `language` is the one it is in, where known. */
export function tidyChinese(text: string, language?: LanguageCode | null): string {
  return text ? tidy(text, language, "") : text;
}

/**
 * A text in Traditional characters whatever language it is in, for comparing
 * and never for showing: 学校 and 學校 are one word to look for.
 */
export function foldHan(text: string): string {
  return HAN.test(text)
    ? fullWidthMarks(toTraditional(text).replace(/(\p{Script=Han})\s+(?=\p{Script=Han})/gu, "$1"))
    : text;
}

/* ---------- a whole answer ---------- */

/** Which side of a card a field is written in, by its name. The rest are in the answer's own language. */
const SIDE_OF: Readonly<Record<string, "term" | "translation">> = {
  term: "term",
  termExample: "term",
  example: "term",
  translation: "translation",
  translationExample: "translation",
  meaning: "translation",
};

type Languages = {
  /** What the answer says of itself (`language`), or its caller does. */
  own: LanguageCode | null;
  term: LanguageCode | null;
  translation: LanguageCode | null;
  /** What stands on the card's Japanese side, for an explanation to quote. */
  japanese: string;
};

const languageIn = (value: unknown) => (isLanguageCode(value) ? value : null);
const textIn = (value: unknown) => (typeof value === "string" ? value : "");

function languagesOf(answer: Record<string, unknown>, around: Languages): Languages {
  const own = languageIn(answer.language) ?? around.own;
  const term = languageIn(answer.termLanguage) ?? around.term;
  const translation = languageIn(answer.translationLanguage) ?? around.translation;

  return {
    own,
    term,
    translation,
    japanese: [
      around.japanese,
      ...(term === "ja" ? [textIn(answer.term), textIn(answer.termExample)] : []),
      ...(translation === "ja" ? [textIn(answer.translation), textIn(answer.translationExample)] : []),
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

function tidyDeep(value: unknown, key: string, languages: Languages): unknown {
  if (typeof value === "string") {
    if (!value) return value;

    // A phrase out of the sentence is in the sentence's language, which nothing beside it says.
    const language = key === "phrase" ? null : (languages[SIDE_OF[key] ?? "own"] ?? languages.own);
    return tidy(value, language, languages.japanese);
  }
  if (Array.isArray(value)) return value.map((item) => tidyDeep(item, key, languages));
  if (value && typeof value === "object") {
    const answer = value as Record<string, unknown>;
    const here = languagesOf(answer, languages);
    return Object.fromEntries(
      Object.entries(answer).map(([name, item]) => [name, tidyDeep(item, name, here)]),
    );
  }
  return value;
}

/**
 * The same, for every string inside a model's answer.
 *
 * Applied to the answer as a whole rather than field by field, so a field
 * added to the schema next month is covered without anyone remembering to.
 * Which language each is in comes from the answer itself (`termLanguage`,
 * `translationLanguage`, `language`), or from the caller where the whole of
 * it is in one. Safe on the fields that are neither Chinese nor Japanese:
 * they hold no characters to change.
 */
export function tidyChineseDeep<T>(value: T, language: LanguageCode | null = null): T {
  return tidyDeep(value, "", { own: language, term: null, translation: null, japanese: "" }) as T;
}
