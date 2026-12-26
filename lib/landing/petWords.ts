import type { LanguageCode } from "@/lib/languages";

/* =========================================================
   The three words that open the landing page's egg (Chi, 2026-12-25)

   The moon, snow, a star: short, known to everyone, and lovely to hear.
   Each is shown in a language that is not the reader's, with its meaning in
   theirs, and in a form that does not give it away: 雪 is already read by a
   reader of Chinese or Japanese, "luna" by one of Spanish or Italian.
   ========================================================= */

type Named = Record<LanguageCode, string>;

const MOON: Named = { en: "moon", "zh-TW": "月亮", es: "luna", fr: "lune", it: "luna", ja: "月", ko: "달" };
const SNOW: Named = { en: "snow", "zh-TW": "雪", es: "nieve", fr: "neige", it: "neve", ja: "雪", ko: "눈" };
const STAR: Named = { en: "star", "zh-TW": "星星", es: "estrella", fr: "étoile", it: "stella", ja: "星", ko: "별" };

export type PetWord = { text: string; language: LanguageCode; meaning: string };

/** The three, for a reader of this language. */
export function petWordsFor(reader: LanguageCode): readonly PetWord[] {
  const romance = reader === "es" || reader === "it" || reader === "fr";
  const word = (named: Named, language: LanguageCode): PetWord => ({ text: named[language], language, meaning: named[reader] });
  return [
    word(MOON, romance ? "ko" : "it"),
    word(SNOW, reader === "ja" || reader === "zh-TW" ? "es" : "ja"),
    word(STAR, romance ? "en" : "fr"),
  ];
}

/* =========================================================
   The twelve that raise it (Chi, 2026-12-26: 丟字母膠囊把牠養大)

   Three capsules to each form. Everyday things again, in a language that is
   not the reader's and does not give itself away: Japanese is in kana, no
   Romance word goes to a Romance reader, no Chinese one to a Japanese reader.
   ========================================================= */

const FEAST: readonly Named[] = [
  { en: "sun", "zh-TW": "太陽", es: "sol", fr: "soleil", it: "sole", ja: "たいよう", ko: "해" },
  { en: "sea", "zh-TW": "海", es: "mar", fr: "mer", it: "mare", ja: "うみ", ko: "바다" },
  { en: "bread", "zh-TW": "麵包", es: "pan", fr: "pain", it: "pane", ja: "パン", ko: "빵" },
  { en: "flower", "zh-TW": "花", es: "flor", fr: "fleur", it: "fiore", ja: "はな", ko: "꽃" },
  { en: "bird", "zh-TW": "鳥", es: "pájaro", fr: "oiseau", it: "uccello", ja: "とり", ko: "새" },
  { en: "rain", "zh-TW": "雨", es: "lluvia", fr: "pluie", it: "pioggia", ja: "あめ", ko: "비" },
  { en: "river", "zh-TW": "河", es: "río", fr: "rivière", it: "fiume", ja: "かわ", ko: "강" },
  { en: "friend", "zh-TW": "朋友", es: "amigo", fr: "ami", it: "amico", ja: "ともだち", ko: "친구" },
  { en: "heart", "zh-TW": "心", es: "corazón", fr: "cœur", it: "cuore", ja: "こころ", ko: "마음" },
  { en: "dream", "zh-TW": "夢", es: "sueño", fr: "rêve", it: "sogno", ja: "ゆめ", ko: "꿈" },
  { en: "light", "zh-TW": "光", es: "luz", fr: "lumière", it: "luce", ja: "ひかり", ko: "빛" },
  { en: "sky", "zh-TW": "天空", es: "cielo", fr: "ciel", it: "cielo", ja: "そら", ko: "하늘" },
];

const ROMANCE: readonly LanguageCode[] = ["es", "fr", "it"];
const TURNS: readonly LanguageCode[] = ["ja", "fr", "ko", "es", "en", "it", "zh-TW"];

/** Capsules to each form, and all of them. */
export const CAPSULES_A_FORM = 3;

export function feastFor(reader: LanguageCode): readonly PetWord[] {
  const heard = TURNS.filter(one => one !== reader
    && !(ROMANCE.includes(one) && ROMANCE.includes(reader))
    && !(one === "zh-TW" && reader === "ja"));
  return FEAST.map((named, index) => {
    const language = heard[index % heard.length];
    return { text: named[language], language, meaning: named[reader] };
  });
}
