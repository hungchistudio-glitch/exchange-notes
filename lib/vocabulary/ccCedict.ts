import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

import type { VocabularyCategory } from "@/lib/types/app";
import { OBJECT_WORDS } from "@/lib/vision/objectLexicon";
import { coreWords } from "@/lib/vocabulary/coreLexicon";
import { GAME_CARDS_SOURCE } from "@/lib/vocabulary/gameCardsData";
import { WIDER_WORDS_SOURCE } from "@/lib/vocabulary/widerWordsData";

/* =========================================================
   CC-CEDICT: the big dictionary, for what nobody wrote by hand

   170,000 Chinese words explained in English, bundled with the app. Asked
   for a Chinese word it is a dictionary and can be believed. Asked for an
   English one it is the same dictionary read backwards, and it names the
   word by whichever entry happened to mention it: "cat" was 哈基米, "Korea"
   棒國, "taxicab" 小黃 (2026-12-29). Every ordinary English word is answered
   before this file is asked (coreLexicon.ts, widerWords.ts); what is left is
   mostly the names of things ("chickenpox", "parallelogram"), for which it is
   right, so long as the entry passes `englishInCedict` below. What does not
   pass is not shown: 表外的字若答案太冷僻就不顯示 (Chi, 2026-12-29).
   ========================================================= */

const INDEX_PATH = join(process.cwd(), "data", "cc-cedict-vocabulary-index.json.gz");

export type CedictEntry = {
  english: string;
  chinese: string;
  partOfSpeech: string;
  category: VocabularyCategory;
};

type Tuple = [
  english: string,
  chinese: string,
  partOfSpeech: string,
  category: VocabularyCategory,
];

type CedictIndex = {
  version: number;
  chinese: Record<string, Tuple>;
  english: Record<string, Tuple>;
};

let loaded: CedictIndex | null = null;

function getIndex(): CedictIndex {
  if (loaded) return loaded;

  const parsed = JSON.parse(gunzipSync(readFileSync(INDEX_PATH)).toString("utf8")) as CedictIndex;

  if (
    parsed.version !== 1 ||
    typeof parsed.chinese !== "object" ||
    typeof parsed.english !== "object"
  ) {
    throw new Error("The offline vocabulary index has an unsupported format.");
  }

  loaded = parsed;
  return parsed;
}

const entryOf = ([english, chinese, partOfSpeech, category]: Tuple): CedictEntry => ({
  english,
  chinese,
  // An adjective is a "noun" here and a two-word name a "phrase"; the first is all that can be told.
  partOfSpeech: partOfSpeech === "phrase" && !/\s/.test(english) ? "noun" : partOfSpeech,
  category,
});

/** What a Chinese word is in English: the question this dictionary was made for. */
export function chineseInCedict(text: string): CedictEntry | null {
  const tuple = getIndex().chinese[text.trim()];
  return tuple ? entryOf(tuple) : null;
}

/* ---------- a gloss as a headword ---------- */

/**
 * The English word or short phrase in a gloss, to stand at the head of a card
 * someone learning English will keep. Null when the gloss only describes the
 * word ("used in 骯髒", "fig. to make an example of sb").
 */
