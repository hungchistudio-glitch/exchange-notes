"use client";

import { X } from "lucide-react";
import { useMemo, useState } from "react";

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

function View({ count, cosmic, long, arrival, select, wave }: Props) {
  const { t } = useTranslation();
  const items = useMemo(() => fixtures(count, long), [count, long]);
  useState(() => {
    pretendReturn(items, select, wave);
    return true;
  });
  const rows = useMemo(
    () => ({
      collections: COLLECTIONS,
      members: items.flatMap((item, index) =>
        index % 5 === 0 ? [{ collection_id: COLLECTIONS[0].id, vocabulary_item_id: item.id }]
          : index % 5 === 1 ? [{ collection_id: COLLECTIONS[1].id, vocabulary_item_id: item.id }, ...(index % 10 === 1 ? [{ collection_id: COLLECTIONS[2].id, vocabulary_item_id: item.id }] : [])]
            : [],
      ),
    }),
    [items],
  );
  return (
    <div className="word-yumi-room fixed inset-0 z-[70] flex flex-col">
      <header className="flex items-start gap-3 px-5 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
        <div className="min-w-0 flex-1">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] opacity-70">Fixture words · review only</p>
          <h2 className="mt-1 text-[1.5rem] font-bold tracking-[-0.02em]">{t.wordYumi.title}</h2>
          <p className="mt-0.5 text-[0.8125rem] opacity-75">{t.wordYumi.subtitle}</p>
        </div>
        <span className="word-yumi-key flex h-11 w-11 shrink-0 items-center justify-center rounded-full" aria-hidden="true">
          <X size={18} />
        </span>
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
      />
    </div>
  );
}

type Props = { count: number; cosmic: boolean; long: boolean; arrival?: Arrival; select: number | null; wave: boolean };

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
