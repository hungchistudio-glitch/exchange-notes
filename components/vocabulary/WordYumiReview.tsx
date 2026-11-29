"use client";

import { X } from "lucide-react";
import { useMemo, useState } from "react";

import WordSculpture from "@/components/vocabulary/WordSculpture";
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
      created_at: new Date(Date.UTC(2026, 0, 1) + i * 3_600_000).toISOString(),
      updated_at: "2026-11-28T08:00:00.000Z",
    } as unknown as VocabularyItem);
  }
  return items;
}

function View({ count, cosmic, long }: { count: number; cosmic: boolean; long: boolean }) {
  const { t } = useTranslation();
  const items = useMemo(() => fixtures(count, long), [count, long]);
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
  const [fellBack, setFellBack] = useState(false);
  return (
    <div className="star-map fixed inset-0 z-[70] flex flex-col">
      <header className="flex items-start gap-3 px-5 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
        <div className="min-w-0 flex-1">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] opacity-70">Fixture words · review only</p>
          <h2 className="mt-1 text-[1.5rem] font-bold tracking-[-0.02em]">{t.starMap.wordYumi.title}</h2>
          <p className="mt-0.5 text-[0.8125rem] opacity-75">{t.starMap.wordYumi.subtitle}</p>
          {fellBack ? <p role="status" className="mt-1 text-[0.75rem]">{t.starMap.wordYumi.fallback}</p> : null}
        </div>
        <span className="star-map-key flex h-11 w-11 shrink-0 items-center justify-center rounded-full" aria-hidden="true">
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
        onFallback={() => setFellBack(true)}
      />
    </div>
  );
}

export default function WordYumiReview({ count, cosmic, long }: { count: number; cosmic: boolean; long: boolean }) {
  return (
    <InterfaceModeProvider initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
      <LearningLanguageProvider initialLearningLanguage="en" initialNativeLanguage="zh-TW">
        <VocabularyProvider>
          <View count={count} cosmic={cosmic} long={long} />
        </VocabularyProvider>
      </LearningLanguageProvider>
    </InterfaceModeProvider>
  );
}
