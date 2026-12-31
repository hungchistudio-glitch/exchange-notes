"use client";

import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { WordYumiHandle } from "@/components/vocabulary/WordSculpture";
import type { Arrival } from "@/lib/yumi3d/wordSculpture";

/* In the browser only, as in the app (it reads the place kept in this tab). */
const WordSculpture = dynamic(() => import("@/components/vocabulary/WordSculpture"), { ssr: false });

import dynamic from "next/dynamic";
import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";
import { LearningLanguageProvider } from "@/contexts/LearningLanguageContext";
import { VocabularyProvider } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import type { LanguageCode } from "@/lib/languages";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   FIXTURE WORDS, for /word-yumi-review only. Nothing here is a reader's.
   Seven languages and their scripts, three collections, all four kinds,
   all three statuses; long words on request.
   ========================================================= */

const POOL: Array<[LanguageCode, string, string]> = [
  ["en", "harbour", "港口"], ["en", "luminous", "發光的"], ["en", "coordinate", "協調"], ["en", "gentle", "溫柔的"],
  ["es", "mariposa", "蝴蝶"], ["es", "biblioteca", "圖書館"], ["fr", "lumière", "光"], ["fr", "anticonstitutionnellement", "違憲地"],
  ["it", "girasole", "向日葵"], ["it", "chiacchierare", "閒聊"], ["ja", "経験", "經驗"], ["ja", "ありがとう", "謝謝"],
  ["ko", "도서관", "圖書館"], ["ko", "사랑", "愛"], ["zh-TW", "風箏", "kite"], ["zh-TW", "海豚", "dolphin"],
];
const LONG = ["Donaudampfschifffahrt", "internationalisation", "électroencéphalographie", "precipitevolissimevolmente"];
const KINDS = ["people", "objects", "actions", "other"] as const;
const STATUSES = ["new", "learning", "mastered"] as const;
const COLLECTIONS = [
  { id: "00000000-0000-4000-8000-000000000001", name: "Travel", emoji: "✈️" },
  { id: "00000000-0000-4000-8000-000000000002", name: "Kitchen", emoji: "🍳" },
  { id: "00000000-0000-4000-8000-000000000003", name: "日常", emoji: null },
];

function fixtures(count: number, long: boolean) {
  const items: VocabularyItem[] = [];
  for (let i = 0; i < count; i += 1) {
    const [language, word, gloss] = POOL[i % POOL.length];
    const text = long && i % 7 === 0 ? LONG[i % LONG.length] : i >= POOL.length ? `${word}${Math.floor(i / POOL.length) + 1}` : word;
    const glossLanguage: LanguageCode = language === "zh-TW" ? "en" : "zh-TW";
    items.push({
      id: `00000000-0000-4000-9000-${String(i).padStart(12, "0")}`,
      user_id: "review",
      word: text,
      translation: gloss,
      language,
      word_language: language,
      translation_language: glossLanguage,
      // Every word is shown in English in this review, as a learner of English would see translated words.
      texts: { [language]: text, [glossLanguage]: gloss, en: language === "en" ? text : text },
      examples: i % 3 === 0 ? { [language]: `${text} — an example sentence.` } : {},
      category: KINDS[i % KINDS.length],
      favorite: false,
      part_of_speech: i % 4 === 0 ? null : "noun",
      example_sentence: i % 3 === 0 ? `${text} — an example sentence.` : null,
      translated_example: null,
      image_url: null,
      confidence: "high",
      status: STATUSES[i % STATUSES.length],
      last_reviewed_at: "2026-11-28T08:00:00.000Z",
      created_at: new Date(Date.UTC(2026, 0, 1) + i * 3_600_000).toISOString(),
      updated_at: "2026-11-28T08:00:00.000Z",
    } as unknown as VocabularyItem);
  }
  return items;
}

/*
 * ?like=reader: a library shaped as readers' are (Chi, 2026-12-31): nine in
 * ten never answered, most of no particular kind, a few being learnt, some
 * of those due, and no collections. English words everybody knows, with
 * their Chinese; past the end of the list they are numbered.
 */
const EVERYDAY =
  "sunrise 日出|lantern 燈籠|breeze 微風|harbor 港口|cozy 舒適的|gentle 溫柔的|wander 漫步|puddle 水窪|ferry 渡輪|noodle 麵條|umbrella 雨傘|whisper 低語|meadow 草地|kettle 水壺|neighbor 鄰居|market 市場|balcony 陽台|stubborn 固執的|borrow 借|curious 好奇的|island 島|orchard 果園|window 窗戶|giggle 咯咯笑|postcard 明信片|lighthouse 燈塔|basket 籃子|blanket 毯子|bakery 麵包店|candle 蠟燭|cloudy 多雲的|corner 角落|dessert 甜點|drawer 抽屜|elbow 手肘|fragile 易碎的|garden 花園|hallway 走廊|honest 誠實的|journey 旅程|kitchen 廚房|ladder 梯子|mirror 鏡子|narrow 狹窄的|oven 烤箱|parcel 包裹|quiet 安靜的|receipt 收據|scarf 圍巾|shelter 遮蔽處|sleepy 想睡的|station 車站|thunder 雷聲|towel 毛巾|valley 山谷|village 村莊|wallet 錢包|weather 天氣|yawn 打呵欠|zipper 拉鍊|appointment 約會|comfortable 舒服的|neighborhood 街坊|refrigerator 冰箱|unbelievable 難以置信的".split("|").map((entry) => entry.split(" ") as [string, string]);

