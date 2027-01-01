import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { PGlite } from "@electric-sql/pglite";

/* =========================================================
   The people the walk is made as

   Nobody here exists. One reader for each of the seven languages in each of
   the two looks (a look belongs to the account), each learning another
   language, so that every page is seen with that language's own words, names
   and lengths; and a newcomer for each, who has only just signed in. Their
   words come from the games' word bank (supabase/hangyumi), which has every
   word in all seven languages.

   Rows go in as the database's owner; what the app does afterwards goes
   through the reader's own rights.
   ========================================================= */

export const LANGUAGES = ["zh-TW", "en", "es", "fr", "it", "ja", "ko"] as const;
export type Language = (typeof LANGUAGES)[number];
export const LOOKS = ["standard", "yumi-cosmic"] as const;
export type Look = (typeof LOOKS)[number];

/** Each is learnt by somebody, and Japanese and Korean by someone who needs their readings. */
const LEARNS: Record<Language, Language> = { "zh-TW": "en", en: "zh-TW", es: "ja", fr: "ko", it: "fr", ja: "it", ko: "es" };
const NAMES: Record<Language, string> = {
  "zh-TW": "林小雨", en: "Wilhelmina Featherstone", es: "María Fernanda Ibáñez", fr: "Geneviève Beaumont-Delacroix",
  it: "Alessandro Montefiori", ja: "佐藤 陽菜", ko: "김서연",
};
const FRIENDS: [name: string, exchangeId: string, native: Language, learning: Language][] = [
  ["Mia Laurent", "mia_laurent", "fr", "zh-TW"], ["高橋 蓮", "ren_takahashi", "ja", "en"], ["Massimiliano Castellani-Visconti", "massimiliano_castellani", "it", "en"],
  ["이준호", "junho_lee", "ko", "en"], ["", "quiet_reader", "es", "en"],
];

const uuid = (kind: string, reader: number, n = 0) => `${kind}${reader.toString(16)}${String(n).padStart(6, "0")}-0000-4000-8000-000000000000`;

export type Reader = { id: string; email: string; language: Language; look: Look };
const each = (kind: string, name: string): Reader[] => LOOKS.flatMap((look, l) => LANGUAGES.map((language, i) => {
  const n = l * LANGUAGES.length + i;
  return { id: uuid(kind, n), email: `${name}-${n}@example.test`, language, look };
}));
export const READERS = each("1", "reader");
/** Signed in for the first time; the set-up is next. */
export const NEWCOMERS = each("2", "newcomer");
/** Set up a moment ago, one in each look: no words yet. */
export const BEGINNERS: Reader[] = LOOKS.map((look, n) => ({ id: uuid("3", n), email: `beginner-${n}@example.test`, language: "zh-TW", look }));
/** As new as they are, with longer words on the screen: these open their first egg (flows.ts). */
export const HATCHERS: Reader[] = LOOKS.map((look, n) => ({ id: uuid("4", n), email: `hatcher-${n}@example.test`, language: "es", look }));
/** And one more, for the same egg where she is drawn in 3D. */
export const HATCHER_IN_3D: Reader = { id: uuid("5", 0), email: "hatcher-3d@example.test", language: "es", look: "standard" };
export const OWNER = READERS[0];
/** The one of them who reads in this language, in this look. */
export const oneOf = (readers: Reader[], language: Language, look: Look) => readers.find((reader) => reader.language === language && reader.look === look)!;

/** What stands in an address's brackets, or after it, for the pages of one reader. */
export const samplesOf = (reader: Reader): Record<string, string> => {
  const i = READERS.indexOf(reader);
  return { "/messages/new": `?friend=${uuid("a", 0, 4)}`, "/messages/[conversationId]": uuid("c", i, 1), "/notes/[id]": uuid("e", i, 2), "/vocabulary/collections/[id]": uuid("d", i, 1), "/a-word-to-invite-you/[id]": `walk-hello-${i.toString(16)}` };
};

type Row = Record<string, unknown>;
type Word = { answer: string; part: string; texts: Partial<Record<Language, string>>; examples: Partial<Record<Language, string>>; card: Row };

const read = (path: string) => JSON.parse(readFileSync(join(process.cwd(), "supabase/hangyumi", path), "utf8"));

