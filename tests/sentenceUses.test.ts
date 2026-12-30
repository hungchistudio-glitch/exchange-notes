import { describe, expect, it } from "vitest";

import type { LanguageCode } from "@/lib/languages";
import { heteronymsFor } from "@/lib/pronunciation/heteronyms";
import { sentenceUses } from "@/lib/vocabulary/sentenceUses";

/* =========================================================
   Whether a sentence uses the word it was written for

   The refusals under "is found out" are the live model's, word for word: a
   trial of made-up everyday words (2026-12-30), where 95 sentences held four
   that were about something else. The rest hold it to not refusing a good
   one, which would leave the word without a sentence for another week.
   ========================================================= */

type Case = [text: string, language: LanguageCode, partOfSpeech: string | null, sentence: string];

const uses = ([text, language, partOfSpeech, sentence]: Case) => sentenceUses(sentence, text, language, partOfSpeech);

describe("a sentence about something else", () => {
  it.each<Case>([
    ["天氣", "zh-TW", "noun", "今天的氣溫非常適合帶小孩去公園玩。"],
    ["天氣", "zh-TW", "noun", "今天的氣候變化真快，剛才還在大太陽。"],
    ["樹皮", "zh-TW", "noun", "那隻狗朝著郵差大聲吠叫。"],
    ["使尷尬", "zh-TW", "verb", "他在派對上說了很多話。"],
    ["使用", "zh-TW", "verb", "他用筷子吃飯。"],
    ["火柴；比賽；搭配", "zh-TW", "noun", "他在黑暗的房間裡找不到開關。"],
    ["bark", "en", "noun", "The dog barked loudly at the mail carrier."],
    ["pear", "en", "noun", "There are two apples left in the fridge."],
    ["look forward to", "en", "phrase", "I look at the calendar every day."],
    ["社群媒體平台", "zh-TW", "noun", "他每天都在滑手機。"],
    ["gatto", "it", "noun", "Il cane dorme sul divano."],
    ["배", "ko", "noun", "냉장고에 사과가 두 개 남아 있어요."],
  ])("is found out: %s (%s, %s)", (...each) => {
    expect(uses(each)).toBe(false);
  });
});

describe("a sentence that says the word its own way", () => {
  it.each<Case>([
    // Endings, and the forms no ending gives away.
    ["spring", "en", "noun", "My mattress feels like the springs are broken."],
    ["run", "en", "verb", "My aunt ran a small coffee shop for years."],
    ["happy", "en", "adjective", "I have never been happier."],
    ["organize", "en", "verb", "She organised the whole trip."],
    ["glasses", "en", "noun", "I broke my glasses yesterday."],
    ["Bark", "en", "noun", "The bark of the oak is rough."],
    ["naïve", "en", "adjective", "That was a naive question."],
    // The listing says more than the sentence has to.
    ["to run", "en", "verb", "My aunt runs a small coffee shop."],
    ["to look forward to something", "en", "phrase", "I'm looking forward to seeing you."],
    ["make up one’s mind", "en", "phrase", "She finally made up her mind."],
    ["bank (of a river)", "en", "noun", "We sat on the bank and watched the boats."],
    ["a person who repairs old shoes", "en", "noun", "The cobbler fixed my boots."],
    ["bark", "en", null, "The dog barked at me."],
    // Chinese as it is listed, and as it is said.
    ["有信心的", "zh-TW", "adjective", "她對面試很有信心。"],
    ["輕的", "zh-TW", "adjective", "這個箱子很輕，小孩子也搬得動。"],
    ["使尷尬", "zh-TW", "verb", "他的話讓我很尷尬。"],
    ["被遺棄的", "zh-TW", "adjective", "路邊停著一輛遺棄多年的車。"],
    ["令人驚訝的", "zh-TW", "adjective", "這個結果讓大家都很驚訝。"],
    ["停車", "zh-TW", "verb", "他只好把車停在兩條街外。"],
    ["與…一起", "zh-TW", "other", "她和朋友一起走在街上。"],
    ["橋；橋樑", "zh-TW", "noun", "我們走過那座老橋。"],
    ["火柴；比賽；搭配", "zh-TW", "noun", "我們看那場足球比賽看到了半夜。"],
    ["社群媒體平台", "zh-TW", "noun", "他一整天都在看社群媒體。"],
    ["用來把東西黏在一起的膠", "zh-TW", "noun", "我用膠水把它修好了。"],
    ["T恤", "zh-TW", "noun", "我買了一件新的 T 恤。"],
    ["檯燈", "zh-TW", "noun", "我讓台燈亮了一整晚。"],
    ["計劃", "zh-TW", "noun", "你們週末有什麼計畫？"],
    // A noun keeps its beginning; a verb may keep nothing.
    ["luz", "es", "noun", "Las luces de la ciudad son bonitas."],
    ["gatto", "it", "noun", "La mia gatta dorme sul divano."],
    ["petit-déjeuner", "fr", "noun", "On prend le petit déjeuner ensemble ?"],
    ["ir", "es", "verb", "Voy al mercado."],
    ["배", "ko", "noun", "냉장고에 신선한 배가 두 개 남아 있어요."],
    ["듣다", "ko", "verb", "어제 그 노래를 들었어요."],
    // In kana here, in kanji there.
    ["あめ", "ja", "noun", "子供がポケットから飴を取り出した。"],
    ["美味しい", "ja", "adjective", "このパンはおいしいですね。"],
    // Nothing is listed, so nothing can be missed.
    ["", "en", "noun", "The lamp is on."],
  ])("is not refused: %s (%s, %s)", (...each) => {
    expect(uses(each)).toBe(true);
  });

  /* The Pronunciation Lab's, written by hand to use their word. */
  it.each<LanguageCode>(["en", "zh-TW", "es", "fr", "it", "ja", "ko"])("nor is any example of the app's own in %s", (language) => {
    const refused = heteronymsFor(language).flatMap(({ word, readings }) =>
      readings
        .map((reading): Case => [reading.spelling ?? word, language, reading.partOfSpeech ?? null, reading.example])
        .filter((each) => !uses(each)),
    );

    expect(heteronymsFor(language).length).toBeGreaterThan(0);
    expect(refused).toEqual([]);
  });
});