function likeAReader(count: number): VocabularyItem[] {
  const DAY = 86_400_000;
  const now = Date.now();
  const chance = (n: number, k: number) => {
    const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  return Array.from({ length: count }, (_, i) => {
    const [word, gloss] = EVERYDAY[i % EVERYDAY.length];
    const text = i < EVERYDAY.length ? word : `${word} ${Math.floor(i / EVERYDAY.length) + 1}`;
    const s = chance(i, 1);
    const status = s < 0.88 ? "new" : s < 0.97 ? "learning" : "mastered";
    const kept = now - (count - i) * (count > 100 ? 0.25 : 1.5) * DAY;
    const every = status === "mastered" ? 24 : 6;
    const last = status === "new" ? null : now - chance(i, 3) * every * 1.7 * DAY;
    const kind = chance(i, 2);
    return {
      id: `00000000-0000-4000-9000-${String(i).padStart(12, "0")}`,
      user_id: "review", word: text, translation: gloss, language: "en", word_language: "en", translation_language: "zh-TW",
      texts: { en: text, "zh-TW": gloss }, examples: { en: `This is how "${text}" is used.` },
      category: kind < 0.73 ? "other" : kind < 0.84 ? "objects" : kind < 0.95 ? "actions" : "people",
      favorite: false, part_of_speech: "noun", example_sentence: `This is how "${text}" is used.`, translated_example: null, image_url: null, confidence: "high",
      status,
      last_reviewed_at: last === null ? null : new Date(last).toISOString(),
      next_review_at: new Date(last === null ? kept : last + every * DAY).toISOString(),
      review_count: last === null ? 0 : 3,
      correct_count: last === null ? 0 : 2,
      last_review_grade: last === null ? null : "good",
      created_at: new Date(kept).toISOString(), updated_at: new Date(kept).toISOString(),
    } as unknown as VocabularyItem;
  });
}

/*
 * ?select=N and ?wave=1 pretend the reader is coming back to Word Yumi:
 * the place it keeps for the way back from a review is written before it
 * reads it. With ?wave=1, every fourth word "was" new before the review
 * (it turns over) and every seventh was reviewed without changing (it
 * pulses).
 */
function pretendReturn(items: VocabularyItem[], select: number | null, wave: boolean) {
  if (typeof window === "undefined" || (select === null && !wave)) return;
  const statuses: Record<string, [string, string | null]> = {};
  items.forEach((item, index) => {
    if (index % 4 === 0 && item.status !== "new") statuses[item.id] = ["new", item.last_reviewed_at ?? null];
    else if (index % 7 === 0) statuses[item.id] = [item.status, null];
    else statuses[item.id] = [item.status, item.last_reviewed_at ?? null];
  });
  const selected = select !== null ? items[Math.min(items.length - 1, Math.max(0, select))]?.id ?? null : null;
  window.sessionStorage.setItem(
    "exchange-notes:word-yumi",
    JSON.stringify({ owner: "review", filter: null, selected, view: { yaw: -0.22, pitch: 0.12, zoom: 1 }, at: Date.now(), ...(wave ? { statuses } : {}) }),
  );
}

function View({ count, cosmic, long, reader, arrival, select, wave }: Props) {
  const { t } = useTranslation();
  const items = useMemo(() => (reader ? likeAReader(count) : fixtures(count, long)), [count, long, reader]);
  useState(() => {
    pretendReturn(items, select, wave);
    return true;
  });
  const rows = useMemo(
    () => (reader ? { collections: [], members: [] } : {
      collections: COLLECTIONS,
      members: items.flatMap((item, index) =>
        index % 5 === 0 ? [{ collection_id: COLLECTIONS[0].id, vocabulary_item_id: item.id }]
          : index % 5 === 1 ? [{ collection_id: COLLECTIONS[1].id, vocabulary_item_id: item.id }, ...(index % 10 === 1 ? [{ collection_id: COLLECTIONS[2].id, vocabulary_item_id: item.id }] : [])]
            : [],
      ),
    }),
    [items, reader],
  );
  /* As in the app: Esc, and here its key as well, go one step back. */
  const room = useRef<WordYumiHandle | null>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.isComposing && !event.defaultPrevented && room.current?.back()) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="word-yumi-room fixed inset-0 z-[70] flex flex-col">
      <header className="word-yumi-head flex items-start gap-3 px-5 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
        <div className="min-w-0 flex-1">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] opacity-70" data-quiet="">Fixture words · review only</p>
          <h2 className="mt-1 text-[1.5rem] font-bold tracking-[-0.02em]">{t.wordYumi.title}</h2>
          <p className="mt-0.5 text-[0.8125rem] opacity-75" data-quiet="">{t.wordYumi.subtitle}</p>
        </div>
        <button type="button" className="word-yumi-key flex h-11 w-11 shrink-0 items-center justify-center rounded-full" aria-label={t.common.back} onClick={() => room.current?.back()}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <WordSculpture
        items={items}
        library={items}
        rows={rows}
        learningLanguage="en"
        supportLanguage="zh-TW"
        from="vocabulary"
        cosmic={cosmic}
        arrival={arrival}
        handle={room}
      />
    </div>
  );
}

type Props = { count: number; cosmic: boolean; long: boolean; reader: boolean; arrival?: Arrival; select: number | null; wave: boolean };

export default function WordYumiReview(props: Props) {
  const { cosmic } = props;
  return (
    <InterfaceModeProvider initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
      <LearningLanguageProvider initialLearningLanguage="en" initialNativeLanguage="zh-TW">
        <VocabularyProvider>
          <View {...props} />
        </VocabularyProvider>
      </LearningLanguageProvider>
    </InterfaceModeProvider>
  );
}