export function headwordOf(gloss: string): string | null {
  let word = gloss.split(/[;/]/)[0].replace(/^to\s+/, "").trim();

  // "Reykjavik, capital of Iceland" is Reykjavik; "tall, imposing horse" is all of it.
  if (/^\p{Lu}/u.test(word)) word = word.split(",")[0].trim();
  word = word.replace(/^(?:an?|the)\s+/i, "");

  if (!word || !/^[\p{Script=Latin}\d' ,.&-]+$/u.test(word) || /\.\.|\d/.test(word)) return null;
  if (/^(?:fig|lit|abbr|pr|variant|used|old|surname|classifier|see|same)\b/i.test(word)) return null;
  if (/\b(?:sb|sth|or|etc|variant|pr)\b/.test(word)) return null;

  return word.split(" ").length <= 4 ? word : null;
}

/* ---------- an English word ---------- */

/** Mainland words for things Taiwan calls otherwise, and the northern 兒 a word may end in. */
const NOT_TAIWANESE = new RegExp(
  "軟件|硬件|硬盤|納米|信息|網絡|智能|字節|編程|屏幕|打印|模塊|極管|計算機|存儲|內存|菜單|冰激凌|塑料|視頻|" +
    "音頻|數碼|激光|博客|鼠標|互聯網|服務器|數據|程序|短信|出租車|公共汽車|公交|自行車|地鐵|西紅柿|土豆|" +
    "菠蘿|酸奶|奶酪|黃油|幼兒園|衛生間|傳感|芯片|中間件|代碼|元語言|保潔|旱冰|橡皮泥|的確良|眾創|過街|" +
    "單片機|可視|光刻|協方差|協變量|興奮劑|廢物箱|微機|低端|藝術體操|尿不濕|石屎|棒子麵|暗箱|熱乎|蚵螂|" +
    "超級計算|托老所|武警|房產證|倒把|本科|皮鞋油|電話本|混合現實|神經元|眼鏡|受支配|截止到|大耳窿|杯具|" +
    "表叔|下崗|寫字樓|食堂|集成電路|導彈|反饋|默認|鏈接|回車|接口|字符|協議|信號|數字|搜索引擎|羽絨服|" +
    "平方米|抑鬱|宇航|航天|空間站|錄像|光伏|風電|動畫片|外賣|用戶|教研|前備箱|攪屎|心得安|扯雞|圓白菜|" +
    "暖水瓶|複印|物業|居委|勞改|低保|大巴|質檢|花生米|雪糕|月光族|牛逼|" +
    // 花兒 and 事兒 are Beijing's; an 嬰兒 is a child, and 模特兒 and 待會兒 are Taiwan's own.
    "(?<![嬰幼女孤胎產寵健血棄生能形優障動特會小男])兒$",
);

/** Answers no dictionary should offer unasked. */
const RUDE = /屁|屎|淫|姦|妓|雞巴|忘八|自慰|毛子$|巴子$|棒國|洋鬼|尼哥|尼格羅|惹法克|他媽|露陰|鳥人/;

/**
 * English words whose own entry is right in the dictionary and wrong on a
 * card: a slur, slang, or a line of poetry for a plain word. Found by reading
 * every single word the rule below would still show.
 */
const NEVER_SHOWN = new Set(
  (
    "acme ahegao back-biting bimbo bootlick chipper coattails computer-readable deflower dissimulate earhole " +
    "fledge four-eyes grandiloquence guest-house half-witted handhold handjob inflect irascibility isometry " +
    "kindheartedness lee lordly loudhailer mainlander parturition pettifoggery philandering racketeers rapporteur " +
    "rent-a-crowd sally sex-crazy shart shotacon sideroom skedaddle slow-tempered supress thickhead trud trussed " +
    "unembarrassed unmarriageable unpracticed workability yamen"
  ).split(" "),
);

const HAN = /\p{Script=Han}/gu;

let handWritten: ReadonlySet<string> | null = null;

/** Every character of the dictionaries written by hand: what is outside it, few readers have met. */
function everydayCharacters(): ReadonlySet<string> {
  return (handWritten ??= new Set(
    [
      ...coreWords().map((word) => word.forms["zh-TW"].join("")),
      ...OBJECT_WORDS.map((word) => word["zh-TW"]),
      WIDER_WORDS_SOURCE,
      ...GAME_CARDS_SOURCE.split("\n").map((line) => line.split("|")[3] ?? ""),
    ]
      .join("")
      .match(HAN),
  ));
}

const words = new Intl.Segmenter("zh-Hant", { granularity: "word" });
const isOneWord = (text: string) => [...words.segment(text)].length === 1;

const withoutTo = (text: string) => text.replace(/^(?:to|the|an?)\s+/, "");
const firstOf = (gloss: string) => gloss.split(/[;/]/)[0].replace(/\(.*?\)/g, "").trim();

/**
 * An English word's Chinese, where the entry can be trusted: the Chinese word
 * leads back to this same English one, is a word on its own and written in
 * characters a reader knows, and is what the thing is called in Taiwan.
 */
export function englishInCedict(text: string): CedictEntry | null {
  const typed = text.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
  if (NEVER_SHOWN.has(withoutTo(typed))) return null;

  const index = getIndex();
  const tuple = index.english[typed];
  if (!tuple) return null;

  const chinese = tuple[1];
  const characters = chinese.match(HAN) ?? [];

  if (characters.length < 2 || characters.length !== [...chinese].length) return null;
  if (NOT_TAIWANESE.test(chinese) || RUDE.test(chinese)) return null;
  if (!characters.every((character) => everydayCharacters().has(character))) return null;
  if (characters.length === 2 && !isOneWord(chinese)) return null;

  const meaning = firstOf(index.chinese[chinese]?.[0] ?? "");
  if (withoutTo(meaning.toLocaleLowerCase("en-US")) !== withoutTo(typed)) return null;
  // Typed "phoenix", and the entry is the constellation's.
  if (/^\p{Lu}/u.test(meaning) && !/^\p{Lu}/u.test(text.trim())) return null;

  return entryOf(tuple);
}
