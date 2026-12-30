/**
 * The word games' own cards, as a dictionary the server can look a word up in
 * (Chi, 2026-12-29: 遊戲現成的 1,680 張字卡也接進來，七種語言都受惠).
 *
 * The bank and its cards are supabase/hangyumi/*.json and cards/*.json: 240
 * words a language, each with what it is called in the other six. They go to
 * the database, and no page may import them (tests/hangyumiBank.test.ts); the
 * offline dictionary needs only the words, so this writes those out:
 *
 *     node scripts/game-cards-data.mjs
 *
 * Run it after a word of the bank changes. tests/gameCards.test.ts fails while
 * the two disagree.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "lib/vocabulary/gameCardsData.ts");

const LANGUAGES = ["en", "zh-TW", "es", "fr", "it", "ja", "ko"];
const PARTS = { noun: "noun", verb: "verb", adj: "adjective", adv: "other", idiom: "phrase" };

const HEAD = `import "server-only";

/* =========================================================
   The word games' cards, as a dictionary: the data

   Written by scripts/game-cards-data.mjs from the word bank of Hangyumi and
   its two twins; never by hand. 240 words in each of the seven languages
   (B1 to C2, reviewed with the bank), with what each is called in the other
   six. gameCards.ts looks words up in it.

     language the word is in|part of speech|en|zh-TW|es|fr|it|ja|ko

   Several forms are separated by ";", and the first is the one a card shows.
   ========================================================= */

export const GAME_CARDS_SOURCE = \`
`;

const read = (path) => JSON.parse(readFileSync(join(ROOT, "supabase/hangyumi", path), "utf8"));

/**
 * A side of a card as dictionary forms. A few hold two ("迷路；猶豫", "to tell,
 * convey"); a proverb keeps its commas ("fall seven times, stand up eight").
 */
function forms(text, language, whole) {
  const parts = text.split(whole ? /\s*[;；]\s*/ : /\s*[;；,，、]\s*/);
  return parts
    .map((part) => (language === "en" ? part.replace(/^to /, "") : part).trim())
    .filter(Boolean)
    .join(";");
}

export function gameCardsSource() {
  const lines = [];

  for (const language of LANGUAGES) {
    const cards = read(`cards/${language}.json`);

    for (const [, answer, part] of read(`${language}.json`).words) {
      const sides = LANGUAGES.map((code) =>
        code === language ? answer : forms(cards[answer].translations[code].text, code, part === "idiom"),
      );
      if (!PARTS[part] || sides.some((side) => !side || side.includes("|"))) {
        throw new Error(`${language}: ${answer}`);
      }
      lines.push([language, PARTS[part], ...sides].join("|"));
    }
  }

  return `${HEAD}${lines.join("\n")}\n\`;\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUT, gameCardsSource());
  console.log(`Wrote ${OUT}`);
}
