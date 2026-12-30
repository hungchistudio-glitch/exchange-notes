import type { LanguageCode } from "@/lib/languages";
import { toTraditionalForms } from "@/lib/japanese/traditional";
import { foldLatinAccents } from "@/lib/lexicon/normalize";
import type { VocabularyCategory } from "@/lib/types/app";

/* =========================================================
   Finding a typed word in a dictionary written by hand

   Every dictionary on this server is asked the same way (the seven-language
   one in coreLexicon.ts, the wider English–Chinese one and the games' word
   cards in widerWords.ts): a word is matched the way a reader types it, not
   the way the list spells it.

   - Case, spacing and trailing punctuation do not matter ("Merci !").
   - A leading article or English "to" does not either ("la maison",
     "l'eau", "to eat"), and neither does the 的 a Chinese adjective ends in
     (重要的 is 重要). An entry whose own form carries it wins first, so
     "to go" is the takeaway phrase and "go" is still the verb.
   - Accents are forgiven last ("cafe", "pere"), after every exact match, and
     so are the characters Taiwan writes two ways (臺灣, 汙染, 計畫) and the
     ones Japan writes its own way (會社 is 会社).
   ========================================================= */

export type CoreWord = {
  partOfSpeech: "noun" | "verb" | "adjective" | "phrase" | "other";
  category: VocabularyCategory;
  /** Every accepted form per language; the first is the one a card shows. */
  forms: Record<LanguageCode, readonly string[]>;
};

/* ---------- what was typed ---------- */

const LEADING_ARTICLE: Record<LanguageCode, RegExp | null> = {
  en: /^(?:to|the|an?)\s+/,
  "zh-TW": null,
  es: /^(?:el|la|los|las|un|una|unos|unas)\s+/,
  fr: /^(?:(?:le|la|les|un|une|des|du|de la)\s+|l'|de l')/,
  it: /^(?:(?:il|lo|la|i|gli|le|un|uno|una)\s+|l'|un')/,
  ja: null,
  ko: null,
};

/*
 * Characters with two spellings in everyday use here, each pair led to one.
 * For matching only: what a card shows is what the dictionary wrote.
 */
const TWO_SPELLINGS =
  "臺台 祕秘 裏裡 污汙 佔占 佈布 溼濕 週周 羣群 峯峰 恒恆 着著 啓啟 痠酸 歎嘆 鑒鑑 " +
  "晒曬 姐姊 劃畫 份分 蹟跡 遊游 託托 妳你 牀床 喫吃 舖鋪 傢家 俱具 錘鎚 菸煙 癒愈 " +
  "併并 紀記 燻熏 唸念 砲炮 慾欲 盪蕩 嚐嘗 麪麵 艷豔 鷄雞 脣唇 衆眾 夥伙 証證";

const ONE_SPELLING = new Map(
  TWO_SPELLINGS.split(" ").map((pair) => [pair[0], pair[1]] as const),
);

const SPELT_TWICE = new RegExp(`[${[...ONE_SPELLING.keys()].join("")}]`, "g");

/** Case, width, spacing, curly apostrophes and trailing punctuation. */
export function normalizeTyped(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[‘’ʼ`´]/g, "'")
    .toLocaleLowerCase()
    .replace(/^[\s¿¡"“”«»]+/, "")
    .replace(/[\s.!?,;:…。！？，；：、"“”«»]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Without a leading article or "to"; in Chinese, without the 的 a longer word ends in. */
export function withoutArticle(text: string, language: LanguageCode): string {
  // Three characters or more: 目的 and 真的 are words of their own.
  if (language === "zh-TW") return text.length > 2 ? text.replace(/的$/, "") : text;

  const article = LEADING_ARTICLE[language];
  return article ? text.replace(article, "") : text;
}

/** One spelling for what may be spelt two ways: no accents, one form of a character. */
export function loosely(text: string, language: LanguageCode): string {
  if (language === "zh-TW") {
    return text.replace(SPELT_TWICE, (character) => ONE_SPELLING.get(character) ?? character);
  }
  // A keyboard set to Taiwan's characters writes 会社 as 會社.
  return language === "ja" ? toTraditionalForms(text) : foldLatinAccents(text);
}

/* ---------- the index ---------- */

type View = Map<string, readonly CoreWord[]>;

/** The four ways a text is looked for, in order; most words read the same in all four. */
function readings(typed: string, language: LanguageCode): readonly string[] {
  const bare = withoutArticle(typed, language);
  return [typed, bare, loosely(typed, language), loosely(bare, language)];
}

/** The first word of each kind keeps the key: "park" the noun, and beside it the verb. */
function add(view: View, key: string, word: CoreWord): void {
  if (!key) return;

  const there = view.get(key) ?? [];
  if (there.some(({ partOfSpeech }) => partOfSpeech === word.partOfSpeech)) return;
  view.set(key, [...there, word]);
}

/**
 * Four views of every form, asked in order: as written, without a leading
 * article, and the same two spelt loosely. The first word to claim a key
 * keeps it, which is what the order words are claimed in is for.
 *
 * A form goes into a later view only where it reads differently there. Forty
 * thousand forms in four views each took this server a third of a second to
 * lay out, for three copies nobody asks.
 */
export class LexiconIndex {
  private readonly views = new Map<LanguageCode, readonly View[]>();

  claim(form: string, language: LanguageCode, word: CoreWord): void {
    let views = this.views.get(language);
    if (!views) {
      views = [new Map(), new Map(), new Map(), new Map()];
      this.views.set(language, views);
    }

    const [written, ...others] = readings(normalizeTyped(form), language);
    add(views[0], written, word);
    others.forEach((key, view) => {
      if (key !== written) add(views[view + 1], key, word);
    });
  }

  /**
   * The word this text names, exactly as typed or spelt loosely; only a word
   * of the kind asked for, where one is ("parked" has no use for a 公園).
   */
  find(
    text: string,
    language: LanguageCode,
    only?: CoreWord["partOfSpeech"],
  ): CoreWord | null {
    const views = this.views.get(language);
    if (!views) return null;

    for (const [view, key] of readings(normalizeTyped(text), language).entries()) {
      if (!key) continue;

      // What is written exactly so, before what only reads so.
      for (const words of [views[0].get(key), views[view].get(key)]) {
        const hit = words?.find((word) => !only || word.partOfSpeech === only);
        if (hit) return hit;
      }
    }

    return null;
  }
}

/** The form of `forms` this text is, the way an index would match it. */
export function formAsTyped(
  forms: readonly string[],
  typed: string,
  language: LanguageCode,
): string | null {
  const key = (text: string) =>
    loosely(withoutArticle(normalizeTyped(text), language), language);
  const wanted = key(typed);

  return (wanted && forms.find((form) => key(form) === wanted)) || null;
}
