import type { LanguageCode } from "@/lib/languages";
import type { BroughtWord } from "@/lib/shop/petWordLevels";

/* =========================================================
   Words to begin with

   Everyday things in reach of anyone holding a phone (Chi, 2026-12-05:
   起步卡放 6 個生活常用字): a drink, the weather, a room, a meal, a person,
   a day. The same place in every row is the same word, so any two rows are
   six cards with their meanings, and nothing has to be asked for: the
   tour's first step gives them as cards kept with a tap (Chi, 2026-12-28:
   導覽第一步直接給字卡), and the empty library's card looks them up.

   The last two stand in for a pair that writes one of the six the same
   (café in Spanish and French, 週末 in Chinese and Japanese), which would
   teach nothing.
   ========================================================= */

const WORDS: Record<LanguageCode, readonly string[]> = {
  en: ["coffee", "umbrella", "window", "breakfast", "friend", "weekend", "key", "smile"],
  "zh-TW": ["咖啡", "雨傘", "窗戶", "早餐", "朋友", "週末", "鑰匙", "微笑"],
  es: ["café", "paraguas", "ventana", "desayuno", "amigo", "fin de semana", "llave", "sonrisa"],
  fr: ["café", "parapluie", "fenêtre", "petit-déjeuner", "ami", "week-end", "clé", "sourire"],
  it: ["caffè", "ombrello", "finestra", "colazione", "amico", "fine settimana", "chiave", "sorriso"],
  ja: ["コーヒー", "傘", "窓", "朝ごはん", "友だち", "週末", "鍵", "笑顔"],
  ko: ["커피", "우산", "창문", "아침", "친구", "주말", "열쇠", "미소"],
};

/** How many are offered at a time. */
export const STARTERS = 6;

/** Six words to try, in the language a reader is learning. */
export const starterWords = (learning: LanguageCode): readonly string[] =>
  (WORDS[learning] ?? WORDS.en).slice(0, STARTERS);

const CATEGORY: readonly BroughtWord["category"][] = [
  "objects", "objects", "objects", "objects", "people", "other", "objects", "other",
];

const plain = (word: string) => word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The same words as cards, with their meanings in the reader's own language. */
export function starterCards(learning: LanguageCode, support: LanguageCode): BroughtWord[] {
  const terms = WORDS[learning], meanings = WORDS[support];
  if (!terms || !meanings || learning === support) return [];
  return terms.flatMap((term, at): BroughtWord[] =>
    plain(term) === plain(meanings[at])
      ? []
      : [{
          term,
          translation: meanings[at],
          termLanguage: learning,
          translationLanguage: support,
          partOfSpeech: "noun",
          category: CATEGORY[at],
          level: "A2",
        }],
  );
}