function wordsOf(language: Language, count: number): Word[] {
  const bank = read(`${language}.json`) as { columns: string[]; words: string[][] };
  const cards = read(`cards/${language}.json`) as Record<string, { translations: Record<string, { text: string }> }>;
  const every = Math.floor(bank.words.length / count);
  return bank.words.filter((_, i) => i % every === 0).slice(0, count).map((row) => {
    const said = (column: string) => row[bank.columns.indexOf(column)];
    const [answer, card] = [said("answer"), cards[said("answer")]];
    const texts = Object.fromEntries(Object.entries(card?.translations ?? {}).map(([code, side]) => [code, side.text]));
    return { answer, part: said("partOfSpeech"), card, texts: { ...texts, [language]: answer }, examples: Object.fromEntries(LANGUAGES.map((code) => [code, said(code)])) };
  });
}

/** The day it is on this machine, or some days on, as the browser will say it. */
const dayHere = (on: number) => { const now = new Date(); now.setDate(now.getDate() + on); return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-"); };
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const SAID = [
  "Bonjour ! Comment s’est passée ta journée ?", "還不錯，今天學了一個新字：bienveillance。你會怎麼用它？",
  "C’est un très beau mot. On dit par exemple : « Elle parle toujours avec beaucoup de bienveillance. »", "所以是「善意、體貼」的意思嗎？",
  "Can we talk in English today? I have an interview on Friday and I would love to practise a few answers with you before then.", "Of course. Tell me about yourself!",
];
const HEADLINE: Record<Language, string> = {
  en: "City officials unveil a decade-long plan to turn disused railway yards into public gardens and libraries", "zh-TW": "市府公布十年計畫，將閒置的鐵路調車場改建為公共花園與圖書館",
  es: "Las autoridades presentan un plan de diez años para convertir antiguas estaciones en jardines y bibliotecas", fr: "La ville dévoile un plan sur dix ans pour transformer d’anciennes gares de triage en jardins et bibliothèques",
  it: "Il Comune presenta un piano decennale per trasformare gli scali ferroviari dismessi in giardini e biblioteche", ja: "市当局、使われなくなった操車場を公園と図書館に変える10年計画を発表", ko: "시 당국, 버려진 철도 차량기지를 공원과 도서관으로 바꾸는 10년 계획 발표",
};
const STORY: Record<Language, string> = {
  en: "The scheme would open the first of six sites by spring and add thousands of trees. Critics say the budget remains vague.", "zh-TW": "六個基地中的第一處預計明年春天開放，並將種下數千棵樹。批評者認為預算仍不明確。",
  es: "El proyecto abriría el primero de seis espacios en primavera y sumaría miles de árboles. Los críticos dicen que el presupuesto es vago.", fr: "Le projet ouvrirait le premier de six sites au printemps et ajouterait des milliers d’arbres. Le budget reste vague, selon ses critiques.",
  it: "Il progetto aprirebbe il primo dei sei siti in primavera e aggiungerebbe migliaia di alberi. Per i critici il bilancio resta vago.", ja: "6か所のうち最初の1か所は春までに開き、数千本の木が植えられる。予算があいまいだという批判もある。", ko: "여섯 곳 중 첫 번째는 봄까지 열리고 나무 수천 그루가 심어진다. 예산이 모호하다는 비판도 있다.",
};
const TOPICS = ["contemporary art", "technology", "taiwan", "japan", "korea", "science", "fashion", "world", "design", "ai", "culture", "world"];

/** `address` is where the stand-in answers, for the one picture among them. */
export async function writeReaders(db: PGlite, address: string) {
  const put = async (table: string, rows: Row[]) => {
    if (!rows.length) return;
    const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))].map((key) => `"${key}"`).join(", ");
    await db.query(`insert into ${table} (${keys}) select ${keys} from json_populate_recordset(null::${table}, $1::text::json)`, [JSON.stringify(rows)]);
  };
  const known = Object.fromEntries(LANGUAGES.map((language) => [language, wordsOf(language, 60)])) as Record<Language, Word[]>;
  const friend = (n: number) => uuid("a", 0, n);

  const everyone = [...READERS, ...NEWCOMERS, ...BEGINNERS, ...HATCHERS, HATCHER_IN_3D];
  await put("auth.users", [...everyone.map(({ id, email }) => ({ id, email })), ...FRIENDS.map(([, name], n) => ({ id: friend(n), email: `${name}@example.test` }))]
    .map((user) => ({ ...user, raw_user_meta_data: {}, raw_app_meta_data: { provider: "google" }, created_at: ago(24 * 60), is_anonymous: false })));

  // The profile is made by the account's own trigger; the rest of it is the set-up's. Finishing it lays the first egg.
  const settle = (id: string, name: string, exchangeId: string, native: Language, learning: Language, look: Look = "standard") => db.query(
    "update public.profiles set display_name = $2, exchange_id = $3, native_language = $4, learning_language = $5, interface_mode = $6, onboarding_completed = true, created_at = now() - interval '60 days' where id = $1",
    [id, name, exchangeId, native, learning, look]);
  for (const [n, [name, exchangeId, native, learning]] of FRIENDS.entries()) await settle(friend(n), name, exchangeId, native, learning);
  for (const [i, reader] of READERS.entries()) await settle(reader.id, NAMES[reader.language], `reader_${i}`, reader.language, LEARNS[reader.language], reader.look);
  await put("private.hangyumi_reviewers", READERS.map(({ id }) => ({ user_id: id })));
  for (const [i, { id, language, look }] of BEGINNERS.entries()) await settle(id, "新讀者", `beginner_${i}`, language, LEARNS[language], look);
  for (const [i, { id, language, look }] of HATCHERS.entries()) await settle(id, "Lucía", `hatcher_${i}`, language, LEARNS[language], look);
  await settle(HATCHER_IN_3D.id, "Lucía", "hatcher_3d", HATCHER_IN_3D.language, LEARNS[HATCHER_IN_3D.language], HATCHER_IN_3D.look);
  await db.query("update public.profiles set avatar_url = $2 where id = $1", [friend(0), `${address}/storage/v1/object/public/avatars/mia.jpg`]);

  for (const [i, { id, language, look }] of READERS.entries()) {
    const learning = LEARNS[language];
    const words = known[learning].map((word, n) => {
      const [met, due] = [n % 3 !== 0, n % 5 !== 4];
      return {
        id: uuid("b", i, n), user_id: id, word: word.answer, translation: word.texts[language], language: learning, word_language: learning, translation_language: language, part_of_speech: word.part,
        texts: word.texts, examples: word.examples, language_source: "explicit-selection", favorite: n % 11 === 0, needs_language_review: false, created_at: ago(n * 9 + 1), updated_at: ago(n * 9 + 1),
        status: met ? "learning" : "new", review_count: met ? 1 + (n % 6) : 0, correct_count: met ? n % 5 : 0, review_repetitions: met ? n % 6 : 0, review_lapses: n % 7 === 0 ? 3 : 0, retention_score: met ? 40 + ((n * 7) % 60) : 0,
        review_interval: met ? 1 + (n % 20) : 0, review_ease: 2.5, review_interval_days: met ? 1 + (n % 20) : 0, interval_days: met ? 1 + (n % 20) : 0, ease_factor: 2.5,
        last_reviewed_at: met ? ago(40 + n) : null, next_review_at: met && !due ? ago(-24 * (1 + n)) : ago(5 + n),
      };
    });
    await put("public.vocabulary_items", words);
    await put("public.review_events", words.filter((word) => word.review_count).map((word, n) => ({
      id: uuid("9", i, n), user_id: id, vocabulary_item_id: word.id, grade: ["good", "again", "easy", "hard"][n % 4], interval_days: 1, ease_factor: 2.5, created_at: ago(n * 4 + 1),
    })));

    const [firstCollection, secondCollection] = [uuid("d", i, 1), uuid("d", i, 2)];
    await put("public.vocabulary_collections", [
      { id: firstCollection, user_id: id, name: "Words I always confuse at work and keep forgetting", emoji: "🌀", created_at: ago(900), updated_at: ago(900) },
      { id: secondCollection, user_id: id, name: "咖啡", emoji: "☕", created_at: ago(300), updated_at: ago(300) },
    ]);
    await put("public.vocabulary_collection_items", words.slice(0, 14).map((word, n) => ({ collection_id: n % 3 ? firstCollection : secondCollection, vocabulary_item_id: word.id, created_at: ago(n) })));

    await put("public.friendships", [0, 1, 2, 4].map((n) => ({ id: uuid("f", i, n), user_one_id: id, user_two_id: friend(n), created_at: ago(700) })));
    await put("public.friend_requests", [{ id: uuid("8", i), sender_id: friend(3), receiver_id: id, status: "pending", created_at: ago(20) }]);
    const talks = [1, 2, 3].map((n) => uuid("c", i, n));
    await put("public.conversations", talks.map((talk) => ({ id: talk, created_at: ago(600) })));
    await put("public.conversation_members", talks.flatMap((talk, n) => [
      { conversation_id: talk, user_id: id, joined_at: ago(600), last_read_at: ago(n === 0 ? 14 : 0.1), muted_at: n === 1 ? ago(30) : null },
      { conversation_id: talk, user_id: friend(n), joined_at: ago(600), last_read_at: ago(1), muted_at: null },
    ]));
    const shared = known[learning][3];
    const card = `⟧EXCHANGE_NOTES_WORD⟨${JSON.stringify({ word: shared.answer, translation: shared.texts[language], wordLanguage: learning, translationLanguage: language, partOfSpeech: shared.part, texts: shared.texts, examples: shared.examples })}`;
    await put("public.messages", talks.flatMap((talk, n) => Array.from({ length: n === 0 ? 26 : 5 }, (_, m) => ({
      conversation_id: talk, sender_id: m % 2 ? id : friend(n), body: m === 4 ? card : SAID[(m + n) % SAID.length], created_at: ago((n === 0 ? 60 : 90) - m * 2.2),
    }))));
    await db.query("update public.conversation_members set hidden_at = now() where conversation_id = $1 and user_id = $2", [talks[2], id]);

    const note = (n: number, of: Row) => ({ id: uuid("e", i, n), user_id: id, original_text: "", original_language: "en", english: "", chinese: "", tags: [], privacy: "private", status: "approved", ai_result: {}, created_at: ago(n * 30), updated_at: ago(n * 30), ...of });
    await put("public.notes", [
      note(1, { original_text: "The best way to predict the future is to invent it.", english: "The best way to predict the future is to invent it.", personal_meaning: "提醒自己先動手做，再擔心結果。", tags: ["工作", "勇氣"], source_name: "Alan Kay" }),
      note(2, { original_text: "一期一会", original_language: "ja", personal_meaning: "每次見面都是一生一次。", tags: ["日本語"] }),
      note(3, { original_text: "Petit à petit, l’oiseau fait son nid.", original_language: "fr", privacy: "shared", tags: ["proverbe", "lecture du soir", "phrases à retenir"] }),
      // A word longer than any screen, and an address that breaks nowhere.
      note(4, { original_text: "Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen https://example.com/a/very/long/address/that/does/not/break/anywhere/at/all" }),
    ]);
    await put("public.note_interpretations", [{ id: uuid("7", i), note_id: uuid("e", i, 2), target_language: language, natural_translation: "一生只有一次的相遇", meaning: "珍惜當下每一次的相遇。", local_expressions: ["且行且珍惜"], tone: "溫暖、沉靜", cultural_nuance: "源自茶道。", usage_examples: ["今天的聚會真是一期一會。"], warnings: [], model: "sample", created_at: ago(20), updated_at: ago(20) }]);
    await put("public.note_shares", [{ id: uuid("6", i), note_id: uuid("e", i, 3), owner_id: id, recipient_id: friend(0), permission: "view", created_at: ago(10) }]);
    await put("public.pronunciation_attempts", Array.from({ length: 9 }, (_, n) => ({ id: uuid("5", i, n), user_id: id, language: learning, unit_id: "walk", module: "speak", outcome: "correct", score: 60 + n * 4, created_at: ago(n * 11) })));

    /* Today's story, in words of theirs that are due. Written for the day before and the day after as well: which day
       it is, is the reader's own, and the browser says where they are. */
    const told = known[learning].flatMap(({ answer, texts, examples }, n) => {
      const { id: word, review_count, next_review_at } = words[n];
      return review_count && next_review_at < ago(0)
        ? [{ text: `“${answer}”: ${examples[learning]}.`, meaning: `${texts[language]}: ${examples[language]}.`, word: { id: word, term: answer, meaning: texts[language], start: 1, end: 1 + answer.length } }] : [];
    }).slice(0, 6);
    await put("public.daily_stories", [-1, 0, 1].map((day) => ({
      user_id: id, day: ago(-24 * day).slice(0, 10), language: learning, meaning_language: language, title: HEADLINE[learning].slice(0, 60), title_meaning: HEADLINE[language].slice(0, 60),
      sentences: told.map(({ text, meaning }) => ({ text, meaning })), words: told.map(({ word: { start, end, ...word } }, sentence) => ({ ...word, at: [{ sentence, start, end }] })), created_at: ago(1),
    })));

    const invited = known[learning][0];
    await put("public.yumi_hellos", [{
      id: samplesOf(READERS[i])["/a-word-to-invite-you/[id]"], owner_id: id, request_key: `walk-request-${i}`, created_at: ago(200), version: 1, sender_name: NAMES[language], sender_exchange_id: `reader_${i}`, outfit: {}, mode: look,
      pair: [learning, language], source_language: learning, fill_attempts: 0,
      sense: Object.fromEntries(LANGUAGES.filter((code) => invited.texts[code]).map((code) => [code, { text: invited.texts[code], example: invited.examples[code] }])),
    }]);

    // Two little ones, grown a while; the games' third egg still waits.
    await db.query("update public.yumi_wardrobe set owned_item_ids = array(select distinct unnest(owned_item_ids || array['hatch-forest-fawn', 'pal-chameleon'])), outfit = '{\"necklace\": \"hatch-forest-fawn\", \"head\": \"pal-chameleon\"}' where user_id = $1", [id]);
    // How they came: without it the account says nothing of their days, and their cards have only a name.
    await db.query("insert into private.yumi_eggs (user_id, bought_at, hatched_at, item_id) values ($1, $2, $3, 'hatch-forest-fawn')", [id, ago(24 * 41), ago(24 * 40)]);
    await db.query("insert into public.yumi_energy_ledger (user_id, kind, amount, source_key, created_at) values ($1, 'purchase', -1, 'pal-chameleon', $2)", [id, ago(24 * 30)]);
    /* Today's postcard has come and been read, and tomorrow's with it, for a walk
       over midnight: a note that arrives while a page is looked at lies over its
       keys. flows.ts waits for one. */
    for (const [card, days] of [["fuji-morning", 0], ["fuji-dusk", 1]] as const)
      await db.query("insert into private.yumi_postcards (user_id, card_id, item_id, arrived_on, read_at) values ($1, $2, 'pal-chameleon', $3, now())", [id, card, dayHere(days)]);
  }

  await put("public.word_phonetics", LANGUAGES.flatMap((language) => known[language].map(({ answer, card }) => ({ language, text: answer, ipa: (card?.kana ?? card?.ipa) as string | undefined, source: "sample", created_at: ago(1) })).filter((row) => row.ipa)));
  await put("public.daily_news_items", TOPICS.map((category, n) => {
    const source_url = `https://example.com/story-${n}`;
    const vocabulary = LANGUAGES.flatMap((language) => known[language].slice(n * 4, n * 4 + 4)).map(({ texts, part, examples }) => ({ texts, partOfSpeech: part, examples }));
    return { id: uuid("4", 0, n), category, source_url, published_at: ago(3 + n * 2), created_at: ago(2), card: { id: source_url, category, titles: HEADLINE, summaries: STORY, captions: {}, sourceName: "The Guardian", sourceUrl: source_url, publishedAt: ago(3 + n * 2), imageUrl: null, vocabularyLevel: "C2", vocabulary } };
  }));
  await put("public.content_reports", [{ id: uuid("0", 1), user_id: READERS[1].id, surface: "word", item_key: "journey", language: "en", quoted: "journey — 旅程", note: "例句怪怪的", page: "/vocabulary", created_at: ago(400) }]);
  await put("public.funnel_daily", [{ day: ago(0).slice(0, 10), event: "landing_view", language: "zh-TW", count: 4 }]);
}
