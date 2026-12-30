import "server-only";

import { foldHan } from "@/lib/chinese/tidyChinese";
import type { LanguageCode } from "@/lib/languages";
import { englishForms } from "@/lib/lexicon/englishForms";

/* =========================================================
   Whether a sentence uses the word it was written for

   Asked about ten words at once, a model writes about the neighbour of one
   now and then: 今天的氣溫非常適合去公園 for 天氣, and a dog that barked for
   the bark of a tree. The prompt forbids both, which was not enough, and a
   sentence once kept is never asked for again (2026-12-30).

   It says no only where it can tell. Chinese does not inflect, and what
   English does to a word lib/lexicon/englishForms.ts undoes. A Romance or a
   Korean noun keeps its beginning; their verbs may keep nothing (ir, voy),
   and a Japanese word is written in kanji or in kana as its writer likes.
   There it says yes, and leaves it to the card's other side.
   ========================================================= */

/** What a meaning lists, without its brackets: 橋；橋樑, "bank (of a river)". */
const listed = (text: string) =>
  text
    .replace(/[（(［[【][^）)］\]】]*[）)］\]】]/g, " ")
    .split(/[；;、，,／/|]/)
    .map((way) => way.trim())
    .filter(Boolean);

/** A longer one explains the word, and no sentence would repeat it. */
const LONGEST_CHINESE = 8;
const LONGEST_ENGLISH = 4;

/** The kinds of word that are said as they are listed, give or take an ending. */
const KEEPS_ITS_FORM: ReadonlySet<string> = new Set(["noun", "adjective", "adverb"]);

/* ---------- Chinese ---------- */

/** Written both ways in Taiwan, and one word to look for: 檯燈 and 台燈, 計劃 and 計畫. */
const EITHER_WAY = new Map(
  "臺台 檯台 裏裡 牀床 佔占 煙菸 樑梁 劃畫 啓啟 羣群 錶表 汙污 份分 鏈鍊 註注 佈布 祕秘 舖鋪 僱雇"
    .split(" ")
    .map(([one, other]) => [one, other]),
);

const written = (text: string) =>
  foldHan(text)
    .replace(/\s/g, "")
    .replace(/\p{Script=Han}/gu, (character) => EITHER_WAY.get(character) ?? character)
    .toLowerCase();

function inChinese(sentence: string, way: string, partOfSpeech: string): boolean {
  const said = written(sentence);

  // 與…一起 is two pieces, and either may be said another way.
  return written(way)
    .split(/[….⋯～~]+/)
    .filter(Boolean)
    .some((piece) => {
      if (piece.length > LONGEST_CHINESE || said.includes(piece)) return true;

      // Listed as 有信心的 and 使尷尬, said as 很有信心 and 讓我很尷尬. 目的 is a word.
      const word =
        partOfSpeech === "noun"
          ? piece
          : piece.replace(/(.)[的地]$/, "$1").replace(/^(?:使|被|令人|讓人)(?=..)/, "");
      if (said.includes(word)) return true;

      // 停車, in 把車停在門口.
      if (!KEEPS_ITS_FORM.has(partOfSpeech)) {
        return [...word].every((character) => said.includes(character));
      }

      // 社群媒體平台, said as 社群媒體.
      const half = Math.ceil(word.length / 2);
      return (
        word.length > 3 &&
        [...word].some((_, at) => at + half <= word.length && said.includes(word.slice(at, at + half)))
      );
    });
}

/* ---------- English ---------- */

/** The words of a text, without their accents: a café is a cafe. */
const wordsOf = (text: string): string[] =>
  text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** What stands in a phrase for whoever it is about. */
const SOMEBODY = /\b(?:(?:someone|somebody|something|one)(?:['’]s)?|oneself|sb|sth)\b/g;

function inEnglish(sentence: string, way: string, partOfSpeech: string): boolean {
  // "barked" is a form of "bark" the verb, and none of the bark of a tree.
  const forms = (word: string) => [
    word,
    ...englishForms(word)
      .filter(({ only }) => !only || only === partOfSpeech || !KEEPS_ITS_FORM.has(partOfSpeech))
      .map(({ form }) => form),
  ];

  const said = new Set(wordsOf(sentence).flatMap(forms));
  const words = wordsOf(
    way.toLowerCase().replace(/^(?:to|an?|the)\s+/, "").replace(SOMEBODY, " "),
  );

  return (
    words.length > LONGEST_ENGLISH ||
    words.every((word) => forms(word).some((form) => said.has(form)))
  );
}

/* ---------- The others ---------- */

/** By the first letters of the longest of its words: gatto, gatta; luz, luces. */
function inRomance(sentence: string, way: string): boolean {
  const [longest = ""] = wordsOf(way).sort((a, b) => b.length - a.length);
  const beginning = longest.slice(0, Math.min(3, longest.length - 1));

  return wordsOf(sentence).some((word) => word.startsWith(beginning));
}

const inKorean = (sentence: string, way: string) =>
  sentence.normalize("NFC").replace(/\s/g, "").includes(way.normalize("NFC").replace(/\s/g, ""));

/** Whether `sentence` uses `text`, a word or its meaning as it is kept in `language`. */
export function sentenceUses(
  sentence: string,
  text: string,
  language: LanguageCode,
  partOfSpeech: string | null,
): boolean {
  const kind = partOfSpeech ?? "";
  const ways = listed(text);

  if (ways.length === 0 || language === "ja") return true;
  if (language === "zh-TW") return ways.some((way) => inChinese(sentence, way, kind));
  if (language === "en") return ways.some((way) => inEnglish(sentence, way, kind));
  if (language === "ko") return kind !== "noun" || ways.some((way) => inKorean(sentence, way));

  return !KEEPS_ITS_FORM.has(kind) || ways.some((way) => inRomance(sentence, way));
}
